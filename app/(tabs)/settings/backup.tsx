import { View, Modal, TextInput, KeyboardAvoidingView, Platform, Pressable, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { db } from '../../../db/db';
import { moodDefinitions, dayEntries, dayEntryMoods } from '../../../db/schema';
import { Screen } from '../../../components/Screen';
import { ScreenHeader } from '../../../components/ScreenHeader';
import { Card } from '../../../components/Card';
import { AppText } from '../../../components/AppText';
import { IconSymbol } from '../../../components/IconSymbol';
import { useThemeColors } from '../../../lib/theme';
import { Button } from '../../../components/Button';
import { SectionLabel } from '../../../components/SectionLabel';
import { useToast } from '../../../components/Toast';
import { buildBackup, backupFileName, parseBackup, previewRestore } from '../../../lib/backup';
import {
  encryptBackupAsync,
  decryptBackupAsync,
  isEncryptedBackup,
  type EncryptedBackup,
} from '../../../lib/backupCrypto';
import { runExternalFlow } from '../../../lib/appLock';
import {
  BACKUP_STALE_DAYS,
  backupNudge,
  daysSinceBackup,
  loadLastBackupAt,
  recordBackup,
} from '../../../lib/backupReminder';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useEffect, useState } from 'react';

export default function BackupScreen() {
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [lastBackupAt, setLastBackupAt] = useState<number | null>(null);
  const colors = useThemeColors();

  // Export passphrase modal state
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportPassphrase, setExportPassphrase] = useState('');
  const [confirmPassphrase, setConfirmPassphrase] = useState('');

  // Import passphrase modal state
  const [showImportModal, setShowImportModal] = useState(false);
  const [importPassphrase, setImportPassphrase] = useState('');
  const [pendingEncryptedBackup, setPendingEncryptedBackup] = useState<EncryptedBackup | null>(null);

  const { data: loggedDays } = useLiveQuery(db.select({ date: dayEntries.date }).from(dayEntries));

  useEffect(() => {
    loadLastBackupAt().then(setLastBackupAt);
  }, []);

  const entryCount = loggedDays?.length ?? 0;
  const nudge = backupNudge({ lastBackupAt, entryCount });
  const sinceDays = daysSinceBackup(lastBackupAt);

  const executeExport = async (passphrase?: string) => {
    setShowExportModal(false);
    setExporting(true);
    try {
      const backup = buildBackup({
        moods: await db.select().from(moodDefinitions),
        entries: await db.select().from(dayEntries),
        entryMoods: await db.select().from(dayEntryMoods),
      });

      // Dated filename so successive exports sit side by side in the user's
      // file manager instead of silently replacing one another.
      const file = new File(Paths.document, backupFileName());
      file.create();

      const rawJson = JSON.stringify(backup, null, 2);
      if (passphrase && passphrase.length > 0) {
        const envelope = await encryptBackupAsync(rawJson, passphrase);
        file.write(JSON.stringify(envelope, null, 2));
      } else {
        file.write(rawJson);
      }

      if (!(await Sharing.isAvailableAsync())) {
        toast.error('Sharing is not available on this device');
        return;
      }
      // Both the share sheet and the picker below hand control to another app.
      // runExternalFlow exempts the round trip from the app lock, which used to
      // demand a fingerprint for the crime of saving a backup.
      await runExternalFlow(() =>
        Sharing.shareAsync(file.uri, {
          mimeType: 'application/json',
          dialogTitle: 'Save your MoodPixels backup',
        }),
      );

      // Recorded after the share sheet closes. Sharing.shareAsync does not tell
      // us whether the user actually saved the file, so this marks "you were
      // given the chance", which is the most the API supports — better than
      // nagging someone who just exported.
      const now = Date.now();
      await recordBackup(now);
      setLastBackupAt(now);
    } catch (e) {
      console.error('Export failed', e);
      toast.error('Export failed');
    } finally {
      setExporting(false);
    }
  };

  const applyBackup = async (raw: unknown) => {
    // Validated in full BEFORE anything is written. A backup whose logged
    // moods point at moods it does not contain used to be inserted anyway,
    // and the grid's leftJoin then dropped those days without a word.
    const parsed = parseBackup(raw);
    if (!parsed.ok) {
      toast.error(parsed.error);
      return;
    }
    const { backup } = parsed;
    const existingDates = new Set(
      (await db.select({ date: dayEntries.date }).from(dayEntries)).map((entry) => entry.date),
    );
    const preview = previewRestore(backup, existingDates);
    const newEntries = backup.entries.filter((entry) => !existingDates.has(entry.date));
    const skippedDates = new Set(preview.conflictingDates);
    const newEntryMoods = backup.entryMoods.filter((entryMood) => !skippedDates.has(entryMood.dayEntryDate));

    {
      const confirmed = await new Promise<boolean>((resolve) => {
        Alert.alert(
          'Review restore',
          `${preview.newDates.length} new days will be imported. ${skippedDates.size} existing day${skippedDates.size === 1 ? '' : 's'} will be kept unchanged. Existing mood definitions will also be kept; missing moods will be added.`,
          [
            { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
            { text: 'Import new days', onPress: () => resolve(true) },
          ],
          { cancelable: true, onDismiss: () => resolve(false) },
        );
      });
      if (!confirmed) return;
    }

    let addedMoods = 0;
    db.transaction((tx) => {
      // Moods first: day_entry_moods.mood_id is a foreign key to them, and
      // foreign keys are now enforced (see db/db.ts).
      for (const mood of backup.moods) {
        addedMoods += tx
          .insert(moodDefinitions)
          .values(mood)
          .onConflictDoNothing()
          .run().changes;
      }
      for (const entry of newEntries) {
        tx
          .insert(dayEntries)
          .values(entry)
          .onConflictDoNothing()
          .run();
      }
      for (const em of newEntryMoods) {
        tx
          .insert(dayEntryMoods)
          .values(em)
          .onConflictDoNothing()
          .run();
      }
    });

    toast.success(
      `Imported ${newEntries.length} ${newEntries.length === 1 ? 'day' : 'days'} and ${addedMoods} new moods`,
    );
  };

  const importData = async () => {
    try {
      const result = await runExternalFlow(() =>
        DocumentPicker.getDocumentAsync({
          type: 'application/json',
          copyToCacheDirectory: true,
        }),
      );
      if (result.canceled || !result.assets?.length) return;

      setImporting(true);
      const file = new File(result.assets[0].uri);
      if (file.size > 5 * 1024 * 1024) {
        toast.error('That backup is too large to import safely');
        return;
      }
      const text = await file.text();
      if (text.length > 5 * 1024 * 1024) {
        toast.error('That backup is too large to import safely');
        return;
      }

      let raw: unknown;
      try {
        raw = JSON.parse(text);
      } catch {
        toast.error('That file is not valid JSON');
        return;
      }

      if (isEncryptedBackup(raw)) {
        setPendingEncryptedBackup(raw);
        setImportPassphrase('');
        setShowImportModal(true);
        return;
      }

      await applyBackup(raw);
    } catch (e) {
      console.error('Import failed', e);
      toast.error('Import failed — nothing was changed');
    } finally {
      setImporting(false);
    }
  };

  const executeDecryptedImport = async () => {
    if (!pendingEncryptedBackup) return;
    setImporting(true);
    try {
      const dec = await decryptBackupAsync(pendingEncryptedBackup, importPassphrase);
      if (!dec.ok) {
        toast.error(dec.error);
        return;
      }
      setShowImportModal(false);
      setPendingEncryptedBackup(null);
      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(dec.json);
      } catch {
        toast.error('Decrypted file is not valid JSON');
        return;
      }
      await applyBackup(parsedJson);
    } catch (e) {
      console.error('Decryption failed', e);
      toast.error('Could not decrypt backup');
    } finally {
      setImporting(false);
    }
  };

  const hasExportPassphrase = exportPassphrase.length > 0;
  const exportMismatch = hasExportPassphrase && exportPassphrase !== confirmPassphrase;

  return (
    <Screen scroll>
      <ScreenHeader title="Backup &amp; restore" compact onBack={() => router.back()} />
      <View className="px-screen">
        <Card className="items-center px-5 py-6">
          <View className="w-14 h-14 rounded-full bg-accentSoft items-center justify-center mb-3">
            <IconSymbol name="database" size={24} color={colors.accent} />
          </View>
          <AppText variant="title3">Your data, your file</AppText>
          <AppText variant="footnote" color="text-textMuted" className="text-center mt-1.5">
            Export your moods and entries to a JSON file you can keep or move to another device, then
            restore it here anytime.
          </AppText>
        </Card>

        {nudge !== 'none' ? (
          <Card className="flex-row items-start px-4 py-3.5 mt-4">
            <IconSymbol name="alert-circle" size={19} color={colors.accent} />
            <View className="flex-1 ml-3">
              <AppText variant="callout">
                {nudge === 'never' ? 'Keep a copy of your journal' : 'Time for a fresh backup'}
              </AppText>
              <AppText variant="caption" color="text-textMuted" className="mt-0.5">
                {nudge === 'never'
                  ? `${entryCount} days logged. Export a copy and check that you saved it outside this app.`
                  : `Last export attempted ${sinceDays} days ago. Save a fresh copy somewhere you can find it.`}
              </AppText>
            </View>
          </Card>
        ) : sinceDays !== null ? (
          <AppText variant="caption" color="text-textFaint" className="mt-4 text-center">
            Last export attempted {sinceDays === 0 ? 'today' : `${sinceDays} days ago`}. Check that you saved the file; closing the share sheet does not confirm a saved backup.
          </AppText>
        ) : null}

        <SectionLabel className="mt-8">Export</SectionLabel>
        <Card className="px-4 py-4">
          <Button
            title="Export data to JSON"
            leftIcon="upload"
            variant="secondary"
            fullWidth
            loading={exporting}
            onPress={() => {
              setExportPassphrase('');
              setConfirmPassphrase('');
              setShowExportModal(true);
            }}
          />
        </Card>

        <SectionLabel className="mt-8">Restore</SectionLabel>
        <Card className="px-4 py-4">
          <Button
            title="Import from JSON"
            leftIcon="download"
            variant="secondary"
            fullWidth
            loading={importing}
            onPress={importData}
          />
          <AppText variant="caption" color="text-textFaint" className="mt-3">
            Importing previews existing days first. New days and moods are added; existing days stay
            unchanged unless you restore them separately. A file that is damaged or incomplete is rejected whole — a
            failed import never leaves half your data behind.
          </AppText>
          <AppText variant="caption" color="text-textFaint" className="mt-2">
            Backups can be encrypted with an optional passphrase using AES-256, or exported as plain
            JSON. You will be reminded to export again after {BACKUP_STALE_DAYS} days.
          </AppText>
        </Card>
      </View>

      {/* Export Passphrase Modal */}
      <Modal
        visible={showExportModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowExportModal(false)}
        statusBarTranslucent
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          className="flex-1 justify-end bg-shadow/50"
        >
          <Pressable
            className="flex-1"
            onPress={() => setShowExportModal(false)}
            accessibilityRole="button"
            accessibilityLabel="Dismiss"
          />
          <View
            className="bg-surface rounded-t-3xl px-5 pt-3"
            style={{ paddingBottom: Math.max(insets.bottom, 20) }}
          >
            <View className="w-10 h-1 rounded-full bg-border self-center mb-4" />
            <AppText variant="title3" className="mb-1">
              Export Backup
            </AppText>
            <AppText variant="caption" color="text-textMuted" className="mb-4">
              Protect your backup with a passphrase to encrypt it (AES-256), or leave blank for a
              plain JSON export.
            </AppText>

            <TextInput
              value={exportPassphrase}
              onChangeText={setExportPassphrase}
              placeholder="Passphrase (optional)"
              placeholderTextColor={colors.textFaint}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              className="bg-surface border border-border rounded-xl px-4 h-12 text-body text-text mb-3"
              style={{ fontFamily: 'Inter_400Regular' }}
              accessibilityLabel="Passphrase"
            />

            {hasExportPassphrase && (
              <TextInput
                value={confirmPassphrase}
                onChangeText={setConfirmPassphrase}
                placeholder="Confirm passphrase"
                placeholderTextColor={colors.textFaint}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                className="bg-surface border border-border rounded-xl px-4 h-12 text-body text-text mb-2"
                style={{ fontFamily: 'Inter_400Regular' }}
                accessibilityLabel="Confirm passphrase"
              />
            )}

            {exportMismatch && (
              <AppText variant="caption" className="text-red-500 mb-2">
                Passphrases do not match
              </AppText>
            )}

            {hasExportPassphrase && !exportMismatch && (
              <AppText variant="caption" color="text-textFaint" className="mb-3">
                Important: If you set a passphrase, it is never stored. If forgotten, this backup
                cannot be decrypted.
              </AppText>
            )}

            <View className="flex-row gap-3 mt-3">
              <View className="flex-1">
                <Button
                  title="Cancel"
                  variant="secondary"
                  fullWidth
                  onPress={() => setShowExportModal(false)}
                />
              </View>
              <View className="flex-1">
                <Button
                  title={hasExportPassphrase ? 'Export Encrypted' : 'Export Plain'}
                  variant="primary"
                  fullWidth
                  disabled={exportMismatch}
                  onPress={() => executeExport(hasExportPassphrase ? exportPassphrase : undefined)}
                />
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Import Passphrase Modal */}
      <Modal
        visible={showImportModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setShowImportModal(false);
          setPendingEncryptedBackup(null);
        }}
        statusBarTranslucent
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          className="flex-1 justify-end bg-shadow/50"
        >
          <Pressable
            className="flex-1"
            onPress={() => {
              setShowImportModal(false);
              setPendingEncryptedBackup(null);
            }}
            accessibilityRole="button"
            accessibilityLabel="Dismiss"
          />
          <View
            className="bg-surface rounded-t-3xl px-5 pt-3"
            style={{ paddingBottom: Math.max(insets.bottom, 20) }}
          >
            <View className="w-10 h-1 rounded-full bg-border self-center mb-4" />
            <AppText variant="title3" className="mb-1">
              Encrypted Backup
            </AppText>
            <AppText variant="caption" color="text-textMuted" className="mb-4">
              This backup file is encrypted with AES-256. Enter the passphrase you used when
              exporting to restore your data.
            </AppText>

            <TextInput
              value={importPassphrase}
              onChangeText={setImportPassphrase}
              placeholder="Enter passphrase"
              placeholderTextColor={colors.textFaint}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              autoFocus
              className="bg-surface border border-border rounded-xl px-4 h-12 text-body text-text mb-4"
              style={{ fontFamily: 'Inter_400Regular' }}
              accessibilityLabel="Passphrase"
            />

            <View className="flex-row gap-3">
              <View className="flex-1">
                <Button
                  title="Cancel"
                  variant="secondary"
                  fullWidth
                  onPress={() => {
                    setShowImportModal(false);
                    setPendingEncryptedBackup(null);
                  }}
                />
              </View>
              <View className="flex-1">
                <Button
                  title="Decrypt &amp; Restore"
                  variant="primary"
                  fullWidth
                  disabled={!importPassphrase}
                  loading={importing}
                  onPress={executeDecryptedImport}
                />
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </Screen>
  );
}
