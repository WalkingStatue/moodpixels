import { View } from 'react-native';
import { useRouter } from 'expo-router';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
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
import { buildBackup, backupFileName, parseBackup } from '../../../lib/backup';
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
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [lastBackupAt, setLastBackupAt] = useState<number | null>(null);
  const colors = useThemeColors();

  const { data: loggedDays } = useLiveQuery(db.select({ date: dayEntries.date }).from(dayEntries));

  useEffect(() => {
    loadLastBackupAt().then(setLastBackupAt);
  }, []);

  const entryCount = loggedDays?.length ?? 0;
  const nudge = backupNudge({ lastBackupAt, entryCount });
  const sinceDays = daysSinceBackup(lastBackupAt);

  const exportData = async () => {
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
      if (file.exists) file.delete();
      file.create();
      file.write(JSON.stringify(backup, null, 2));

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
      const text = await new File(result.assets[0].uri).text();

      let raw: unknown;
      try {
        raw = JSON.parse(text);
      } catch {
        toast.error('That file is not valid JSON');
        return;
      }

      // Validated in full BEFORE anything is written. A backup whose logged
      // moods point at moods it does not contain used to be inserted anyway,
      // and the grid's leftJoin then dropped those days without a word.
      const parsed = parseBackup(raw);
      if (!parsed.ok) {
        toast.error(parsed.error);
        return;
      }
      const { backup, stats } = parsed;

      await db.transaction(async (tx) => {
        // Moods first: day_entry_moods.mood_id is a foreign key to them, and
        // foreign keys are now enforced (see db/db.ts).
        for (const mood of backup.moods) {
          await tx
            .insert(moodDefinitions)
            .values(mood)
            .onConflictDoUpdate({ target: moodDefinitions.id, set: mood });
        }
        for (const entry of backup.entries) {
          await tx
            .insert(dayEntries)
            .values(entry)
            .onConflictDoUpdate({ target: dayEntries.date, set: entry });
        }
        for (const em of backup.entryMoods) {
          await tx
            .insert(dayEntryMoods)
            .values(em)
            .onConflictDoUpdate({
              target: [dayEntryMoods.dayEntryDate, dayEntryMoods.moodId],
              set: { loggedOrder: em.loggedOrder },
            });
        }
      });

      toast.success(
        `Imported ${stats.entries} ${stats.entries === 1 ? 'day' : 'days'} and ${stats.moods} moods`,
      );
    } catch (e) {
      console.error('Import failed', e);
      toast.error('Import failed — nothing was changed');
    } finally {
      setImporting(false);
    }
  };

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
                {nudge === 'never' ? 'You have no backup yet' : 'Your backup is out of date'}
              </AppText>
              <AppText variant="caption" color="text-textMuted" className="mt-0.5">
                {nudge === 'never'
                  ? `${entryCount} days logged, and nothing saved anywhere else. A lost phone loses all of it.`
                  : `Last exported ${sinceDays} days ago. Anything since then exists only on this device.`}
              </AppText>
            </View>
          </Card>
        ) : sinceDays !== null ? (
          <AppText variant="caption" color="text-textFaint" className="mt-4 text-center">
            Last exported {sinceDays === 0 ? 'today' : `${sinceDays} days ago`}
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
            onPress={exportData}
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
            Importing merges into what is already here: days and moods with the same id are updated,
            everything else is added. A file that is damaged or incomplete is rejected whole — a
            failed import never leaves half your data behind.
          </AppText>
          <AppText variant="caption" color="text-textFaint" className="mt-2">
            The file is plain JSON and is not encrypted — treat it like a diary and keep it
            somewhere you would keep one. You will be reminded to export again after{' '}
            {BACKUP_STALE_DAYS} days.
          </AppText>
        </Card>
      </View>
    </Screen>
  );
}
