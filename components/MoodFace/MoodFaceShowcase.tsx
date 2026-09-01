import React from 'react';
import { View, Text, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MoodFace } from './MoodFace';
import { moodColors } from './moodColors';
import { emotionMap } from './emotionMap';
import type { EmotionName } from './types';
import { useThemeColors } from '../../lib/theme';

/** Human-readable label for each emotion. */
const emotionLabels: Record<EmotionName, string> = {
  normal: 'Normal',
  happy: 'Happy',
  excited: 'Excited',
  changeable: 'Changeable',
  lowEnergy: 'Low Energy',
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
  inLove: 'In Love',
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

const emotions = Object.keys(emotionMap) as EmotionName[];

/**
 * Showcase / demo screen rendering all mood faces at multiple sizes.
 * Import into any route for development testing — not wired to navigation by default.
 */
export function MoodFaceShowcase() {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + 40, paddingHorizontal: 20 }}
      showsVerticalScrollIndicator={false}
    >
      <Text style={{ fontSize: 24, fontFamily: 'Inter_700Bold', color: colors.text, marginBottom: 8 }}>
        MoodFace Showcase
      </Text>
      <Text style={{ fontSize: 13, fontFamily: 'Inter_400Regular', color: colors.textMuted, marginBottom: 24 }}>
        All {emotions.length} emotions at 24px, 40px, and 64px
      </Text>

      {emotions.map((emotion) => (
        <View
          key={emotion}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            paddingVertical: 10,
            borderBottomWidth: 1,
            borderBottomColor: colors.border,
          }}
        >
          {/* Label */}
          <View style={{ width: 100 }}>
            <Text style={{ fontSize: 13, fontFamily: 'Inter_500Medium', color: colors.text }} numberOfLines={1}>
              {emotionLabels[emotion]}
            </Text>
          </View>

          {/* 24px */}
          <View style={{ width: 40, alignItems: 'center' }}>
            <MoodFace emotion={emotion} size={24} />
          </View>

          {/* 40px */}
          <View style={{ width: 56, alignItems: 'center' }}>
            <MoodFace emotion={emotion} size={40} />
          </View>

          {/* 64px */}
          <View style={{ flex: 1, alignItems: 'center' }}>
            <MoodFace emotion={emotion} size={64} />
          </View>
        </View>
      ))}
    </ScrollView>
  );
}
