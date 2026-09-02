import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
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

export default function BackupScreen() {
  const router = useRouter();
  const toast = useToast();
  const [importing, setImporting] = useState(false);
  const colors = useThemeColors();

  const exportData = async () => {
    try {
      const data = {
        moods: await db.select().from(moodDefinitions),
        entries: await db.select().from(dayEntries),
        entryMoods: await db.select().from(dayEntryMoods),
      };

      const file = new File(Paths.document, 'moodpixels_backup.json');
      if (file.exists) file.delete();
      file.create();
      file.write(JSON.stringify(data));

      const isAvailable = await Sharing.isAvailableAsync();
      if (isAvailable) {
        await Sharing.shareAsync(file.uri);
      } else {
        toast.error('Sharing not available');
      }
    } catch (e) {
      toast.error('Export failed');
    }
  };

  const importData = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: 'application/json' });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        setImporting(true);
        const fileContent = await new File(result.assets[0].uri).text();
        const data = JSON.parse(fileContent);

        if (!data.moods || !data.entries || !data.entryMoods) {
          toast.error('Invalid backup file');
          return;
        }

        await db.transaction(async (tx) => {
          for (const mood of data.moods) {
            await tx.insert(moodDefinitions).values(mood).onConflictDoUpdate({
              target: moodDefinitions.id,
              set: mood,
            });
          }
          for (const entry of data.entries) {
            await tx.insert(dayEntries).values(entry).onConflictDoUpdate({
              target: dayEntries.date,
              set: entry,
            });
          }
          for (const em of data.entryMoods) {
            await tx.insert(dayEntryMoods).values(em).onConflictDoNothing();
          }
        });

        toast.success('Import successful');
      }
    } catch (e) {
      console.error(e);
      toast.error('Import failed');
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

        <SectionLabel className="mt-8">Export</SectionLabel>
        <Card className="px-4 py-4">
          <Button title="Export data to JSON" leftIcon="upload" variant="secondary" fullWidth onPress={exportData} />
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
            everything else is added.
          </AppText>
        </Card>
      </View>
    </Screen>
  );
}
