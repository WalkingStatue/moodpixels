import { View, Text, TouchableOpacity, ScrollView, Alert, Dimensions } from 'react-native';
import { useRouter } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';
import { useRef, useMemo } from 'react';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { db } from '../../db/db';
import { dayEntries, dayEntryMoods, moodDefinitions } from '../../db/schema';
import { sql, eq } from 'drizzle-orm';

export default function HomeScreen() {
  const router = useRouter();
  const viewRef = useRef(null);

    const d = new Date();
  const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

  // Use a proper query to fetch the moods for the grid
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

  const { data: activeMoods } = useLiveQuery(
    db.select().from(moodDefinitions).where(eq(moodDefinitions.isArchived, false)).orderBy(moodDefinitions.sortOrder)
  );

  const entryMap = useMemo(() => {
    const map: Record<string, { colorHex: string; loggedOrder: number }[]> = {};
    if (entriesData) {
      for (const row of entriesData) {
        if (!row.date || !row.colorHex) continue;
        if (!map[row.date]) map[row.date] = [];
        map[row.date].push({ colorHex: row.colorHex, loggedOrder: row.loggedOrder || 0 });
      }
    }
    // Sort each day's moods by logged order
    for (const date in map) {
      map[date].sort((a, b) => a.loggedOrder - b.loggedOrder);
    }
    return map;
  }, [entriesData]);

  // Generate grid for the current year
  const currentYear = new Date().getFullYear();
  const months = Array.from({ length: 12 }, (_, i) => i + 1);

  const shareGrid = async () => {
    try {
      const uri = await captureRef(viewRef, {
        format: "png",
        quality: 1
      });
      await Sharing.shareAsync(uri);
    } catch (error) {
      Alert.alert("Error sharing image");
    }
  };

  const windowWidth = Dimensions.get('window').width;
  const cellSize = (windowWidth - 32) / 14; // 12 columns + some margin

  return (
    <View className="flex-1 bg-cream dark:bg-navy p-4">
      <View className="flex-row justify-between items-center mb-4 mt-8">
        <Text className="text-xl text-black dark:text-white font-bold">{currentYear} Pixel Grid</Text>
        <TouchableOpacity onPress={shareGrid}>
          <Text className="text-blue-500 font-semibold">Share</Text>
        </TouchableOpacity>
      </View>

      <ScrollView>
        <View ref={viewRef} collapsable={false} className="bg-cream dark:bg-navy pb-4 pt-1">
          <View className="flex-row mb-1">
            <View style={{ width: cellSize, height: cellSize }} />
            {months.map(m => (
              <Text key={`header-${m}`} className="text-xs text-center text-gray-500 font-bold" style={{ width: cellSize }}>{m}</Text>
            ))}
          </View>
          {Array.from({ length: 31 }, (_, i) => i + 1).map(day => (
            <View key={`row-${day}`} className="flex-row mb-1 items-center">
              <Text className="text-xs text-right text-gray-500 pr-2" style={{ width: cellSize }}>{day}</Text>
              {months.map(month => {
                const dateStr = `${currentYear}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;

                // Validate if this day exists in this month (e.g. Feb 30)
                const isValidDate = new Date(currentYear, month - 1, day).getMonth() === month - 1;

                if (!isValidDate) {
                  return <View key={dateStr} style={{ width: cellSize, height: cellSize, marginHorizontal: 1 }} />; // empty space
                }

                const moodsForDay = entryMap[dateStr] || [];
                const primaryColor = moodsForDay.length > 0 ? moodsForDay[0].colorHex : null;
                const isFuture = dateStr > today;

                let cellBg = isFuture ? 'transparent' : 'rgba(156, 163, 175, 0.2)'; // gray-200 / gray-700 equivalent
                if (primaryColor) cellBg = primaryColor;

                return (
                  <TouchableOpacity
                    key={dateStr}
                    onPress={() => router.push(`/day/${dateStr}`)}
                    style={{
                      width: cellSize,
                      height: cellSize,
                      marginHorizontal: 1,
                      backgroundColor: cellBg,
                      borderRadius: 4,
                      borderWidth: dateStr === today ? 2 : (isFuture ? 1 : 0),
                      borderColor: dateStr === today ? '#3B82F6' : 'rgba(156, 163, 175, 0.3)'
                    }}
                    className="relative overflow-hidden"
                  >
                    {/* Render dots for 2nd and 3rd moods according to the PRD rule */}
                    {moodsForDay.length >= 2 && (
                       <View style={{ position: 'absolute', top: 2, right: 2, width: 4, height: 4, borderRadius: 2, backgroundColor: moodsForDay[1].colorHex }} />
                    )}
                    {moodsForDay.length >= 3 && (
                       <View style={{ position: 'absolute', bottom: 2, left: 2, width: 4, height: 4, borderRadius: 2, backgroundColor: moodsForDay[2].colorHex }} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}
        </View>

        {/* Legend */}
        <View className="mt-8 mb-20 px-2">
            <Text className="text-lg font-bold text-black dark:text-white mb-3">Mood Legend</Text>
            <View className="flex-row flex-wrap">
              {activeMoods?.map(mood => (
                <View key={mood.id} className="flex-row items-center w-1/2 mb-3">
                  <View style={{ backgroundColor: mood.colorHex, width: 20, height: 20, borderRadius: 4, marginRight: 8 }} />
                  <Text className="text-base mr-2">{mood.icon}</Text>
                  <Text className="text-sm text-black dark:text-gray-300" numberOfLines={1}>{mood.label}</Text>
                </View>
              ))}
            </View>
        </View>
      </ScrollView>

      <TouchableOpacity
        onPress={() => router.push(`/day/${today}`)}
        className="absolute bottom-6 right-6 w-16 h-16 bg-blue-500 rounded-full items-center justify-center shadow-lg"
      >
        <Text className="text-white text-3xl font-bold">+</Text>
      </TouchableOpacity>
    </View>
  );
}