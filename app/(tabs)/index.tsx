import { View, Text, ScrollView, Dimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';
import { useRef, useMemo } from 'react';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { db } from '../../db/db';
import { dayEntries, dayEntryMoods, moodDefinitions } from '../../db/schema';
import { sql, eq } from 'drizzle-orm';
import { ScreenHeader } from '../../components/ScreenHeader';
import { SectionLabel } from '../../components/SectionLabel';
import { FAB } from '../../components/FAB';
import { LoadingState } from '../../components/LoadingState';
import { PressableScale } from '../../components/PressableScale';
import { useToast } from '../../components/Toast';
import { useThemeColors } from '../../lib/theme';
import { todayStr } from '../../lib/streaks';

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const toast = useToast();
  const viewRef = useRef(null);
  const today = todayStr();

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

  const { data: activeMoods } = useLiveQuery(
    db.select().from(moodDefinitions).where(eq(moodDefinitions.isArchived, false)).orderBy(moodDefinitions.sortOrder),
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
    for (const date in map) map[date].sort((a, b) => a.loggedOrder - b.loggedOrder);
    return map;
  }, [entriesData]);

  const currentYear = new Date().getFullYear();
  const months = Array.from({ length: 12 }, (_, i) => i + 1);
  const windowWidth = Dimensions.get('window').width;
  const cellSize = (windowWidth - 40) / 14;

  const shareGrid = async () => {
    try {
      const uri = await captureRef(viewRef, { format: 'png', quality: 1 });
      await Sharing.shareAsync(uri);
    } catch (error) {
      toast.error('Could not share image');
    }
  };

  if (!entriesData || !activeMoods) return <LoadingState />;

  const hasEntries = Object.keys(entryMap).length > 0;

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <ScreenHeader title={`${currentYear}`} subtitle="Your year in pixels" action={{ icon: 'share', onPress: shareGrid }} />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 }}>
        <View ref={viewRef} collapsable={false} className="bg-background px-screen pt-1 pb-4">
          {/* Month header row */}
          <View className="flex-row mb-1">
            <View style={{ width: cellSize, height: cellSize }} />
            {months.map((m) => (
              <Text
                key={`h-${m}`}
                className="text-caption text-center text-textMuted font-medium"
                style={{ width: cellSize }}
              >
                {m}
              </Text>
            ))}
          </View>

          {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => (
            <View key={`r-${day}`} className="flex-row mb-1 items-center">
              <Text className="text-caption text-right text-textMuted pr-2" style={{ width: cellSize }}>
                {day}
              </Text>
              {months.map((month) => {
                const dateStr = `${currentYear}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
                const isValidDate = new Date(currentYear, month - 1, day).getMonth() === month - 1;
                if (!isValidDate) {
                  return <View key={dateStr} style={{ width: cellSize, height: cellSize, marginHorizontal: 1 }} />;
                }

                const moodsForDay = entryMap[dateStr] || [];
                const primaryColor = moodsForDay.length > 0 ? moodsForDay[0].colorHex : null;
                const isFuture = dateStr > today;
                const isToday = dateStr === today;

                let cellBg = isFuture ? 'transparent' : colors.gridEmpty;
                if (primaryColor) cellBg = primaryColor;

                return (
                  <PressableScale
                    key={dateStr}
                    onPress={() => router.push(`/day/${dateStr}`)}
                    activeScale={0.85}
                    style={{
                      width: cellSize,
                      height: cellSize,
                      marginHorizontal: 1,
                      backgroundColor: cellBg,
                      borderRadius: 3,
                      borderWidth: isToday ? 2 : isFuture ? 1 : 0,
                      borderColor: isToday ? colors.accent : colors.border,
                    }}
                    className="relative overflow-hidden"
                  >
                    {moodsForDay.length >= 2 && (
                      <View
                        style={{ position: 'absolute', top: 2, right: 2, width: 4, height: 4, borderRadius: 2, backgroundColor: moodsForDay[1].colorHex }}
                      />
                    )}
                    {moodsForDay.length >= 3 && (
                      <View
                        style={{ position: 'absolute', bottom: 2, left: 2, width: 4, height: 4, borderRadius: 2, backgroundColor: moodsForDay[2].colorHex }}
                      />
                    )}
                  </PressableScale>
                );
              })}
            </View>
          ))}
        </View>

        {!hasEntries && (
          <Text className="text-footnote text-textMuted text-center px-8 mt-2">
            Tap any day to log your first mood.
          </Text>
        )}

        {/* DEV: MoodFace showcase link — remove before release */}
        <View className="px-screen mt-4">
          <PressableScale
            onPress={() => router.push('/day/showcase' as any)}
            className="bg-accent/10 border border-accent rounded-lg px-4 py-3 items-center"
          >
            <Text className="text-footnote font-semibold text-accent">DEV: Open MoodFace Showcase →</Text>
          </PressableScale>
        </View>

        {/* Legend */}
        <View className="px-screen mt-2">
          <SectionLabel>Legend</SectionLabel>
          <View className="flex-row flex-wrap">
            {activeMoods.map((mood) => (
              <View key={mood.id} className="flex-row items-center w-1/2 mb-3">
                <View style={{ backgroundColor: mood.colorHex }} className="w-5 h-5 rounded-md mr-2" />
                <Text className="text-base mr-1.5">{mood.icon}</Text>
                <Text className="text-footnote text-text flex-1" numberOfLines={1}>
                  {mood.label}
                </Text>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>

      <FAB icon="plus" onPress={() => router.push(`/day/${today}`)} />
    </View>
  );
}
