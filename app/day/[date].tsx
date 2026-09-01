import { View, Text, ScrollView, TextInput } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { db } from '../../db/db';
import { moodDefinitions, dayEntries, dayEntryMoods } from '../../db/schema';
import { eq } from 'drizzle-orm';
import { useState, useEffect } from 'react';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { MoodPill } from '../../components/MoodPill';
import { labelToEmotion } from '../../components/MoodFace';
import { Button } from '../../components/Button';
import { PressableScale } from '../../components/PressableScale';
import { IconSymbol } from '../../components/IconSymbol';
import { LoadingState } from '../../components/LoadingState';
import { useToast } from '../../components/Toast';
import { useThemeColors } from '../../lib/theme';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return `${WEEKDAYS[dt.getDay()]}, ${d} ${MONTHS[m - 1]} ${y}`;
}

export default function DayDetailScreen() {
  const { date } = useLocalSearchParams<{ date: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const toast = useToast();

  const { data: moods } = useLiveQuery(
    db.select().from(moodDefinitions).where(eq(moodDefinitions.isArchived, false)).orderBy(moodDefinitions.sortOrder),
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
        setSelectedMoods(entryMoods.map((em) => em.moodId));
      }
    }
    loadExisting();
  }, [date]);

  const toggleMood = (id: string) => {
    setSelectedMoods((prev) => (prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]));
  };

  const handleSave = async () => {
    if (selectedMoods.length === 0) {
      toast.error('Pick at least one mood');
      return;
    }
    try {
      const now = new Date().toISOString();
      await db
        .insert(dayEntries)
        .values({ date, note, createdAt: now, updatedAt: now })
        .onConflictDoUpdate({ target: dayEntries.date, set: { note, updatedAt: now } });

      await db.delete(dayEntryMoods).where(eq(dayEntryMoods.dayEntryDate, date));
      await db.insert(dayEntryMoods).values(
        selectedMoods.map((moodId, index) => ({ dayEntryDate: date, moodId, loggedOrder: index })),
      );
      router.back();
    } catch (e) {
      console.error(e);
      toast.error('Could not save entry');
    }
  };

  if (!moods) return <LoadingState />;

  return (
    <View className="flex-1 bg-background" style={{ paddingBottom: insets.bottom }}>
      {/* Sheet handle */}
      <View className="items-center pt-2.5 pb-1">
        <View className="w-10 h-1 rounded-full bg-border" />
      </View>

      {/* Header */}
      <View className="flex-row items-center px-screen py-2">
        <View className="flex-1">
          <Text className="text-title3 font-bold text-text">{date ? formatDate(date) : ''}</Text>
          <Text className="text-footnote text-textMuted">How was your day?</Text>
        </View>
        <PressableScale onPress={() => router.back()} haptic className="p-2 -mr-1 rounded-full">
          <IconSymbol name="x" size={24} color={colors.textMuted} />
        </PressableScale>
      </View>

      <ScrollView className="px-screen" showsVerticalScrollIndicator={false}>
        <View className="flex-row flex-wrap" style={{ marginTop: 8 }}>
          {moods.map((mood, i) => (
            <Animated.View key={mood.id} entering={FadeInDown.delay(i * 30).springify().damping(18)} className="mb-2">
              <MoodPill
                label={mood.label}
                emotion={labelToEmotion(mood.label)}
                emoji={mood.icon}
                colorHex={mood.colorHex}
                selected={selectedMoods.includes(mood.id)}
                onPress={() => toggleMood(mood.id)}
              />
            </Animated.View>
          ))}
        </View>

        <Text className="text-caption font-semibold uppercase tracking-wide text-textMuted mb-2 mt-6">
          Note
        </Text>
        <TextInput
          value={note}
          onChangeText={setNote}
          maxLength={100}
          multiline
          placeholder="A short note about today…"
          placeholderTextColor={colors.textFaint}
          className="bg-surfaceAlt border border-border rounded-md px-4 py-3.5 text-body text-text min-h-[80px]"
          style={{ textAlignVertical: 'top' }}
        />
        <Text className="text-caption text-textMuted text-right mt-1">{note.length}/100</Text>
      </ScrollView>

      <View className="px-screen pt-2 flex-row" style={{ gap: 12 }}>
        <View className="flex-1">
          <Button title="Cancel" variant="secondary" fullWidth onPress={() => router.back()} />
        </View>
        <View className="flex-1">
          <Button title="Save" leftIcon="check" fullWidth onPress={handleSave} />
        </View>
      </View>
    </View>
  );
}
