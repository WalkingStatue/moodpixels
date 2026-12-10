import { useRouter } from 'expo-router';
import { View, useWindowDimensions } from 'react-native';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMemo, useState } from 'react';
import { db } from '../../db/db';
import { dayEntries, dayEntryMoods, moodDefinitions } from '../../db/schema';
import { sql } from 'drizzle-orm';
import { computeStreaks, todayStr } from '../../lib/streaks';
import { MONTH_NAMES, cellSizeFor, daysInMonth, dateKey } from '../../lib/grid';
import { Button } from '../../components/Button';
import { completedReviewMonths } from '../../lib/monthlyReview';
import { plusPreviewAvailable } from '../../lib/plusPreview';
import { Screen } from '../../components/Screen';
import { ScreenHeader } from '../../components/ScreenHeader';
import { AppText } from '../../components/AppText';
import { Card } from '../../components/Card';
import { StatTile } from '../../components/StatTile';
import { SectionLabel } from '../../components/SectionLabel';
import { PeriodSelector } from '../../components/PeriodSelector';
import { EmptyState } from '../../components/EmptyState';
import { MoodFace, labelToEmotion } from '../../components/MoodFace';
import type { EmotionName } from '../../components/MoodFace';
import { MoodFrequencyChart } from '../../components/MoodFrequencyChart';
import { ValenceTrendChart } from '../../components/ValenceTrendChart';
import { useWeekStart } from '../../components/useWeekStart';
import { useThemeColors } from '../../lib/theme';
import {
  coOccurrences,
  dayScores,
  loggingConsistency,
  moodFrequencies,
  weekdayAverages,
  type LoggedMood,
} from '../../lib/insights';
import { valenceLabel, valenceTrend } from '../../lib/valence';

/** Shift a year/month pair by `delta` months. */
function shiftMonth(year: number, month: number, delta: number): [number, number] {
  const zero = year * 12 + (month - 1) + delta;
  return [Math.floor(zero / 12), (zero % 12) + 1];
}

const monthPrefix = (year: number, month: number) => `${year}-${String(month).padStart(2, '0')}`;

export default function StatsScreen() {
  const colors = useThemeColors();
  const router = useRouter();
  const { width: windowWidth } = useWindowDimensions();
  const weekStart = useWeekStart();

  const today = todayStr();
  const now = new Date();
  const [[year, month], setPeriod] = useState<[number, number]>([now.getFullYear(), now.getMonth() + 1]);
  const [reviewMonth] = completedReviewMonths(now);
  const isCurrentMonth = year === now.getFullYear() && month === now.getMonth() + 1;
  const prefix = monthPrefix(year, month);
  const [prevYear, prevMonth] = shiftMonth(year, month, -1);
  const prevPrefix = monthPrefix(prevYear, prevMonth);

  const { data: datesData } = useLiveQuery(
    db.select({ date: dayEntries.date }).from(dayEntries).orderBy(dayEntries.date),
  );

  const reviewDays = plusPreviewAvailable
    ? datesData.filter(({ date }) => date.startsWith(reviewMonth)).length
    : 0;

  const { data: entriesData } = useLiveQuery(
    db
      .select({
        date: dayEntries.date,
        loggedOrder: dayEntryMoods.loggedOrder,
        label: moodDefinitions.label,
        emotion: moodDefinitions.emotion,
        colorHex: moodDefinitions.colorHex,
        valence: moodDefinitions.valence,
      })
      .from(dayEntries)
      .leftJoin(dayEntryMoods, sql`${dayEntries.date} = ${dayEntryMoods.dayEntryDate}`)
      .leftJoin(moodDefinitions, sql`${dayEntryMoods.moodId} = ${moodDefinitions.id}`),
  );

  /** Every logged mood, in the shape lib/insights.ts expects. */
  const allMoods = useMemo<LoggedMood[]>(() => {
    const out: LoggedMood[] = [];
    for (const row of entriesData ?? []) {
      if (!row.date || !row.label || !row.colorHex) continue;
      out.push({
        date: row.date,
        label: row.label,
        colorHex: row.colorHex,
        valence: row.valence ?? 0,
        loggedOrder: row.loggedOrder ?? 0,
      });
    }
    return out;
  }, [entriesData]);

  const monthMoods = useMemo(
    () => allMoods.filter((m) => m.date.startsWith(prefix)),
    [allMoods, prefix],
  );

  const streaks = useMemo(
    () => computeStreaks(datesData?.map((d) => d.date) ?? [], today),
    [datesData, today],
  );

  /** Primary (first-logged) mood per day, for the strips and the summary. */
  const primaryByDate = useMemo(() => {
    const map: Record<string, { label: string; colorHex: string; emotion: string | null }> = {};
    for (const row of entriesData ?? []) {
      if (!row.date || row.loggedOrder !== 0 || !row.colorHex || !row.label) continue;
      map[row.date] = { label: row.label, colorHex: row.colorHex, emotion: row.emotion };
    }
    return map;
  }, [entriesData]);

  const monthDates = useMemo(
    () => (datesData ?? []).map((entry) => entry.date).filter((d) => d.startsWith(prefix) && d <= today).sort(),
    [datesData, prefix, today],
  );

  // ── F1: how the month felt, and how that compares ──────────────────────
  const monthScores = useMemo(() => dayScores(monthMoods), [monthMoods]);
  const prevScores = useMemo(
    () => dayScores(allMoods.filter((m) => m.date.startsWith(prevPrefix))),
    [allMoods, prevPrefix],
  );
  const trend = useMemo(() => valenceTrend(monthScores, prevScores), [monthScores, prevScores]);

  const consistency = useMemo(
    () => loggingConsistency((datesData ?? []).map((entry) => entry.date), year, month, today),
    [datesData, year, month, today],
  );

  const weekdays = useMemo(() => weekdayAverages(monthScores, weekStart), [monthScores, weekStart]);
  const pairs = useMemo(() => coOccurrences(monthMoods), [monthMoods]);
  const barData = useMemo(() => moodFrequencies(allMoods), [allMoods]);

  /** Most-logged primary mood in the selected month. */
  const mostCommon = useMemo(() => {
    const tally = new Map<string, { count: number; colorHex: string; emotion: string | null }>();
    for (const date of monthDates) {
      const mood = primaryByDate[date];
      if (!mood) continue;
      const previous = tally.get(mood.label);
      if (previous) previous.count += 1;
      else tally.set(mood.label, { count: 1, colorHex: mood.colorHex, emotion: mood.emotion });
    }
    const ranked = Array.from(tally).sort((a, b) => b[1].count - a[1].count);
    if (ranked.length === 0) return null;
    const [label, info] = ranked[0];
    return { label, ...info, tied: ranked[1]?.[1].count === info.count };
  }, [monthDates, primaryByDate]);

  const monthlyMap = useMemo(() => {
    const map: Record<string, { date: string; colorHex: string }[]> = {};
    for (const date of Object.keys(primaryByDate).sort()) {
      const yyyyMm = date.substring(0, 7);
      if (!map[yyyyMm]) map[yyyyMm] = [];
      map[yyyyMm].push({ date, colorHex: primaryByDate[date].colorHex });
    }
    return map;
  }, [primaryByDate]);

  const miniCellSize = cellSizeFor(windowWidth - 72, 31, 1);
  const monthLength = daysInMonth(year, month);
  const monthName = MONTH_NAMES[month - 1];
  const emotionOf = (label: string, emotion: string | null): EmotionName =>
    (emotion as EmotionName | null) ?? labelToEmotion(label) ?? 'normal';

  /** "up 0.4 from August", or null when there is nothing to compare with. */
  const deltaLine = useMemo(() => {
    if (trend.delta === null) return null;
    const magnitude = Math.abs(trend.delta);
    if (magnitude < 0.05) return `About the same as ${MONTH_NAMES[prevMonth - 1]}`;
    const direction = trend.delta > 0 ? 'up' : 'down';
    return `${direction} ${magnitude.toFixed(1)} from ${MONTH_NAMES[prevMonth - 1]}`;
  }, [trend.delta, prevMonth]);

  const weekdayMax = Math.max(...weekdays.map((w) => Math.abs(w.average ?? 0)), 1);

  return (
    <Screen scroll>
      <ScreenHeader title="Insights" subtitle="How your months have felt" />

      <View className="px-screen">
        <PeriodSelector
          title={monthName}
          badge={`${year}`}
          onPrev={() => setPeriod(shiftMonth(year, month, -1))}
          onNext={() => setPeriod(shiftMonth(year, month, 1))}
          nextDisabled={isCurrentMonth}
          className="mb-4"
        />

        <Card className="p-4 mb-4">
          {mostCommon ? (
            <View className="flex-row items-center gap-3 mb-4">
              <MoodFace emotion={emotionOf(mostCommon.label, mostCommon.emotion)} color={mostCommon.colorHex} size={52} />
              <View className="flex-1">
                <AppText variant="title2">{mostCommon.label}</AppText>
                <AppText variant="footnote" color="text-textMuted">
                  {mostCommon.tied ? 'Tied for most frequent' : 'Most frequent main mood'} · {mostCommon.count} {mostCommon.count === 1 ? 'day' : 'days'}
                </AppText>
              </View>
            </View>
          ) : (
            <AppText variant="footnote" color="text-textMuted" className="mb-3">
              {monthDates.length ? 'You saved notes this month. Days with a mood appear in colour.' : 'Your first mood this month will colour its day below.'}
            </AppText>
          )}
          <View accessible accessibilityLabel={`Daily mood colours for ${monthName}, ${monthScores.length} days with moods`}>
            <View className="flex-row gap-px">
              {Array.from({ length: monthLength }, (_, index) => {
                const date = dateKey(year, month, index + 1);
                const mood = primaryByDate[date];
                return (
                  <View key={date} className="h-6 flex-1" style={{
                    backgroundColor: mood?.colorHex ?? colors.gridEmpty,
                    opacity: date > today ? 0.35 : 1,
                  }} />
                );
              })}
            </View>
            <View className="flex-row justify-between mt-1">
              <AppText variant="caption" color="text-textMuted">1 {monthName}</AppText>
              <AppText variant="caption" color="text-textMuted">{monthLength} {monthName}</AppText>
            </View>
          </View>
        </Card>

        {/* Headline metrics */}
        <View className="flex-row border-y border-borderStrong py-3">
          <StatTile label="Streak" value={streaks.current} icon="zap" />
          <StatTile label="Best" value={streaks.longest} icon="award" />
          <StatTile label="Logs" value={monthDates.length} icon="calendar" />
        </View>

        {/* ── F1: how the month felt ─────────────────────────────────────── */}
        <SectionLabel className="mt-8">How {monthName} felt</SectionLabel>
        {trend.average === null ? (
          <Card>
            <EmptyState
              icon="trending-up"
              title={`No mood trend for ${monthName} yet`}
              message="Log a few days and the trend appears here."
            />
          </Card>
        ) : (
          <Card className="px-4 py-4">
            <View className="flex-row items-end justify-between mb-1">
              <View>
                <AppText variant="title1">{valenceLabel(trend.average)}</AppText>
                <AppText variant="caption" color="text-textMuted" className="mt-0.5">
                  average {trend.average.toFixed(1)}
                  {deltaLine ? ` · ${deltaLine}` : ''}
                </AppText>
              </View>
              <AppText variant="caption" color="text-textFaint">
                {consistency.logged}/{consistency.elapsed} days
                {' · '}
                {Math.round(consistency.ratio * 100)}%
              </AppText>
            </View>
            <ValenceTrendChart days={monthScores} />
          </Card>
        )}

        {plusPreviewAvailable && (
          <Card className="mt-5 px-4 py-4 gap-2">
            <AppText variant="callout">Monthly review</AppText>
            <AppText color="text-textMuted">
              {reviewDays > 0
                ? `You logged ${reviewDays} ${reviewDays === 1 ? 'day' : 'days'} in ${MONTH_NAMES[Number(reviewMonth.slice(5)) - 1]}.`
                : 'See how two months of moods and notes look side by side.'}
            </AppText>
            <Button title="Preview monthly review" variant="secondary" adaptiveHeight onPress={() => router.push('/monthly-review')} />
          </Card>
        )}
        {/* ── F2: by weekday ─────────────────────────────────────────────── */}
        {monthScores.length > 0 ? (
          <>
            <SectionLabel className="mt-8">By weekday</SectionLabel>
            <Card className="px-4 py-4">
              <View className="flex-row items-end justify-between" style={{ height: 90 }}>
                {weekdays.map((stat) => {
                  const value = stat.average;
                  // A weekday never logged is drawn as an empty track, not a
                  // zero-height bar — "no data" is not "neutral".
                  const magnitude = value === null ? 0 : Math.abs(value) / weekdayMax;
                  const positive = (value ?? 0) >= 0;
                  return (
                    <View key={stat.weekday} className="items-center flex-1">
                      <View className="flex-1 justify-end" style={{ width: 14 }}>
                        <View
                          style={{
                            height: Math.max(value === null ? 2 : 4, magnitude * 60),
                            backgroundColor:
                              value === null
                                ? colors.gridEmpty
                                : positive
                                  ? colors.accent
                                  : colors.danger,
                            borderRadius: 4,
                          }}
                        />
                      </View>
                      <AppText variant="caption" color="text-textFaint" className="mt-1.5">
                        {stat.name[0]}
                      </AppText>
                    </View>
                  );
                })}
              </View>
              <AppText variant="caption" color="text-textFaint" className="mt-2">
                Average feeling per weekday. Faded bars are days you have not logged this month.
              </AppText>
            </Card>
          </>
        ) : null}

        {/* ── F2: what shows up together ─────────────────────────────────── */}
        {pairs.length > 0 ? (
          <>
            <SectionLabel className="mt-8">Often together</SectionLabel>
            <Card className="px-4 py-4">
              {pairs.map((pair, idx) => (
                <View
                  key={`${pair.a}-${pair.b}`}
                  className={`flex-row items-center justify-between ${idx === pairs.length - 1 ? '' : 'mb-2.5'}`}
                >
                  <AppText variant="body" numberOfLines={1} className="flex-1">
                    {pair.a} <AppText color="text-textFaint">+</AppText> {pair.b}
                  </AppText>
                  <AppText variant="caption" color="text-textMuted" className="ml-2">
                    {pair.count} days
                  </AppText>
                </View>
              ))}
            </Card>
          </>
        ) : null}

        {/* Frequency across all time */}
        <SectionLabel className="mt-8">Mood frequency</SectionLabel>
        <Card className="px-4 py-4">
          {barData.length > 0 ? (
            <MoodFrequencyChart
              data={barData.map((f) => ({ label: f.label, colorHex: f.colorHex, value: f.count }))}
            />
          ) : (
            <EmptyState icon="bar-chart-2" title="No data yet" message="Log some moods to see your stats." />
          )}
          <AppText variant="caption" color="text-textFaint" className="mt-3">
            All time, not just {monthName}.
          </AppText>
        </Card>

        {/* Every month logged */}
        <SectionLabel className="mt-8">All months</SectionLabel>
        {Object.keys(monthlyMap).length === 0 ? (
          <Card>
            <EmptyState icon="grid" title="Nothing logged" message="Your monthly overview appears here." />
          </Card>
        ) : (
          <Card className="px-4 py-4">
            {Object.keys(monthlyMap)
              .sort()
              .reverse()
              .map((monthKey, idx, arr) => {
                const [y, m] = monthKey.split('-');
                const days = monthlyMap[monthKey];
                return (
                  <View key={monthKey} className={idx === arr.length - 1 ? '' : 'mb-4'}>
                    <AppText variant="caption" color="text-textMuted" className="mb-2">
                      {MONTH_NAMES[parseInt(m, 10) - 1]} {y}
                    </AppText>
                    <View className="flex-row items-center flex-wrap">
                      {days.map((d) => (
                        <View
                          key={d.date}
                          style={{
                            width: miniCellSize,
                            height: miniCellSize,
                            backgroundColor: d.colorHex,
                            marginRight: 2,
                            marginBottom: 2,
                            borderRadius: 3,
                          }}
                        />
                      ))}
                    </View>
                  </View>
                );
              })}
          </Card>
        )}
      </View>
    </Screen>
  );
}
