import { View, Text, Dimensions } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useColorScheme } from 'nativewind';
import { db } from '../../db/db';
import { dayEntries, dayEntryMoods, moodDefinitions } from '../../db/schema';
import { sql, eq } from 'drizzle-orm';
import { useMemo } from 'react';
import { computeStreaks, todayStr } from '../../lib/streaks';
import { ScreenContainer } from '../../components/ScreenContainer';
import { ScreenHeader } from '../../components/ScreenHeader';
import { Card } from '../../components/Card';
import { StatTile } from '../../components/StatTile';
import { SectionLabel } from '../../components/SectionLabel';
import { EmptyState } from '../../components/EmptyState';
import { useThemeColors } from '../../lib/theme';

export default function StatsScreen() {
  const colors = useThemeColors();
  const { colorScheme } = useColorScheme();

  const { data: freqData } = useLiveQuery(
    db
      .select({
        moodId: moodDefinitions.id,
        label: moodDefinitions.label,
        icon: moodDefinitions.icon,
        colorHex: moodDefinitions.colorHex,
        count: sql<number>`count(${dayEntryMoods.moodId})`,
      })
      .from(moodDefinitions)
      .leftJoin(dayEntryMoods, eq(moodDefinitions.id, dayEntryMoods.moodId))
      .where(eq(moodDefinitions.isArchived, false))
      .groupBy(moodDefinitions.id),
  );

  const barData = useMemo(() => {
    if (!freqData) return [];
    return freqData
      .filter((f) => f.count > 0)
      .map((f) => ({ value: f.count, label: f.icon, frontColor: f.colorHex }));
  }, [freqData]);

  const { data: datesData } = useLiveQuery(
    db.select({ date: dayEntries.date }).from(dayEntries).orderBy(dayEntries.date),
  );

  const streaks = useMemo(
    () => computeStreaks(datesData?.map((d) => d.date) ?? [], todayStr()),
    [datesData],
  );
  const totalDays = datesData?.length ?? 0;

  const { data: entriesData } = useLiveQuery(
    db
      .select({
        date: dayEntries.date,
        moodId: dayEntryMoods.moodId,
        loggedOrder: dayEntryMoods.loggedOrder,
        colorHex: moodDefinitions.colorHex,
      })
      .from(dayEntries)
      .leftJoin(dayEntryMoods, sql`${dayEntries.date} = ${dayEntryMoods.dayEntryDate}`)
      .leftJoin(moodDefinitions, sql`${dayEntryMoods.moodId} = ${moodDefinitions.id}`),
  );

  const monthlyMap = useMemo(() => {
    const map: Record<string, { date: string; colorHex: string }[]> = {};
    if (entriesData) {
      for (const row of entriesData) {
        if (!row.date || row.loggedOrder !== 0 || !row.colorHex) continue;
        const yyyyMm = row.date.substring(0, 7);
        if (!map[yyyyMm]) map[yyyyMm] = [];
        map[yyyyMm].push({ date: row.date, colorHex: row.colorHex });
      }
    }
    for (const key in map) map[key].sort((a, b) => a.date.localeCompare(b.date));
    return map;
  }, [entriesData]);

  const windowWidth = Dimensions.get('window').width;
  const miniCellSize = (windowWidth - 72) / 31;
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  return (
    <ScreenContainer scroll>
      <ScreenHeader title="Insights" />
      <View className="px-screen">
        {/* Streak tiles */}
        <View className="flex-row" style={{ gap: 12 }}>
          <StatTile label="Current streak" value={streaks.current} icon="zap" countUp suffix="d" />
          <StatTile label="Longest streak" value={streaks.longest} icon="award" countUp suffix="d" />
          <StatTile label="Days logged" value={totalDays} icon="calendar" countUp />
        </View>

        {/* Frequency */}
        <SectionLabel>Mood frequency</SectionLabel>
        <Card className="p-4">
          {barData.length > 0 ? (
            <BarChart
              key={colorScheme}
              data={barData}
              barWidth={30}
              spacing={22}
              barBorderRadius={6}
              hideRules
              xAxisThickness={0}
              yAxisThickness={0}
              yAxisTextStyle={{ color: colors.textMuted }}
              xAxisLabelTextStyle={{ color: colors.textMuted }}
              noOfSections={3}
              isAnimated
            />
          ) : (
            <EmptyState icon="bar-chart-2" title="No data yet" message="Log some moods to see your stats." />
          )}
        </Card>

        {/* Month summary */}
        <SectionLabel>Month summary</SectionLabel>
        {Object.keys(monthlyMap).length === 0 ? (
          <Card className="p-2">
            <EmptyState icon="calendar" title="Nothing logged" message="Your monthly overview appears here." />
          </Card>
        ) : (
          <Card className="p-4">
            {Object.keys(monthlyMap)
              .sort()
              .reverse()
              .map((monthKey, idx, arr) => {
                const [year, month] = monthKey.split('-');
                const monthName = monthNames[parseInt(month, 10) - 1];
                const days = monthlyMap[monthKey];
                return (
                  <View key={monthKey} className={idx === arr.length - 1 ? '' : 'mb-4'}>
                    <Text className="text-caption font-semibold text-textMuted mb-1.5">
                      {monthName} {year}
                    </Text>
                    <View className="flex-row items-center flex-wrap">
                      {days.map((d) => (
                        <View
                          key={d.date}
                          style={{ width: miniCellSize, height: miniCellSize, backgroundColor: d.colorHex, marginRight: 2, marginBottom: 2, borderRadius: 2 }}
                        />
                      ))}
                    </View>
                  </View>
                );
              })}
          </Card>
        )}
      </View>
    </ScreenContainer>
  );
}
