import { View, Text, Button, Alert } from 'react-native';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import { db } from '../../db/db';
import { moodDefinitions, dayEntries, dayEntryMoods } from '../../db/schema';

export default function BackupScreen() {
  const exportData = async () => {
    try {
      const data = {
        moods: await db.select().from(moodDefinitions),
        entries: await db.select().from(dayEntries),
        entryMoods: await db.select().from(dayEntryMoods),
      };

      const fileUri = FileSystem.documentDirectory + 'moodpixels_backup.json';
      await FileSystem.writeAsStringAsync(fileUri, JSON.stringify(data));

      const isAvailable = await Sharing.isAvailableAsync();
      if (isAvailable) {
        await Sharing.shareAsync(fileUri);
      } else {
        Alert.alert("Sharing not available");
      }
    } catch (e) {
      Alert.alert("Export failed");
    }
  };

  const importData = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: 'application/json' });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        const fileUri = result.assets[0].uri;
        const fileContent = await FileSystem.readAsStringAsync(fileUri);
        const data = JSON.parse(fileContent);

        if (!data.moods || !data.entries || !data.entryMoods) {
           Alert.alert("Invalid backup file");
           return;
        }

        // Insert/Merge Logic
        await db.transaction(async (tx) => {
           for (const mood of data.moods) {
              await tx.insert(moodDefinitions).values(mood).onConflictDoUpdate({
                  target: moodDefinitions.id,
                  set: mood
              });
           }
           for (const entry of data.entries) {
              await tx.insert(dayEntries).values(entry).onConflictDoUpdate({
                  target: dayEntries.date,
                  set: entry
              });
           }
           for (const em of data.entryMoods) {
               try {
                  await tx.insert(dayEntryMoods).values(em).onConflictDoNothing();
               } catch(e) { } // Ignore if exists
           }
        });

        Alert.alert("Import successful");
      }
    } catch (e) {
      console.error(e);
      Alert.alert("Import failed");
    }
  };

  return (
    <View className="flex-1 items-center justify-center bg-cream dark:bg-navy p-4">
      <Text className="text-xl text-black dark:text-white mb-6">Data Backup & Restore</Text>
      <View className="w-full space-y-4 mb-4">
        <Button title="Export Data to JSON" onPress={exportData} />
      </View>
      <View className="w-full space-y-4 mt-4">
        <Button title="Import Data from JSON" onPress={importData} />
      </View>
    </View>
  );
}