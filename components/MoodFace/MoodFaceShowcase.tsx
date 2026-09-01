import React from 'react';
import { View, ScrollView } from 'react-native';
import { MoodFace } from './MoodFace';
import { emotionMap } from './emotionMap';
import { moodColors } from './moodColors';
import type { EmotionName } from './types';
import { AppText } from '../AppText';
import { Card } from '../Card';
import { Screen } from '../Screen';
import { ScreenHeader } from '../ScreenHeader';
import { SectionLabel } from '../SectionLabel';

/** Human-readable label for each emotion. */
const emotionLabels: Record<EmotionName, string> = {
  normal: 'Normal',
  happy: 'Happy',
  excited: 'Excited',
  changeable: 'Changeable',
  lowEnergy: 'Low energy',
  depressed: 'Depressed',
  anxious: 'Anxious',
  grumpy: 'Grumpy',
  apathetic: 'Apathetic',
  calm: 'Calm',
  good: 'Good',
  energetic: 'Energetic',
  dynamic: 'Dynamic',
  frisky: 'Frisky',
  confident: 'Confident',
  assertive: 'Assertive',
  flirtatious: 'Flirtatious',
  inLove: 'In love',
  bashful: 'Bashful',
  sleepy: 'Sleepy',
  exhausted: 'Exhausted',
  irritated: 'Irritated',
  ashamed: 'Ashamed',
  guilty: 'Guilty',
  lonely: 'Lonely',
  sad: 'Sad',
  miserable: 'Miserable',
};

/** Emotions grouped the way moodColors.ts groups their hues. */
const GROUPS: { title: string; emotions: EmotionName[] }[] = [
  { title: 'Baseline', emotions: ['normal', 'apathetic', 'confident'] },
  { title: 'Positive', emotions: ['good', 'happy', 'excited', 'energetic', 'dynamic', 'calm', 'frisky', 'assertive'] },
  { title: 'Affection', emotions: ['inLove', 'flirtatious', 'bashful'] },
  { title: 'Low energy', emotions: ['sleepy', 'exhausted', 'lowEnergy'] },
  { title: 'Unsettled', emotions: ['changeable', 'anxious', 'ashamed', 'guilty'] },
  { title: 'Anger', emotions: ['grumpy', 'irritated'] },
  { title: 'Sadness', emotions: ['sad', 'lonely', 'depressed', 'miserable'] },
];

const ALL = Object.keys(emotionMap) as EmotionName[];

type Props = {
  onBack?: () => void;
};

/**
 * Every built-in mood face, grouped by emotional family.
 *
 * Doubles as the visual harness for the face system: each face renders at the
 * size the mood editor uses, on its own palette color, so a regression in one
 * variant is obvious next to its neighbours.
 */
export function MoodFaceShowcase({ onBack }: Props) {
  return (
    <Screen scroll>
      <ScreenHeader title="Face gallery" compact onBack={onBack} />

      <View className="px-screen">
        <AppText variant="footnote" color="text-textMuted">
          {ALL.length} faces. Pick any of them for a mood in Manage moods — the color is yours to
          change, the face carries the expression.
        </AppText>

        {GROUPS.map((group) => (
          <View key={group.title}>
            <SectionLabel className="mt-8">{group.title}</SectionLabel>
            <Card className="px-3 py-4">
              <View className="flex-row flex-wrap">
                {group.emotions.map((emotion) => (
                  <View key={emotion} className="items-center mb-3" style={{ width: '25%' }}>
                    <MoodFace emotion={emotion} color={moodColors[emotion]} size={54} />
                    <AppText
                      variant="caption"
                      color="text-textMuted"
                      className="mt-1.5 text-center"
                      numberOfLines={2}
                    >
                      {emotionLabels[emotion]}
                    </AppText>
                  </View>
                ))}
              </View>
            </Card>
          </View>
        ))}
      </View>
    </Screen>
  );
}
