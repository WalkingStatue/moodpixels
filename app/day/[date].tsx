import { View, ScrollView, TextInput, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { db } from '../../db/db';
import { moodDefinitions, dayEntries, dayEntryMoods } from '../../db/schema';
import { eq } from 'drizzle-orm';
import { useState, useEffect } from 'react';
import { Screen } from '../../components/Screen';
import { AppText } from '../../components/AppText';
import { MoodPill } from '../../components/MoodPill';
import { SectionLabel } from '../../components/SectionLabel';
import { labelToEmotion } from '../../components/MoodFace';
import type { EmotionName } from '../../components/MoodFace';
import { Button } from '../../components/Button';
import { PressableScale } from '../../components/PressableScale';
import { IconSymbol } from '../../components/IconSymbol';
import { LoadingState } from '../../components/LoadingState';
import { useToast } from '../../components/Toast';
import { useThemeColors } from '../../lib/theme';
import { MONTH_NAMES } from '../../lib/grid';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Note length limit.
 *
 * Was 100, which is a tweet-and-a-half and too short for a journal — some days
 * the note IS the entry. 500 still keeps the grid's note list scannable.
 */
const MAX_NOTE_LENGTH = 500;

function formatDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return `${WEEKDAYS[dt.getDay()]}, ${d} ${MONTH_NAMES[m - 1]} ${y}`;
}

export default function DayDetailScreen() {
  const { date } = useLocalSearchParams<{ date: string }>();
  const router = useRouter();
  const colors = useThemeColors();
  const toast = useToast();

  const { data: moods } = useLiveQuery(
    db
      .select()
      .from(moodDefinitions)
      .where(eq(moodDefinitions.isArchived, false))
      .orderBy(moodDefinitions.sortOrder),
  );

  const [selectedMoods, setSelectedMoods] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [hasExisting, setHasExisting] = useState(false);

  useEffect(() => {
    async function loadExisting() {
      const entry = await db.select().from(dayEntries).where(eq(dayEntries.date, date)).get();
      if (entry) {
        setHasExisting(true);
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
    const trimmedNote = note.trim();

    // A day needs a mood OR a note — not necessarily a mood. Requiring one
    // meant a day you only wanted to write about could not be saved at all.
    if (selectedMoods.length === 0 && !trimmedNote) {
      toast.error('Pick a mood or write a note');
      return;
    }
    try {
      const now = new Date().toISOString();
      await db
        .insert(dayEntries)
        .values({ date, note: trimmedNote, createdAt: now, updatedAt: now })
        .onConflictDoUpdate({
          target: dayEntries.date,
          set: { note: trimmedNote, updatedAt: now },
        });

      // Selection ORDER is the user's mood priority and drives the grid cell
      // color, so the rows are rewritten wholesale rather than merged.
      await db.delete(dayEntryMoods).where(eq(dayEntryMoods.dayEntryDate, date));
      if (selectedMoods.length > 0) {
        await db
          .insert(dayEntryMoods)
          .values(
            selectedMoods.map((moodId, index) => ({ dayEntryDate: date, moodId, loggedOrder: index })),
          );
      }
      router.back();
    } catch (e) {
      console.error(e);
      toast.error('Could not save entry');
    }
  };

  const handleClear = () => {
    Alert.alert('Clear this day?', 'The moods and note logged for this day will be removed.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear',
        style: 'destructive',
        onPress: async () => {
          try {
            await db.delete(dayEntryMoods).where(eq(dayEntryMoods.dayEntryDate, date));
            await db.delete(dayEntries).where(eq(dayEntries.date, date));
            router.back();
          } catch (e) {
            console.error(e);
            toast.error('Could not clear the day');
          }
        },
      },
    ]);
  };

  if (!moods) return <LoadingState />;

  return (
    <Screen edges={['top', 'bottom']}>
      {/* Sheet handle */}
      <View className="items-center pb-1">
        <View className="w-10 h-1.5 rounded-full bg-border" />
      </View>

      {/* Header */}
      <View className="flex-row items-center px-screen py-2">
        <View className="flex-1">
          <AppText variant="title3">{date ? formatDate(date) : ''}</AppText>
          <AppText variant="footnote" color="text-textMuted" className="mt-0.5">
            How was your day?
          </AppText>
        </View>
        <PressableScale
          onPress={() => router.back()}
          haptic
          activeScale={0.9}
          className="w-9 h-9 -mr-1 rounded-full items-center justify-center bg-surfaceAlt"
        >
          <IconSymbol name="x" size={19} color={colors.textMuted} />
        </PressableScale>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView className="px-screen" showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {/*
            A fixed two-column grid, not a ragged wrap: pill widths vary with
            label length, so free wrapping leaves uneven gaps and rows that do
            not line up. Each pill fills its column instead.
          */}
          <View className="flex-row flex-wrap" style={{ marginTop: 10, marginHorizontal: -4 }}>
            {moods.map((mood) => {
              // `emotion` is authoritative; labelToEmotion covers custom labels
              // the seed backfill could not resolve.
              const emotion = (mood.emotion as EmotionName | null) ?? labelToEmotion(mood.label);
              return (
                <View key={mood.id} style={{ width: '50%' }} className="px-1 mb-2">
                  <MoodPill
                    label={mood.label}
                    emotion={emotion}
                    emoji={mood.icon}
                    colorHex={mood.colorHex}
                    selected={selectedMoods.includes(mood.id)}
                    onPress={() => toggleMood(mood.id)}
                  />
                </View>
              );
            })}
          </View>

          <SectionLabel className="mt-6">Note</SectionLabel>
          <TextInput
            value={note}
            onChangeText={setNote}
            maxLength={MAX_NOTE_LENGTH}
            multiline
            placeholder="A short note about today…"
            placeholderTextColor={colors.textFaint}
            className="bg-surface border border-border rounded-xl px-4 py-4 text-body text-text min-h-[132px]"
            style={{ textAlignVertical: 'top', fontFamily: 'Inter_400Regular' }}
          />
          <AppText variant="caption" color="text-textFaint" className="text-right mt-1.5">
            {note.length}/{MAX_NOTE_LENGTH}
          </AppText>

          {hasExisting ? (
            <View className="items-center mt-5 mb-2">
              <Button title="Clear this day" variant="destructive" leftIcon="trash-2" onPress={handleClear} />
            </View>
          ) : null}

          <View className="h-4" />
        </ScrollView>
      </KeyboardAvoidingView>

      {/*
        The action bar carries its own bottom padding on top of what <Screen>
        already reserves for the system nav bar, so it never sits flush against
        the gesture pill.
      */}
      <View className="px-screen pt-3 flex-row border-t border-border" style={{ gap: 12 }}>
        <View className="flex-1">
          <Button title="Cancel" variant="secondary" fullWidth onPress={() => router.back()} />
        </View>
        <View className="flex-1">
          <Button title="Save" leftIcon="check" fullWidth onPress={handleSave} />
        </View>
      </View>
    </Screen>
  );
}
