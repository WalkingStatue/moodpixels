import { View, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMemo, useState } from 'react';
import { sql } from 'drizzle-orm';
import { db } from '../db/db';
import { dayEntries, dayEntryMoods, moodDefinitions } from '../db/schema';
import { Screen } from '../components/Screen';
import { ScreenHeader } from '../components/ScreenHeader';
import { AppText } from '../components/AppText';
import { Card } from '../components/Card';
import { SearchField } from '../components/SearchField';
import { EmptyState } from '../components/EmptyState';
import { PressableScale } from '../components/PressableScale';
import { MoodFace, labelToEmotion } from '../components/MoodFace';
import type { EmotionName } from '../components/MoodFace';
import { useThemeColors } from '../lib/theme';
import { longDate } from '../lib/grid';
import { highlightPieces, searchNotes, type NoteRow } from '../lib/noteSearch';

export default function NotesScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const [query, setQuery] = useState('');

  const { data: rows } = useLiveQuery(
    db
      .select({
        date: dayEntries.date,
        note: dayEntries.note,
        label: moodDefinitions.label,
        emotion: moodDefinitions.emotion,
        colorHex: moodDefinitions.colorHex,
        loggedOrder: dayEntryMoods.loggedOrder,
      })
      .from(dayEntries)
      .leftJoin(dayEntryMoods, sql`${dayEntries.date} = ${dayEntryMoods.dayEntryDate}`)
      .leftJoin(moodDefinitions, sql`${dayEntryMoods.moodId} = ${moodDefinitions.id}`)
      .orderBy(dayEntries.date),
  );

  /** One entry per day that actually has a note, with its moods attached. */
  const notes = useMemo(() => {
    const byDate = new Map<
      string,
      NoteRow & { faces: { emotion: EmotionName; colorHex: string }[] }
    >();

    for (const row of rows ?? []) {
      const note = row.note?.trim();
      if (!note) continue;

      let entry = byDate.get(row.date);
      if (!entry) {
        entry = { date: row.date, note, moods: [], faces: [] };
        byDate.set(row.date, entry);
      }
      if (row.label && row.colorHex) {
        entry.moods.push(row.label);
        entry.faces.push({
          emotion: (row.emotion as EmotionName | null) ?? labelToEmotion(row.label) ?? 'normal',
          colorHex: row.colorHex,
        });
      }
    }
    return [...byDate.values()];
  }, [rows]);

  const results = useMemo(() => searchNotes(notes, query), [notes, query]);
  const facesByDate = useMemo(
    () => new Map(notes.map((n) => [n.date, n.faces])),
    [notes],
  );

  const trimmed = query.trim();

  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenHeader title="Notes" compact onBack={() => router.back()} />

      <View className="px-screen">
        <SearchField
          value={query}
          onChangeText={setQuery}
          placeholder="Search your notes and moods…"
        />
        <AppText variant="caption" color="text-textFaint" className="mt-2">
          {notes.length === 0
            ? 'Notes you write on a day appear here.'
            : trimmed
              ? `${results.length} of ${notes.length} ${notes.length === 1 ? 'note' : 'notes'}`
              : `${notes.length} ${notes.length === 1 ? 'note' : 'notes'}`}
        </AppText>
      </View>

      <ScrollView
        className="px-screen"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: 12, paddingBottom: 24 }}
      >
        {results.length === 0 ? (
          <Card>
            <EmptyState
              icon={trimmed ? 'search' : 'edit-3'}
              title={trimmed ? 'No matches' : 'No notes yet'}
              message={
                trimmed
                  ? `Nothing matches “${trimmed}”.`
                  : 'Add a note to a day and you can find it again here.'
              }
            />
          </Card>
        ) : (
          results.map((result) => {
            const faces = facesByDate.get(result.date) ?? [];
            return (
              <PressableScale
                key={result.date}
                onPress={() => router.push(`/day/${result.date}`)}
                haptic
                activeScale={0.99}
                accessibilityRole="button"
                accessibilityLabel={`${longDate(result.date)}: ${result.note}`}
                className="mb-2.5"
              >
                <Card className="px-4 py-3.5">
                  <View className="flex-row items-center mb-1.5">
                    {faces.length > 0 ? (
                      <MoodFace emotion={faces[0].emotion} color={faces[0].colorHex} size={28} />
                    ) : null}
                    <View className="flex-1 ml-2">
                      <AppText variant="caption" color="text-textMuted" numberOfLines={1}>
                        {longDate(result.date)}
                        {result.moods.length > 0 ? ` · ${result.moods.join(', ')}` : ''}
                      </AppText>
                    </View>
                  </View>

                  {/*
                    Matched runs are tinted rather than bolded: the note is set
                    in Inter Regular and swapping weight mid-line reflows it.
                  */}
                  <AppText variant="body">
                    {highlightPieces(result.note, result.ranges).map((piece, i) => (
                      <AppText
                        key={i}
                        variant="body"
                        style={piece.match ? { color: colors.accent } : undefined}
                      >
                        {piece.text}
                      </AppText>
                    ))}
                  </AppText>
                </Card>
              </PressableScale>
            );
          })
        )}
      </ScrollView>
    </Screen>
  );
}
