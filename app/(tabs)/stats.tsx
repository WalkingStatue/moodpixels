import { View, Text, ScrollView, Dimensions } from 'react-native';
import { BarChart } from "react-native-gifted-charts";
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { db } from '../../db/db';
import { dayEntries, dayEntryMoods, moodDefinitions } from '../../db/schema';
import { sql, eq } from 'drizzle-orm';
import { useMemo } from 'react';

export default function StatsScreen() {

  // Aggregate mood frequencies
  const { data: freqData } = useLiveQuery(
    db.select({
      moodId: moodDefinitions.id,
      label: moodDefinitions.label,
      icon: moodDefinitions.icon,
      colorHex: moodDefinitions.colorHex,
      count: sql<number>`count(${dayEntryMoods.moodId})`
    })
    .from(moodDefinitions)
    .leftJoin(dayEntryMoods, eq(moodDefinitions.id, dayEntryMoods.moodId))
    .where(eq(moodDefinitions.isArchived, false))
    .groupBy(moodDefinitions.id)
  );

  const barData = useMemo(() => {
    if (!freqData) return [];
    return freqData
      .filter(f => f.count > 0)
      .map(f => ({
        value: f.count,
        label: f.icon,
        frontColor: f.colorHex
      }));
  }, [freqData]);

  // Streak calculation
  const { data: datesData } = useLiveQuery(
    db.select({ date: dayEntries.date }).from(dayEntries).orderBy(dayEntries.date)
  );

  const streaks = useMemo(() => {
    if (!datesData || datesData.length === 0) return { current: 0, longest: 0 };

    let current = 1;
    let longest = 1;
    let maxSoFar = 1;

    for (let i = 1; i < datesData.length; i++) {
      const prev = new Date(datesData[i-1].date);
      const curr = new Date(datesData[i].date);
      const diffTime = Math.abs(curr.getTime() - prev.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      if (diffDays === 1) {
        current++;
        maxSoFar = Math.max(maxSoFar, current);
      } else {
        current = 1;
      }
    }

      const d = new Date();
  const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const lastLogDate = datesData[datesData.length - 1].date;
    const diffToToday = Math.ceil(Math.abs(new Date(today).getTime() - new Date(lastLogDate).getTime()) / (1000 * 60 * 60 * 24));

    if (diffToToday > 1) {
        current = 0;
    }

    return { current, longest: maxSoFar };
  }, [datesData]);

  // Aggregate by month for Month Summary Row
  const { data: entriesData } = useLiveQuery(
    db.select({
      date: dayEntries.date,
      moodId: dayEntryMoods.moodId,
      loggedOrder: dayEntryMoods.loggedOrder,
      colorHex: moodDefinitions.colorHex
    })
    .from(dayEntries)
    .leftJoin(dayEntryMoods, sql`${dayEntries.date} = ${dayEntryMoods.dayEntryDate}`)
    .leftJoin(moodDefinitions, sql`${dayEntryMoods.moodId} = ${moodDefinitions.id}`)
  );

  const monthlyMap = useMemo(() => {
    const map: Record<string, { date: string, colorHex: string }[]> = {};
    if (entriesData) {
      for (const row of entriesData) {
         if (!row.date || row.loggedOrder !== 0 || !row.colorHex) continue; // Only take primary mood for mini summary
         const yyyyMm = row.date.substring(0, 7); // YYYY-MM
         if (!map[yyyyMm]) map[yyyyMm] = [];
         map[yyyyMm].push({ date: row.date, colorHex: row.colorHex });
      }
    }
    // Sort within month
    for (const key in map) {
        map[key].sort((a,b) => a.date.localeCompare(b.date));
    }
    return map;
  }, [entriesData]);

  const windowWidth = Dimensions.get('window').width;
  const miniCellSize = (windowWidth - 64) / 31; // fit 31 days nicely

  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  return (
    <ScrollView className="flex-1 bg-cream dark:bg-navy p-4 mt-8">
      <Text className="text-2xl font-bold text-black dark:text-white mb-6">Mood Insights</Text>

      <View className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm mb-6">
        <Text className="text-lg font-bold text-black dark:text-white mb-4">Mood Frequency</Text>
        {barData.length > 0 ? (
          <BarChart
            data={barData}
            barWidth={32}
            spacing={24}
            hideRules
            xAxisThickness={0}
            yAxisThickness={0}
            yAxisTextStyle={{ color: 'gray' }}
            noOfSections={3}
            isAnimated
          />
        ) : (
          <Text className="text-gray-500 italic">Log some moods to see your stats.</Text>
        )}
      </View>

      <View className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm mb-6">
        <Text className="text-lg font-bold text-black dark:text-white mb-2">Streaks</Text>
        <Text className="text-black dark:text-white">Current Streak: {streaks.current} days</Text>
        <Text className="text-black dark:text-white">Longest Streak: {streaks.longest} days</Text>
      </View>

      <View className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm mb-12">
        <Text className="text-lg font-bold text-black dark:text-white mb-4">Month Summary</Text>
        {Object.keys(monthlyMap).sort().reverse().map(monthKey => {
           const [year, month] = monthKey.split('-');
           const monthName = monthNames[parseInt(month, 10) - 1];
           const days = monthlyMap[monthKey];

           return (
             <View key={monthKey} className="mb-4">
                <Text className="text-sm font-semibold text-gray-600 dark:text-gray-400 mb-1">{monthName} {year}</Text>
                <View className="flex-row items-center flex-wrap">
                   {days.map(d => (
                      <View
                        key={d.date}
                        style={{ width: miniCellSize, height: miniCellSize, backgroundColor: d.colorHex, marginRight: 1, borderRadius: 2 }}
                      />
                   ))}
                </View>
             </View>
           );
        })}
        {Object.keys(monthlyMap).length === 0 && (
           <Text className="text-gray-500 italic">No data logged yet.</Text>
        )}
      </View>

    </ScrollView>
  );
}