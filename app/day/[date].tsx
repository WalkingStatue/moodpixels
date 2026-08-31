import { View, Text, Button, TouchableOpacity, ScrollView, TextInput, Alert } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { db } from '../../db/db';
import { moodDefinitions, dayEntries, dayEntryMoods } from '../../db/schema';
import { eq, and } from 'drizzle-orm';
import { useState, useEffect } from 'react';
import * as Haptics from 'expo-haptics';

export default function DayDetailScreen() {
  const { date } = useLocalSearchParams<{ date: string }>();
  const router = useRouter();

  const { data: moods } = useLiveQuery(
    db.select().from(moodDefinitions).where(eq(moodDefinitions.isArchived, false))
  );

  const [selectedMoods, setSelectedMoods] = useState<string[]>([]);
  const [note, setNote] = useState('');

  useEffect(() => {
    async function loadExisting() {
      const entry = await db.select().from(dayEntries).where(eq(dayEntries.date, date)).get();
      if (entry) {
        setNote(entry.note || '');
        const entryMoods = await db
          .select()
          .from(dayEntryMoods)
          .where(eq(dayEntryMoods.dayEntryDate, date))
          .orderBy(dayEntryMoods.loggedOrder);

        setSelectedMoods(entryMoods.map(em => em.moodId));
      }
    }
    loadExisting();
  }, [date]);

  const toggleMood = (id: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedMoods(prev =>
      prev.includes(id) ? prev.filter(m => m !== id) : [...prev, id]
    );
  };

  const handleSave = async () => {
    if (selectedMoods.length === 0) {
      Alert.alert("Please select at least one mood.");
      return;
    }

    try {
      const now = new Date().toISOString();

      // Upsert entry
      await db.insert(dayEntries).values({
        date,
        note,
        createdAt: now,
        updatedAt: now
      }).onConflictDoUpdate({
        target: dayEntries.date,
        set: { note, updatedAt: now }
      });

      // Clear old moods
      await db.delete(dayEntryMoods).where(eq(dayEntryMoods.dayEntryDate, date));

      // Insert new moods
      if (selectedMoods.length > 0) {
         await db.insert(dayEntryMoods).values(
          selectedMoods.map((moodId, index) => ({
            dayEntryDate: date,
            moodId,
            loggedOrder: index
          }))
        );
      }

      router.back();
    } catch (e) {
      Alert.alert("Error saving entry");
      console.error(e);
    }
  };

  return (
    <View className="flex-1 p-4 bg-cream dark:bg-navy mt-4">
      <Text className="text-2xl font-bold mb-4 text-black dark:text-white text-center">{date}</Text>

      <Text className="text-lg font-semibold mb-2 text-black dark:text-white">How was your day?</Text>
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="py-2 flex-row mb-6">
          {moods?.map(mood => {
            const isSelected = selectedMoods.includes(mood.id);
            return (
              <TouchableOpacity
                key={mood.id}
                onPress={() => toggleMood(mood.id)}
                style={{ backgroundColor: isSelected ? mood.colorHex : 'transparent', borderColor: mood.colorHex, borderWidth: 2 }}
                className="rounded-full px-4 py-2 mr-2 flex-row items-center justify-center"
              >
                <Text className="text-xl mr-1">{mood.icon}</Text>
                <Text className={`font-semibold ${isSelected ? 'text-white' : 'text-black dark:text-white'}`}>{mood.label}</Text>
              </TouchableOpacity>
            )
          })}
        </ScrollView>
      </View>

      <Text className="text-lg font-semibold mb-2 text-black dark:text-white">Note (optional)</Text>
      <TextInput
        value={note}
        onChangeText={setNote}
        maxLength={100}
        placeholder="Short note (max 100 chars)..."
        placeholderTextColor="gray"
        className="bg-white dark:bg-gray-800 p-4 rounded-xl text-black dark:text-white mb-8 border border-gray-200 dark:border-gray-700"
      />

      <View className="flex-row justify-end space-x-4">
        <Button title="Cancel" color="gray" onPress={() => router.back()} />
        <Button title="Save" onPress={handleSave} />
      </View>
    </View>
  );
}