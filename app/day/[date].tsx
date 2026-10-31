import { View, ScrollView, TextInput, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { useLocalSearchParams, useRouter, useNavigation } from 'expo-router';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { db } from '../../db/db';
import { moodDefinitions, dayEntries, dayEntryMoods } from '../../db/schema';
import { desc, eq, sql } from 'drizzle-orm';
import { useMemo, useState, useEffect, useRef } from 'react';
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
import { promoteToPrimary, toggleSelection } from '../../lib/daySelection';
import { isEditableDateKey } from '../../lib/backup';
import { todayStr } from '../../lib/streaks';
import { afterEntrySave } from '../../lib/onboardingNavigation';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Note length limit.
 *
 * Was 100, which is a tweet-and-a-half and too short for a journal — some days
 * the note IS the entry. 500 still keeps the grid's note list scannable.
 */
const MAX_NOTE_LENGTH = 500;

/**
 * How many moods to pin above the full list.
 *
 * All 27 emotions are seeded, so the full list is a long scroll on the app's
 * most-used screen. Six covers a typical person's habitual moods in one screen
 * without the shortcut becoming a second list to search.
 */
const RECENT_LIMIT = 6;

function formatDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return `${WEEKDAYS[dt.getDay()]}, ${d} ${MONTH_NAMES[m - 1]} ${y}`;
}

export default function DayDetailScreen() {
  const { date, onboarding } = useLocalSearchParams<{ date: string; onboarding?: string }>();
  const router = useRouter();
  if (!isEditableDateKey(date, todayStr())) {
    return (
      <Screen>
        <View className="flex-1 items-center justify-center px-8">
          <AppText variant="callout">This day cannot be opened</AppText>
          <AppText variant="footnote" className="mt-2 mb-4">Choose today or an earlier calendar day.</AppText>
          <Button title="Go to journal" onPress={() => router.replace('/')} />
        </View>
      </Screen>
    );
  }
  return <EditableDayDetailScreen key={date} date={date} onboarding={onboarding} />;
}

function EditableDayDetailScreen({ date, onboarding }: { date: string; onboarding?: string }) {
  const router = useRouter();
  const navigation = useNavigation();
  const colors = useThemeColors();
  const toast = useToast();
  /** Prevents beforeRemove from prompting when dismissal was triggered by a successful save/clear. */
  const isSaving = useRef(false);

  const { data: moods } = useLiveQuery(
    db
      .select()
      .from(moodDefinitions)
      .orderBy(moodDefinitions.sortOrder),
  );

  /**
   * Most-used moods, so the habitual few are reachable without scrolling.
   * Ordered by use, then by most recent day logged, so a new favourite climbs
   * rather than sitting behind a mood abandoned months ago.
   */
  const { data: usage } = useLiveQuery(
    db
      .select({
        moodId: dayEntryMoods.moodId,
        uses: sql<number>`count(*)`.as('uses'),
        lastUsed: sql<string>`max(${dayEntryMoods.dayEntryDate})`.as('last_used'),
      })
      .from(dayEntryMoods)
      .groupBy(dayEntryMoods.moodId)
      .orderBy(desc(sql`uses`), desc(sql`last_used`))
      .limit(RECENT_LIMIT),
  );

  const [selectedMoods, setSelectedMoods] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [hasExisting, setHasExisting] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  /** What was on disk when the sheet opened, for the dirty check. */
  const [initial, setInitial] = useState<{ moods: string[]; note: string }>({
    moods: [],
    note: '',
  });

  useEffect(() => {
    async function loadExisting() {
      const entry = await db.select().from(dayEntries).where(eq(dayEntries.date, date)).get();
      if (entry) {
        const entryMoods = await db
          .select()
          .from(dayEntryMoods)
          .where(eq(dayEntryMoods.dayEntryDate, date))
          .orderBy(dayEntryMoods.loggedOrder);
        const ids = entryMoods.map((em) => em.moodId);
        const existingNote = entry.note || '';

        setHasExisting(true);
        setNote(existingNote);
        setSelectedMoods(ids);
        setInitial({ moods: ids, note: existingNote });
      }
      setLoaded(true);
    }
    loadExisting().catch((error) => {
      console.error('Could not load entry', error);
      setLoadFailed(true);
    });
  }, [date]);

  /**
   * Whether anything would be lost by closing now.
   *
   * Mood ORDER counts as a change, not just the set: reordering is a real edit
   * that changes which mood paints the grid cell.
   */
  const isDirty = useMemo(() => {
    if (!loaded) return false;
    if (note.trim() !== initial.note.trim()) return true;
    if (selectedMoods.length !== initial.moods.length) return true;
    return selectedMoods.some((id, i) => id !== initial.moods[i]);
  }, [loaded, note, selectedMoods, initial]);

  /**
   * Q4 follow-up: intercept system-initiated dismiss (Android back gesture,
   * iOS swipe-down, hardware back) and button dismissals so unsaved changes
   * are not silently lost. When saving or clearing, isSaving bypasses this guard.
   */
  useEffect(() => {
    const unsubscribe = navigation.addListener(
      'beforeRemove',
      (e: { preventDefault: () => void; data: { action: any } }) => {
        if (!isDirty || isSaving.current) return;
        e.preventDefault();
        Alert.alert('Discard changes?', 'Your edits to this day will not be saved.', [
          { text: 'Keep editing', style: 'cancel' },
          {
            text: 'Discard',
            style: 'destructive',
            onPress: () => {
              isSaving.current = true;
              navigation.dispatch(e.data.action);
            },
          },
        ]);
      },
    );
    return unsubscribe;
  }, [navigation, isDirty]);

  const toggleMood = (id: string) => setSelectedMoods((prev) => toggleSelection(prev, id));

  const promote = (id: string) => {
    setSelectedMoods((prev) => {
      const next = promoteToPrimary(prev, id);
      if (next !== prev) toast.info('Set as the main mood');
      return next;
    });
  };

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const handleSave = async () => {
    if (!isEditableDateKey(date, todayStr())) {
      toast.error('Choose today or an earlier calendar day');
      return;
    }
    const trimmedNote = note.trim();

    // A day needs a mood OR a note — not necessarily a mood. Requiring one
    // meant a day you only wanted to write about could not be saved at all.
    if (selectedMoods.length === 0 && !trimmedNote) {
      toast.error('Pick a mood or write a note');
      return;
    }
    try {
      const now = new Date().toISOString();
      db.transaction((tx) => {
        for (const id of selectedMoods) {
          const mood = tx.select().from(moodDefinitions).where(eq(moodDefinitions.id, id)).get();
          if (!mood || (mood.isArchived && !initial.moods.includes(id))) {
            throw new Error('A selected mood is no longer available.');
          }
        }
        tx
          .insert(dayEntries)
          .values({ date, note: trimmedNote, createdAt: now, updatedAt: now })
          .onConflictDoUpdate({
            target: dayEntries.date,
            set: { note: trimmedNote, updatedAt: now },
          })
          .run();

        // Selection ORDER is the user's mood priority and drives the grid cell
        // color, so the rows are rewritten wholesale rather than merged.
        tx.delete(dayEntryMoods).where(eq(dayEntryMoods.dayEntryDate, date)).run();
        if (selectedMoods.length > 0) {
          tx
            .insert(dayEntryMoods)
            .values(
              selectedMoods.map((moodId, index) => ({ dayEntryDate: date, moodId, loggedOrder: index })),
            )
            .run();
        }
      });
      isSaving.current = true;
      const continuation = afterEntrySave(onboarding);
      if (continuation) router.replace(continuation as Parameters<typeof router.replace>[0]);
      else if (router.canGoBack()) router.back();
      else router.replace('/');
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
            if (!isEditableDateKey(date, todayStr())) throw new Error('This date is no longer editable.');
            db.transaction((tx) => {
              tx.delete(dayEntryMoods).where(eq(dayEntryMoods.dayEntryDate, date)).run();
              tx.delete(dayEntries).where(eq(dayEntries.date, date)).run();
            });
            isSaving.current = true;
            router.back();
          } catch (e) {
            console.error(e);
            toast.error('Could not clear the day');
          }
        },
      },
    ]);
  };

  // Memoised because `recentMoods` depends on it: a fresh `[]` on every
  // render would invalidate that memo every time.
  const activeMoods = useMemo(() => (moods ?? []).filter((mood) => !mood.isArchived || selectedMoods.includes(mood.id)), [moods, selectedMoods]);

  /** The pinned shortcut row, in most-used order. */
  const recentMoods = useMemo(() => {
    if (!usage?.length) return [];
    const byId = new Map(activeMoods.map((mood) => [mood.id, mood]));
    return usage
      .map((row) => byId.get(row.moodId))
      .filter((mood): mood is (typeof activeMoods)[number] => !!mood);
  }, [usage, activeMoods]);

  if (loadFailed) return <Screen><View className="flex-1 items-center justify-center px-8"><AppText variant="callout">Could not load this day</AppText><Button title="Go back" onPress={close} /></View></Screen>;
  if (!moods || !loaded) return <LoadingState />;

  const emotionFor = (mood: (typeof activeMoods)[number]): EmotionName | undefined =>
    // `emotion` is authoritative; labelToEmotion covers custom labels the seed
    // backfill could not resolve.
    (mood.emotion as EmotionName | null) ?? labelToEmotion(mood.label);

  const renderPill = (mood: (typeof activeMoods)[number]) => {
    const index = selectedMoods.indexOf(mood.id);
    return (
      <MoodPill
        label={mood.isArchived ? `${mood.label} (archived)` : mood.label}
        emotion={emotionFor(mood)}
        emoji={mood.icon}
        colorHex={mood.colorHex}
        selected={index !== -1}
        order={index === -1 ? undefined : index + 1}
        onPress={() => toggleMood(mood.id)}
        onLongPress={index > 0 ? () => promote(mood.id) : undefined}
      />
    );
  };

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
          onPress={close}
          haptic
          activeScale={0.9}
          accessibilityRole="button"
          accessibilityLabel="Close"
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
            Q1: with all 27 emotions seeded, the full list is a long scroll on
            the screen the app is used from every day. The habitual few are
            pinned here so a typical day needs no scrolling at all.
          */}
          {recentMoods.length > 0 ? (
            <>
              <SectionLabel className="mt-2">Your usual</SectionLabel>
              <View className="flex-row flex-wrap" style={{ marginHorizontal: -4 }}>
                {recentMoods.map((mood) => (
                  <View key={`recent-${mood.id}`} style={{ width: '50%' }} className="px-1 mb-2">
                    {renderPill(mood)}
                  </View>
                ))}
              </View>
              <SectionLabel className="mt-6">All moods</SectionLabel>
            </>
          ) : null}

          {/*
            A fixed two-column grid, not a ragged wrap: pill widths vary with
            label length, so free wrapping leaves uneven gaps and rows that do
            not line up. Each pill fills its column instead.
          */}
          <View
            className="flex-row flex-wrap"
            style={{ marginTop: recentMoods.length > 0 ? 0 : 10, marginHorizontal: -4 }}
          >
            {activeMoods.map((mood) => (
              <View key={mood.id} style={{ width: '50%' }} className="px-1 mb-2">
                {renderPill(mood)}
              </View>
            ))}
          </View>

          {selectedMoods.length > 1 ? (
            <AppText variant="caption" color="text-textFaint" className="mt-1">
              #1 paints your day in the grid. Hold another mood to promote it.
            </AppText>
          ) : null}

          <SectionLabel className="mt-6">Note</SectionLabel>
          <TextInput
            value={note}
            onChangeText={setNote}
            maxLength={MAX_NOTE_LENGTH}
            multiline
            placeholder="A short note about today…"
            placeholderTextColor={colors.textFaint}
            accessibilityLabel="Note about this day"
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
          <Button title="Cancel" variant="secondary" fullWidth onPress={close} />
        </View>
        <View className="flex-1">
          <Button title="Save" leftIcon="check" fullWidth onPress={handleSave} />
        </View>
      </View>
    </Screen>
  );
}
