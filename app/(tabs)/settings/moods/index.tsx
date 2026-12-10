import { SectionList, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { eq, sql } from 'drizzle-orm';
import { useMemo, useState } from 'react';
import { db } from '../../../../db/db';
import { moodDefinitions, dayEntryMoods } from '../../../../db/schema';
import { CONTENT_BOTTOM_PADDING, Screen } from '../../../../components/Screen';
import { ScreenHeader } from '../../../../components/ScreenHeader';
import { AppText } from '../../../../components/AppText';
import { Card } from '../../../../components/Card';
import { Badge } from '../../../../components/Badge';
import { SearchField } from '../../../../components/SearchField';
import { SectionLabel } from '../../../../components/SectionLabel';
import { EmptyState } from '../../../../components/EmptyState';
import { PressableScale } from '../../../../components/PressableScale';
import { IconSymbol } from '../../../../components/IconSymbol';
import { useToast } from '../../../../components/Toast';
import { useThemeColors } from '../../../../lib/theme';
import { MoodFace, labelToEmotion } from '../../../../components/MoodFace';
import type { EmotionName } from '../../../../components/MoodFace';

/**
 * Hard cap. All 27 built-in emotions are seeded as moods, so this only limits
 * how many CUSTOM ones can be stacked on top.
 */
export const MAX_MOODS = 40;

export default function MoodsListScreen() {
  const router = useRouter();
  const toast = useToast();
  const colors = useThemeColors();
  const [query, setQuery] = useState('');
  const [showArchived, setShowArchived] = useState(false);

  const { data: moods, updatedAt: moodsLoaded, error: moodsError } = useLiveQuery(db.select().from(moodDefinitions).orderBy(moodDefinitions.sortOrder));

  const { data: usage } = useLiveQuery(
    db
      .select({ moodId: dayEntryMoods.moodId, count: sql<number>`count(*)` })
      .from(dayEntryMoods)
      .groupBy(dayEntryMoods.moodId),
  );

  const usageById = useMemo(() => {
    const map: Record<string, number> = {};
    for (const row of usage ?? []) map[row.moodId] = row.count;
    return map;
  }, [usage]);

  const active = useMemo(() => (moods ?? []).filter((m) => !m.isArchived), [moods]);
  const archived = useMemo(() => (moods ?? []).filter((m) => m.isArchived), [moods]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? active.filter((m) => m.label.toLowerCase().includes(q)) : active;
  }, [active, query]);

  const sections = useMemo(() => {
    const visible = [{ key: 'active', archived: false, data: filtered }];
    if (archived.length) {
      visible.push({ key: 'archived', archived: true, data: showArchived ? archived : [] });
    }
    return visible;
  }, [filtered, archived, showArchived]);

  const addMood = () => {
    if (active.length >= MAX_MOODS) {
      toast.error(`Up to ${MAX_MOODS} moods`);
      return;
    }
    router.push('/settings/moods/new');
  };

  const setArchived = async (id: string, isArchived: boolean) => {
    // Recorded as a user modification: archiving a built-in is a decision, and
    // syncDefaultMoods() used to un-archive it on the next palette change.
    await db
      .update(moodDefinitions)
      .set({ isArchived, isUserModified: true })
      .where(eq(moodDefinitions.id, id));
    // Archiving is reversible (the mood moves to "Archived" below and every
    // logged day keeps its color), so this needs no blocking confirm.
    toast.success(isArchived ? 'Mood archived' : 'Mood restored');
  };

  const emotionOf = (label: string, emotion: string | null): EmotionName =>
    (emotion as EmotionName | null) ?? labelToEmotion(label) ?? 'normal';

  const renderRow = (
    mood: typeof moodDefinitions.$inferSelect,
    archivedRow: boolean,
  ) => {
    const count = usageById[mood.id] ?? 0;
    return (
      <Card className="flex-row items-center mx-screen px-4 py-3 mb-2.5">
        <MoodFace emotion={emotionOf(mood.label, mood.emotion)} size={38} color={mood.colorHex} />

        <View className="flex-1 ml-3.5">
          <AppText variant="callout" numberOfLines={1}>
            {mood.label}
          </AppText>
          <AppText variant="footnote" color="text-textMuted">
            {count === 0 ? 'Not used yet' : `${count} ${count === 1 ? 'entry' : 'entries'} recorded`}
          </AppText>
        </View>

        {archivedRow ? (
          <PressableScale
            onPress={() => setArchived(mood.id, false)}
            haptic
            activeScale={0.9}
            accessibilityRole="button"
            accessibilityLabel={`Restore ${mood.label}`}
            className="w-10 h-10 items-center justify-center"
          >
            <IconSymbol name="rotate-ccw" size={19} color={colors.accent} />
          </PressableScale>
        ) : (
          <>
            <PressableScale
              onPress={() => router.push(`/settings/moods/${mood.id}`)}
              haptic
              activeScale={0.9}
              accessibilityRole="button"
              accessibilityLabel={`Edit ${mood.label}`}
              className="w-10 h-10 items-center justify-center"
            >
              <IconSymbol name="edit-2" size={18} color={colors.textMuted} />
            </PressableScale>
            <PressableScale
              onPress={() => setArchived(mood.id, true)}
              haptic
              activeScale={0.9}
              accessibilityRole="button"
              accessibilityLabel={`Archive ${mood.label}`}
              className="w-10 h-10 -mr-2 items-center justify-center"
            >
              <IconSymbol name="archive" size={18} color={colors.textMuted} />
            </PressableScale>
          </>
        )}
      </Card>
    );
  };

  return (
    <Screen>
      <SectionList
        sections={sections}
        keyExtractor={(mood) => mood.id}
        renderItem={({ item, section }) => renderRow(item, section.archived)}
        stickySectionHeadersEnabled={false}
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={5}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: CONTENT_BOTTOM_PADDING }}
        ListHeaderComponent={
          <>
            <ScreenHeader
              title="Manage moods"
              compact
              onBack={() => router.back()}
              action={{ icon: 'plus', onPress: addMood, a11yLabel: 'Add a mood' }}
            />
            <View className="px-screen">
              <SearchField value={query} onChangeText={setQuery} placeholder="Search your moods…" />
              <View className="flex-row items-center justify-between mt-6 mb-3">
                <AppText variant="title3">Your moods</AppText>
                {moodsLoaded ? <Badge label={`${active.length} total`} /> : null}
              </View>
              {!moodsLoaded && !moodsError ? (
                <AppText color="text-textMuted" accessibilityLiveRegion="polite">Loading moods…</AppText>
              ) : moodsError && !moodsLoaded ? (
                <AppText color="text-textMuted" accessibilityRole="alert">Could not load your moods.</AppText>
              ) : filtered.length === 0 ? (
                <Card>
                  <EmptyState
                    icon={query ? 'search' : 'smile'}
                    title={query ? 'No matches' : 'No moods yet'}
                    message={query ? `Nothing matches “${query.trim()}”.` : 'Add moods to start tracking your days.'}
                    action={query ? undefined : { title: 'Add a mood', onPress: addMood }}
                  />
                </Card>
              ) : null}
            </View>
          </>
        }
        renderSectionHeader={({ section }) => section.archived ? (
          <View className="px-screen mt-6">
            <SectionLabel>Archived</SectionLabel>
            <PressableScale
              onPress={() => setShowArchived((expanded) => !expanded)}
              haptic
              accessibilityRole="button"
              accessibilityState={{ expanded: showArchived }}
              className="flex-row items-center gap-2.5 py-3"
            >
              <IconSymbol name="archive" size={18} color={colors.textMuted} />
              <AppText variant="callout" color="text-textMuted" className="flex-1">
                Restore archived ({archived.length})
              </AppText>
              <IconSymbol name={showArchived ? 'chevron-up' : 'chevron-down'} size={20} color={colors.textMuted} />
            </PressableScale>
          </View>
        ) : null}
      />
    </Screen>
  );
}
