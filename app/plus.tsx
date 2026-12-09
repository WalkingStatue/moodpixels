import { View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { and, eq, gte, lt } from 'drizzle-orm';
import { AppText } from '../components/AppText';
import { Card } from '../components/Card';
import { PressableScale } from '../components/PressableScale';
import { Screen } from '../components/Screen';
import { ScreenHeader } from '../components/ScreenHeader';
import { SectionLabel } from '../components/SectionLabel';
import { db } from '../db/db';
import { dayEntries, dayEntryMoods, moodDefinitions } from '../db/schema';
import { monthLabel } from '../lib/grid';
import { completedReviewMonths, monthlyReview } from '../lib/monthlyReview';
import { plusPreviewAvailable } from '../lib/plusPreview';
import { todayStr } from '../lib/streaks';

export default function PlusScreen() {
  return plusPreviewAvailable ? <PlusPreview /> : <Redirect href="/" />;
}

function PlusPreview() {
  const router = useRouter();
  const today = new Date();
  const [latest, previous] = completedReviewMonths(today);
  const start = `${previous}-01`;
  const end = `${todayStr(today).slice(0, 7)}-01`;
  const { data: entries, updatedAt: entriesLoaded, error: entryError } = useLiveQuery(
    db.select({ date: dayEntries.date, note: dayEntries.note }).from(dayEntries)
      .where(and(gte(dayEntries.date, start), lt(dayEntries.date, end))),
    [start, end],
  );
  const { data: moods, updatedAt: moodsLoaded, error: moodError } = useLiveQuery(
    db.select({
      date: dayEntryMoods.dayEntryDate,
      loggedOrder: dayEntryMoods.loggedOrder,
      label: moodDefinitions.label,
      colorHex: moodDefinitions.colorHex,
      valence: moodDefinitions.valence,
    }).from(dayEntryMoods)
      .innerJoin(moodDefinitions, eq(dayEntryMoods.moodId, moodDefinitions.id))
      .where(and(gte(dayEntryMoods.dayEntryDate, start), lt(dayEntryMoods.dayEntryDate, end))),
    [start, end],
  );

  const reviews = [monthlyReview(latest, entries, moods), monthlyReview(previous, entries, moods)];
  const back = () => router.canGoBack() ? router.back() : router.replace('/settings');

  return (
    <Screen scroll edges={['top', 'bottom']}>
      <ScreenHeader title="MoodPixels Plus" subtitle="Preview" onBack={back} />
      <View className="px-screen">
        <Card className="p-4 mb-5 gap-2">
          <AppText variant="title3">A closer look at your months</AppText>
          <AppText color="text-textMuted">
            Review your moods and notes, and try new face styles and accent colours in Your profile.
          </AppText>
          <AppText variant="caption" color="text-textMuted">
            Plus will be a one-time purchase. Purchases are unavailable in this preview.
          </AppText>
        </Card>
        {entryError || moodError ? (
          <AppText accessibilityRole="alert">Could not load your monthly review.</AppText>
        ) : !entriesLoaded || !moodsLoaded ? (
          <AppText accessibilityLiveRegion="polite">Loading your monthly review…</AppText>
        ) : reviews.some((review) => review.daysLogged) ? (
          <>
            <SectionLabel>Your last two completed months</SectionLabel>
            {reviews.map((review) => (
              <Card key={review.month} className="p-4 mb-3 gap-2">
                <AppText variant="callout">{monthLabel(review.month)}</AppText>
                <AppText color="text-textMuted">
                  {review.daysLogged} of {review.daysInMonth} days logged
                </AppText>
                {review.topMoods.length > 0 && (
                  <>
                    <AppText variant="callout" className="mt-2">Most logged moods</AppText>
                    {review.topMoods.map((mood) => (
                      <AppText key={mood.label} variant="caption" color="text-textMuted">
                        {mood.label} · {mood.count} {mood.count === 1 ? 'log' : 'logs'}
                      </AppText>
                    ))}
                  </>
                )}
                {review.pairs.length > 0 && (
                  <>
                    <AppText variant="callout" className="mt-2">Moods logged together</AppText>
                    {review.pairs.map((pair) => (
                      <AppText key={JSON.stringify([pair.a, pair.b])} variant="caption" color="text-textMuted">
                        {pair.a} + {pair.b} · {pair.count} days
                      </AppText>
                    ))}
                  </>
                )}
                {review.notes.length > 0 && (
                  <>
                    <AppText variant="callout" className="mt-2">Recent notes</AppText>
                    {review.notes.slice(0, 3).map(({ date, note }) => (
                      <PressableScale
                        key={date}
                        accessibilityRole="button"
                        accessibilityLabel={`Open note from ${date}`}
                        className="border-t border-border py-2"
                        onPress={() => router.push(`/day/${date}`)}
                      >
                        <AppText variant="caption" color="text-accent">{date}</AppText>
                        <AppText numberOfLines={2}>{note}</AppText>
                      </PressableScale>
                    ))}
                  </>
                )}
              </Card>
            ))}
          </>
        ) : (
          <>
            <SectionLabel>Sample monthly review</SectionLabel>
            <Card className="p-4 gap-2">
              <AppText variant="callout">18 of 30 days logged</AppText>
              <AppText color="text-textMuted">The previous month had 12 of 31 days logged.</AppText>
              <AppText color="text-textMuted">Calm and Happy appeared together on 4 days.</AppText>
              <AppText color="text-textMuted">Recent note · A quiet walk after work.</AppText>
              <AppText variant="caption" className="mt-2">
                Your review will appear once you have an entry in one of the last two completed months.
              </AppText>
            </Card>
          </>
        )}
      </View>
    </Screen>
  );
}
