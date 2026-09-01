import { View, useWindowDimensions } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useColorScheme } from 'nativewind';
import { useMemo, useState } from 'react';
import { db } from '../../db/db';
import { dayEntries, dayEntryMoods, moodDefinitions } from '../../db/schema';
import { sql, eq } from 'drizzle-orm';
import { computeStreaks, todayStr } from '../../lib/streaks';
import { MONTH_NAMES, cellSizeFor, daysInMonth, dateKey } from '../../lib/grid';
import { Screen } from '../../components/Screen';
import { ScreenHeader } from '../../components/ScreenHeader';
import { AppText } from '../../components/AppText';
import { Card } from '../../components/Card';
import { StatTile } from '../../components/StatTile';
import { SectionLabel } from '../../components/SectionLabel';
import { SummaryRow } from '../../components/SummaryRow';
import { PeriodSelector } from '../../components/PeriodSelector';
import { EmptyState } from '../../components/EmptyState';
import { MoodFace, labelToEmotion } from '../../components/MoodFace';
import type { EmotionName } from '../../components/MoodFace';
import { useThemeColors } from '../../lib/theme';

/** Shift a year/month pair by `delta` months. */
function shiftMonth(year: number, month: number, delta: number): [number, number] {
  const zero = year * 12 + (month - 1) + delta;
  return [Math.floor(zero / 12), (zero % 12) + 1];
}

export default function StatsScreen() {
  const colors = useThemeColors();
  const { colorScheme } = useColorScheme();
  const { width: windowWidth } = useWindowDimensions();

  const today = todayStr();
  const now = new Date();
  const [[year, month], setPeriod] = useState<[number, number]>([now.getFullYear(), now.getMonth() + 1]);
  const isCurrentMonth = year === now.getFullYear() && month === now.getMonth() + 1;
  const monthPrefix = `${year}-${String(month).padStart(2, '0')}`;

  const { data: freqData } = useLiveQuery(
    db
      .select({
        moodId: moodDefinitions.id,
        label: moodDefinitions.label,
        emotion: moodDefinitions.emotion,
        colorHex: moodDefinitions.colorHex,
        count: sql<number>`count(${dayEntryMoods.moodId})`,
      })
      .from(moodDefinitions)
      .leftJoin(dayEntryMoods, eq(moodDefinitions.id, dayEntryMoods.moodId))
      .where(eq(moodDefinitions.isArchived, false))
      .groupBy(moodDefinitions.id),
  );

  const { data: datesData } = useLiveQuery(
    db.select({ date: dayEntries.date }).from(dayEntries).orderBy(dayEntries.date),
  );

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

  const streaks = useMemo(
    () => computeStreaks(datesData?.map((d) => d.date) ?? [], today),
    [datesData, today],
  );

  /** Primary (first-logged) mood per day, keyed by date. */
  const primaryByDate = useMemo(() => {
    const map: Record<string, { label: string; colorHex: string; emotion: string | null }> = {};
    for (const row of entriesData ?? []) {
      if (!row.date || row.loggedOrder !== 0 || !row.colorHex || !row.label) continue;
      map[row.date] = { label: row.label, colorHex: row.colorHex, emotion: row.emotion };
    }
    return map;
  }, [entriesData]);

  const monthDates = useMemo(
    () => Object.keys(primaryByDate).filter((d) => d.startsWith(monthPrefix)).sort(),
    [primaryByDate, monthPrefix],
  );

  /** Most-logged primary mood in the selected month. */
  const mostCommon = useMemo(() => {
    const tally: Record<string, { count: number; colorHex: string; emotion: string | null }> = {};
    for (const date of monthDates) {
      const mood = primaryByDate[date];
      if (!tally[mood.label]) {
        tally[mood.label] = { count: 0, colorHex: mood.colorHex, emotion: mood.emotion };
      }
      tally[mood.label].count += 1;
    }
    const ranked = Object.entries(tally).sort((a, b) => b[1].count - a[1].count);
    if (ranked.length === 0) return null;
    const [label, info] = ranked[0];
    return { label, ...info };
  }, [monthDates, primaryByDate]);

  const barData = useMemo(() => {
    if (!freqData) return [];
    return freqData
      .filter((f) => f.count > 0)
      .sort((a, b) => b.count - a.count)
      .map((f) => ({
        value: f.count,
        // The mood NAME, not the raw emoji the old chart used — an emoji axis
        // is unreadable as soon as two moods share a similar glyph.
        label: f.label,
        frontColor: f.colorHex,
      }));
  }, [freqData]);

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
  const monthName = MONTH_NAMES[month - 1];
  const emotionOf = (label: string, emotion: string | null): EmotionName =>
    (emotion as EmotionName | null) ?? labelToEmotion(label) ?? 'normal';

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

        {/* Headline metrics */}
        <View className="flex-row" style={{ gap: 12 }}>
          <StatTile label="Streak" value={streaks.current} icon="zap" countUp />
          <StatTile label="Best" value={streaks.longest} icon="award" countUp />
          <StatTile label={`Logs`} value={monthDates.length} icon="calendar" countUp />
        </View>

        {/* Month summary */}
        <SectionLabel className="mt-8">Summary</SectionLabel>
        {mostCommon ? (
          <SummaryRow
            kicker="Most common"
            value={mostCommon.label}
            badge={`${mostCommon.count} ${mostCommon.count === 1 ? 'day' : 'days'}`}
            accentHex={mostCommon.colorHex}
            leading={
              <MoodFace
                emotion={emotionOf(mostCommon.label, mostCommon.emotion)}
                color={mostCommon.colorHex}
                size={34}
              />
            }
          />
        ) : (
          <Card>
            <EmptyState
              icon="calendar"
              title={`Nothing logged in ${monthName}`}
              message="Log a day and its summary appears here."
            />
          </Card>
        )}

        {/* The selected month, day by day */}
        <SectionLabel className="mt-8">{monthName} at a glance</SectionLabel>
        <Card className="px-4 py-4">
          <View className="flex-row flex-wrap">
            {Array.from({ length: daysInMonth(year, month) }, (_, i) => i + 1).map((day) => {
              const date = dateKey(year, month, day);
              const mood = primaryByDate[date];
              return (
                <View
                  key={date}
                  style={{
                    width: miniCellSize,
                    height: miniCellSize,
                    backgroundColor: mood ? mood.colorHex : colors.gridEmpty,
                    marginRight: 2,
                    marginBottom: 2,
                    borderRadius: 3,
                    // Future days in the current month read as "not yet", not "missed".
                    opacity: mood || date <= today ? 1 : 0.35,
                  }}
                />
              );
            })}
          </View>
        </Card>

        {/* Frequency across all time */}
        <SectionLabel className="mt-8">Mood frequency</SectionLabel>
        <Card className="px-4 pt-5 pb-3">
          {barData.length > 0 ? (
            <BarChart
              key={`${colorScheme}-horiz`}
              horizontal
              data={barData}
              barWidth={20}
              spacing={22}
              barBorderRadius={5}
              hideRules
              yAxisThickness={0}
              xAxisThickness={0}
              yAxisTextStyle={{ color: colors.textMuted, fontSize: 12, fontFamily: 'Inter_500Medium' }}
              xAxisLabelTextStyle={{ color: colors.textMuted, fontSize: 11 }}
              noOfSections={3}
              isAnimated
              height={barData.length * 42}
            />
          ) : (
            <EmptyState icon="bar-chart-2" title="No data yet" message="Log some moods to see your stats." />
          )}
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
