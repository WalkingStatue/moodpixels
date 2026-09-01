import { View, ScrollView, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';
import { useRef, useMemo, useState } from 'react';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { db } from '../../db/db';
import { dayEntries, dayEntryMoods, moodDefinitions } from '../../db/schema';
import { sql, eq } from 'drizzle-orm';
import { Screen } from '../../components/Screen';
import { ScreenHeader } from '../../components/ScreenHeader';
import { SectionLabel } from '../../components/SectionLabel';
import { AppText } from '../../components/AppText';
import { Card } from '../../components/Card';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { GridCell, DayMood } from '../../components/GridCell';
import { PeriodSelector } from '../../components/PeriodSelector';
import { Segmented } from '../../components/Segmented';
import { PressableScale } from '../../components/PressableScale';
import { EmptyState } from '../../components/EmptyState';
import { SkeletonList } from '../../components/Skeleton';
import { useToast } from '../../components/Toast';
import { useThemeColors } from '../../lib/theme';
import { todayStr } from '../../lib/streaks';
import {
  MONTHS,
  MONTH_NAMES,
  DAYS_IN_LONGEST_MONTH,
  WEEKDAY_INITIALS,
  addDays,
  dateKey,
  daysInMonth,
  isRealDate,
  longDate,
  monthStartOffset,
  parseDate,
  shortDate,
  startOfWeek,
  weekDates,
  yearGridCellSize,
} from '../../lib/grid';
import { MoodFace, labelToEmotion } from '../../components/MoodFace';
import type { EmotionName } from '../../components/MoodFace';

type Scope = 'today' | 'week' | 'month' | 'year';

const SCOPES = [
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
] as const;

/** A day's moods, in the order the user picked them. */
type DayDetail = DayMood & { label: string; emotion: string | null };

export default function HomeScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const toast = useToast();
  const shareRef = useRef(null);
  const { width: windowWidth } = useWindowDimensions();

  const today = todayStr();
  const now = parseDate(today);

  const [scope, setScope] = useState<Scope>('today');
  const [weekStart, setWeekStart] = useState(() => startOfWeek(today));
  const [[year, month], setMonthPeriod] = useState<[number, number]>([
    now.getFullYear(),
    now.getMonth() + 1,
  ]);
  const [yearShown, setYearShown] = useState(now.getFullYear());

  const { data: entriesData } = useLiveQuery(
    db
      .select({
        date: dayEntries.date,
        loggedOrder: dayEntryMoods.loggedOrder,
        label: moodDefinitions.label,
        emotion: moodDefinitions.emotion,
        colorHex: moodDefinitions.colorHex,
      })
      .from(dayEntries)
      .leftJoin(dayEntryMoods, sql`${dayEntries.date} = ${dayEntryMoods.dayEntryDate}`)
      .leftJoin(moodDefinitions, sql`${dayEntryMoods.moodId} = ${moodDefinitions.id}`),
  );

  const { data: notesData } = useLiveQuery(
    db
      .select({ date: dayEntries.date, note: dayEntries.note })
      .from(dayEntries)
      .orderBy(dayEntries.date),
  );

  const { data: activeMoods } = useLiveQuery(
    db
      .select()
      .from(moodDefinitions)
      .where(eq(moodDefinitions.isArchived, false))
      .orderBy(moodDefinitions.sortOrder),
  );

  const dayMoods = useMemo(() => {
    const map: Record<string, DayDetail[]> = {};
    for (const row of entriesData ?? []) {
      if (!row.date || !row.colorHex || !row.label) continue;
      if (!map[row.date]) map[row.date] = [];
      map[row.date].push({
        colorHex: row.colorHex,
        loggedOrder: row.loggedOrder ?? 0,
        label: row.label,
        emotion: row.emotion,
      });
    }
    for (const date in map) map[date].sort((a, b) => a.loggedOrder - b.loggedOrder);
    return map;
  }, [entriesData]);

  const noteByDate = useMemo(() => {
    const map: Record<string, string> = {};
    for (const row of notesData ?? []) {
      if (row.note && row.note.trim()) map[row.date] = row.note.trim();
    }
    return map;
  }, [notesData]);

  const loading = !entriesData || !activeMoods;

  const emotionOf = (label: string, emotion: string | null): EmotionName =>
    (emotion as EmotionName | null) ?? labelToEmotion(label) ?? 'normal';

  const openDay = (date: string) => router.push(`/day/${date}`);

  const share = async () => {
    try {
      const uri = await captureRef(shareRef, { format: 'png', quality: 1 });
      await Sharing.shareAsync(uri);
    } catch {
      toast.error('Could not share image');
    }
  };

  // ── Which dates the notes list and the header count cover ────────────────
  const scopeDates = useMemo(() => {
    if (scope === 'today') return [today];
    if (scope === 'week') return weekDates(weekStart);
    if (scope === 'month') {
      return Array.from({ length: daysInMonth(year, month) }, (_, i) => dateKey(year, month, i + 1));
    }
    return Object.keys(dayMoods).filter((d) => d.startsWith(`${yearShown}-`));
  }, [scope, today, weekStart, year, month, yearShown, dayMoods]);

  const loggedCount = scopeDates.filter((d) => dayMoods[d]?.length).length;

  const scopeNotes = useMemo(
    () =>
      scopeDates
        .filter((d) => noteByDate[d])
        .sort((a, b) => b.localeCompare(a))
        .slice(0, 10),
    [scopeDates, noteByDate],
  );

  // ── Cell geometry per scope ──────────────────────────────────────────────
  const yearCell = yearGridCellSize(windowWidth);
  // 7 columns inside the screen padding, with a 4px gutter each side.
  const calendarCell = Math.floor((windowWidth - 40 - 24 - 7 * 8) / 7);

  const cellProps = {
    emptyColor: colors.gridEmpty,
    todayColor: colors.accent,
    borderColor: colors.border,
  };

  // ── Today ───────────────────────────────────────────────────────────────
  const renderToday = () => {
    const moods = dayMoods[today] ?? [];
    const note = noteByDate[today];

    return (
      <View className="px-screen">
        <Card className="px-5 py-5">
          <View className="flex-row items-center justify-between">
            <AppText variant="label" color="text-textMuted">
              {longDate(today)}
            </AppText>
            {moods.length > 0 ? <Badge label={moods.length === 1 ? '1 mood' : `${moods.length} moods`} /> : null}
          </View>

          {moods.length === 0 ? (
            <EmptyState
              icon="smile"
              title="Nothing logged yet"
              message="How was your day so far?"
              action={{ title: 'Log today', onPress: () => openDay(today) }}
            />
          ) : (
            <>
              <View className="flex-row flex-wrap mt-4">
                {moods.map((mood) => (
                  <View key={mood.label + mood.loggedOrder} className="items-center mr-5 mb-2">
                    <MoodFace emotion={emotionOf(mood.label, mood.emotion)} color={mood.colorHex} size={56} />
                    <AppText variant="caption" className="mt-1.5">
                      {mood.label}
                    </AppText>
                  </View>
                ))}
              </View>

              {note ? (
                <View className="mt-2 px-4 py-3 rounded-xl bg-surfaceAlt">
                  <AppText variant="body" color="text-textMuted">
                    “{note}”
                  </AppText>
                </View>
              ) : null}

              <View className="mt-4">
                <Button title="Edit today" leftIcon="edit-2" variant="secondary" fullWidth onPress={() => openDay(today)} />
              </View>
            </>
          )}
        </Card>
      </View>
    );
  };

  // ── Week ────────────────────────────────────────────────────────────────
  const renderWeek = () => {
    const dates = weekDates(weekStart);
    const rangeLabel = `${shortDate(dates[0])} – ${shortDate(dates[6])}`;
    const atCurrentWeek = weekStart >= startOfWeek(today);

    return (
      <View className="px-screen">
        <PeriodSelector
          title="This week"
          badge={rangeLabel}
          onPrev={() => setWeekStart((w) => addDays(w, -7))}
          onNext={() => setWeekStart((w) => addDays(w, 7))}
          nextDisabled={atCurrentWeek}
          className="mb-4"
        />

        <Card className="px-3 py-4">
          <View className="flex-row justify-between">
            {dates.map((date, i) => (
              // A plain View, not a Pressable: GridCell is already touchable and
              // nesting two of them makes Android fire both.
              <View key={date} className="items-center">
                <AppText variant="caption" color="text-textFaint">
                  {WEEKDAY_INITIALS[i]}
                </AppText>
                <AppText
                  variant="caption"
                  weight={date === today ? 'bold' : 'medium'}
                  color={date === today ? 'text-accent' : 'text-textMuted'}
                  className="mb-1.5"
                >
                  {parseDate(date).getDate()}
                </AppText>
                <GridCell
                  size={calendarCell}
                  radius={12}
                  moods={dayMoods[date] ?? []}
                  isFuture={date > today}
                  isToday={date === today}
                  onPress={() => openDay(date)}
                  {...cellProps}
                />
              </View>
            ))}
          </View>
        </Card>
      </View>
    );
  };

  // ── Month ───────────────────────────────────────────────────────────────
  const renderMonth = () => {
    const offset = monthStartOffset(year, month);
    const total = daysInMonth(year, month);
    const isCurrentMonth = year === now.getFullYear() && month === now.getMonth() + 1;

    return (
      <View className="px-screen">
        <PeriodSelector
          title={MONTH_NAMES[month - 1]}
          badge={`${year}`}
          onPrev={() => setMonthPeriod(shiftMonth(year, month, -1))}
          onNext={() => setMonthPeriod(shiftMonth(year, month, 1))}
          nextDisabled={isCurrentMonth}
          className="mb-4"
        />

        <Card className="px-3 py-4">
          <View className="flex-row justify-between mb-2">
            {WEEKDAY_INITIALS.map((initial, i) => (
              <View key={i} style={{ width: calendarCell + 2 }} className="items-center">
                <AppText variant="caption" color="text-textFaint">
                  {initial}
                </AppText>
              </View>
            ))}
          </View>

          <View className="flex-row flex-wrap">
            {/* Blank leading cells so the 1st lands on its weekday. */}
            {Array.from({ length: offset }, (_, i) => (
              <View key={`pad-${i}`} style={{ width: calendarCell + 2, height: calendarCell + 6 }} />
            ))}
            {Array.from({ length: total }, (_, i) => i + 1).map((day) => {
              const date = dateKey(year, month, day);
              return (
                <View key={date} style={{ width: calendarCell + 2 }} className="items-center mb-1.5">
                  <GridCell
                    size={calendarCell}
                    radius={10}
                    moods={dayMoods[date] ?? []}
                    isFuture={date > today}
                    isToday={date === today}
                    onPress={() => openDay(date)}
                    {...cellProps}
                  />
                </View>
              );
            })}
          </View>
        </Card>
      </View>
    );
  };

  // ── Year ────────────────────────────────────────────────────────────────
  const renderYear = () => (
    <>
      <View className="px-screen">
        <PeriodSelector
          title={`${yearShown}`}
          badge={`${loggedCount} logged`}
          onPrev={() => setYearShown((y) => y - 1)}
          onNext={() => setYearShown((y) => y + 1)}
          nextDisabled={yearShown >= now.getFullYear()}
          className="mb-4"
        />
      </View>

      <View className="bg-background px-screen pb-2">
        {/* Month header row — the leading spacer matches the day-number gutter. */}
        <View className="flex-row mb-1.5">
          <View style={{ width: yearCell * 1.6 }} />
          {MONTHS.map((m) => (
            <AppText
              key={`h-${m}`}
              variant="caption"
              color="text-textFaint"
              className="text-center"
              style={{ width: yearCell + 2 }}
            >
              {m}
            </AppText>
          ))}
        </View>

        {Array.from({ length: DAYS_IN_LONGEST_MONTH }, (_, i) => i + 1).map((day) => (
          <View key={`r-${day}`} className="flex-row mb-1 items-center">
            <AppText
              variant="caption"
              color="text-textFaint"
              className="text-right pr-2"
              style={{ width: yearCell * 1.6 }}
            >
              {day}
            </AppText>

            {MONTHS.map((m) => {
              if (!isRealDate(yearShown, m, day)) {
                return <View key={`${m}-${day}`} style={{ width: yearCell, height: yearCell, marginHorizontal: 1 }} />;
              }
              const date = dateKey(yearShown, m, day);
              return (
                <GridCell
                  key={date}
                  size={yearCell}
                  moods={dayMoods[date] ?? []}
                  isFuture={date > today}
                  isToday={date === today}
                  onPress={() => openDay(date)}
                  {...cellProps}
                />
              );
            })}
          </View>
        ))}
      </View>
    </>
  );

  return (
    <Screen>
      <ScreenHeader
        title="Your moods"
        subtitle="One pixel a day"
        action={{ icon: 'share', onPress: share }}
      />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 28 }}>
        <View className="px-screen mt-1 mb-6">
          <Segmented options={SCOPES} value={scope} onChange={setScope} />
        </View>

        {/* Only the period view is captured when sharing. */}
        <View ref={shareRef} collapsable={false} className="bg-background">
          {scope === 'today'
            ? renderToday()
            : scope === 'week'
              ? renderWeek()
              : scope === 'month'
                ? renderMonth()
                : renderYear()}
        </View>

        {/* Notes for the visible period — previously only readable by opening a day. */}
        <View className="px-screen">
          <SectionLabel className="mt-8">Notes</SectionLabel>
          {scopeNotes.length === 0 ? (
            <Card className="px-4 py-5">
              <AppText variant="footnote" color="text-textMuted" className="text-center">
                No notes {scope === 'today' ? 'today' : 'in this period'} yet.
              </AppText>
            </Card>
          ) : (
            scopeNotes.map((date) => {
              const moods = dayMoods[date] ?? [];
              return (
                <PressableScale key={date} onPress={() => openDay(date)} haptic activeScale={0.99} className="mb-2.5">
                  <Card className="px-4 py-3.5 flex-row items-center">
                    {moods.length > 0 ? (
                      <MoodFace
                        emotion={emotionOf(moods[0].label, moods[0].emotion)}
                        color={moods[0].colorHex}
                        size={34}
                      />
                    ) : null}
                    <View className="flex-1 ml-3">
                      <AppText variant="caption" color="text-textMuted">
                        {shortDate(date)}
                        {moods.length > 0 ? ` · ${moods.map((m) => m.label).join(', ')}` : ''}
                      </AppText>
                      <AppText variant="body" className="mt-0.5" numberOfLines={2}>
                        {noteByDate[date]}
                      </AppText>
                    </View>
                  </Card>
                </PressableScale>
              );
            })
          )}

          {/* Legend */}
          <SectionLabel className="mt-8">Legend</SectionLabel>
          <Card className="px-4 py-4">
            {loading ? (
              <SkeletonList rows={3} />
            ) : (
              <View className="flex-row flex-wrap">
                {activeMoods.map((mood) => (
                  <View key={mood.id} className="flex-row items-center w-1/2 mb-3 pr-2">
                    <MoodFace
                      emotion={emotionOf(mood.label, mood.emotion)}
                      size={26}
                      color={mood.colorHex}
                    />
                    <AppText variant="footnote" className="ml-2.5 flex-1" numberOfLines={1}>
                      {mood.label}
                    </AppText>
                  </View>
                ))}
              </View>
            )}
          </Card>
        </View>
      </ScrollView>
    </Screen>
  );
}

/** Shift a year/month pair by `delta` months. */
function shiftMonth(year: number, month: number, delta: number): [number, number] {
  const zero = year * 12 + (month - 1) + delta;
  return [Math.floor(zero / 12), (zero % 12) + 1];
}
