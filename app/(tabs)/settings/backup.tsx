import { View, Modal, TextInput, KeyboardAvoidingView, Platform, Pressable, Alert } from 'react-native';
import { useRouter, useNavigation } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { finishFreshMoodSetup, SEED_VERSION } from '../../../db/seed';
import { restoreBackupRows } from '../../../db/restore';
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
import { MAX_BACKUP_FILE_BYTES } from '../../../lib/backupLimits';
import {
  encryptBackupAsync,
  decryptBackupAsync,
  isEncryptedBackup,
  type EncryptedBackup,
} from '../../../lib/backupCrypto';
import { runExternalFlow } from '../../../lib/appLock';
import { restoreHandoffGate } from '../../../lib/restoreHandoffGate';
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
  const navigation = useNavigation();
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
  const [importError, setImportError] = useState<string | null>(null);
  const [pendingEncryptedBackup, setPendingEncryptedBackup] = useState<EncryptedBackup | null>(null);

  const { data: loggedDays } = useLiveQuery(db.select({ date: dayEntries.date }).from(dayEntries));

  useEffect(() => {
    loadLastBackupAt().then(setLastBackupAt);
  }, []);

  // Keep the persisted backup handoff until leaving, so a crash after the
  // SQLite commit cannot cause startup seeding to replace restored identities.
  useEffect(() => {
    let leaving = false;
    const unsubscribeBlur = navigation.addListener('blur', () => { void restoreHandoffGate.close(); });
    const unsubscribeRemove = navigation.addListener('beforeRemove', (event) => {
      if (leaving) return;
      event.preventDefault();
      const importsFinished = restoreHandoffGate.close();
      void (async () => {
        await importsFinished;
        const state = await AsyncStorage.getItem('moodpixels_onboarding');
        if (state?.startsWith('handoff:backup:')) {
          await finishFreshMoodSetup();
          await AsyncStorage.setItem('moodpixels_onboarding', 'complete');
        }
        leaving = true;
        navigation.dispatch(event.data.action);
      })().catch((error) => {
        console.error('Could not finish restore setup', error);
        toast.error('Could not finish setup. Please try again.');
      });
    });
    return () => { unsubscribeBlur(); unsubscribeRemove(); };
  }, [navigation, toast]);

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

      const validated = parseBackup(backup);
      if (!validated.ok) {
        toast.error(`Cannot export a restorable backup: ${validated.error}`);
        return;
      }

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

      if (file.size > MAX_BACKUP_FILE_BYTES) {
        file.delete();
        toast.error(passphrase ? 'This backup is too large to restore. Try exporting without encryption.' : 'This backup is too large for the current restore limit.');
        return;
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

      // The share sheet cannot tell us whether the file was saved.
      const saved = await new Promise<boolean>((resolve) => Alert.alert(
        'Did you save your backup?',
        'Confirm only if you saved a copy outside MoodPixels.',
        [
          { text: 'Not yet', style: 'cancel', onPress: () => resolve(false) },
          { text: 'Yes, I saved it', onPress: () => resolve(true) },
        ],
        { cancelable: true, onDismiss: () => resolve(false) },
      ));
      if (saved) {
        const now = Date.now();
        await recordBackup(now);
        setLastBackupAt(now);
      }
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
    const skippedDates = new Set(preview.conflictingDates);

    const action = await new Promise<'cancel' | 'new' | 'replace'>((resolve) => {
        Alert.alert(
          'Review restore',
          `${preview.newDates.length} new days can be imported. ${skippedDates.size} existing day${skippedDates.size === 1 ? '' : 's'} can be kept or replaced. Existing mood definitions will be kept; missing moods will be added.`,
          [
            { text: 'Cancel', style: 'cancel', onPress: () => resolve('cancel') },
            { text: 'Import new days', onPress: () => resolve('new') },
            ...(skippedDates.size ? [{ text: 'Restore existing days', onPress: () => resolve('replace' as const) }] : []),
          ],
          { cancelable: true, onDismiss: () => resolve('cancel') },
        );
    });
    if (action === 'cancel') return;
    if (action === 'replace') {
      const confirmed = await new Promise<boolean>((resolve) => Alert.alert(
        'Replace existing days?',
        `This replaces notes and moods for ${skippedDates.size} existing day${skippedDates.size === 1 ? '' : 's'} with the backup. Current changes to those days will be lost.`,
        [{ text: 'Cancel', style: 'cancel', onPress: () => resolve(false) }, { text: 'Replace days', style: 'destructive', onPress: () => resolve(true) }],
        { cancelable: true, onDismiss: () => resolve(false) },
      ));
      if (!confirmed) return;
    }

    const state = await AsyncStorage.getItem('moodpixels_onboarding');
    const { addedMoods, addedEntries } = restoreBackupRows(backup.moods, backup.entries, backup.entryMoods,
      state?.startsWith('handoff:backup:') ? SEED_VERSION : undefined, action === 'replace' ? skippedDates : new Set());

    toast.success(
      `Restored ${addedEntries} ${addedEntries === 1 ? 'day' : 'days'} and ${addedMoods} new moods`,
    );
  };

  const importData = async () => {
    const release = restoreHandoffGate.beginImport();
    if (!release) return;
    setImporting(true);
    try {
      const result = await runExternalFlow(() =>
        DocumentPicker.getDocumentAsync({
          type: 'application/json',
          copyToCacheDirectory: true,
        }),
      );
      if (result.canceled || !result.assets?.length) return;

      const file = new File(result.assets[0].uri);
      if (file.size > MAX_BACKUP_FILE_BYTES) {
        toast.error('That backup is too large to import safely');
        return;
      }
      const text = await file.text();
      if (text.length > MAX_BACKUP_FILE_BYTES) {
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
        setImportError(null);
        setShowImportModal(true);
        return;
      }

      await applyBackup(raw);
    } catch (e) {
      console.error('Import failed', e);
      toast.error('Import failed — nothing was changed');
    } finally {
      setImporting(false);
      release();
    }
  };

  const executeDecryptedImport = async () => {
    if (!pendingEncryptedBackup) return;
    const release = restoreHandoffGate.beginImport();
    if (!release) return;
    setImporting(true);
    setImportError(null);
    try {
      const dec = await decryptBackupAsync(pendingEncryptedBackup, importPassphrase);
      if (!dec.ok) {
        setImportError(dec.error);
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
      setImportError('Could not decrypt backup');
    } finally {
      setImporting(false);
      release();
    }
  };

  const hasExportPassphrase = exportPassphrase.length > 0;
  const exportMismatch = hasExportPassphrase && exportPassphrase !== confirmPassphrase;

  return (
    <Screen scroll>
      <ScreenHeader title="Backup &amp; restore" compact onBack={() => router.canGoBack() ? router.back() : router.replace('/')} />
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
                  : `Last confirmed backup was ${sinceDays} days ago. Save a fresh copy somewhere you can find it.`}
              </AppText>
            </View>
          </Card>
        ) : sinceDays !== null ? (
          <AppText variant="caption" color="text-textFaint" className="mt-4 text-center">
            Last confirmed backup {sinceDays === 0 ? 'today' : `${sinceDays} days ago`}.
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
              onChangeText={(value) => { setImportPassphrase(value); setImportError(null); }}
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

            {importError ? <AppText variant="caption" color="text-danger" className="mb-3">{importError}</AppText> : null}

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
                  title="Decrypt"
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
