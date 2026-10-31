import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, View } from 'react-native';
import { MoodFace, moodColors } from './MoodFace';
import type { EmotionName } from './MoodFace';
import { Screen } from './Screen';
import { AppText } from './AppText';
import { Button } from './Button';

const PIXELS: EmotionName[] = [
  'happy', 'calm', 'inLove', 'sad', 'good', 'sleepy',
  'excited', 'anxious', 'normal', 'dynamic', 'grumpy', 'bashful',
];

function MoodPixelIllustration() {
  const [progress] = useState(() => new Animated.Value(0));
  // Stay still until the system preference is known.
  const [reduceMotion, setReduceMotion] = useState(true);

  useEffect(() => {
    let active = true;
    let preferenceChanged = false;
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (value) => {
      preferenceChanged = true;
      setReduceMotion(value);
    });
    AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (active && !preferenceChanged) setReduceMotion(value);
    }).catch(() => {
      // If the preference cannot be read, keep the illustration still.
    });
    return () => { active = false; subscription.remove(); };
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      progress.setValue(0);
      return;
    }
    const animation = Animated.loop(Animated.sequence([
      Animated.timing(progress, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(progress, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    animation.start();
    return () => animation.stop();
  }, [progress, reduceMotion]);

  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" className="items-center mt-8">
      <View className="flex-row flex-wrap justify-center" style={{ width: 224, gap: 8 }}>
        {PIXELS.map((emotion, index) => (
          <Animated.View
            key={emotion}
            testID="onboarding-pixel"
            style={{
              width: 50, height: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
              backgroundColor: moodColors[emotion],
              transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [0, index % 2 === 0 ? -5 : 5] }) }],
            }}
          >
            <MoodFace emotion={emotion} color={moodColors[emotion]} size={36} />
          </Animated.View>
        ))}
      </View>
    </View>
  );
}

export type OnboardingDestination = 'home' | 'entry' | 'backup';

export function OnboardingScreen({ onComplete }: { onComplete: (destination: OnboardingDestination) => void }) {
  const [page, setPage] = useState(0);
  return (
    <Screen edges={['top', 'bottom']} scroll>
      <View className="px-6 pt-4 pb-8">
        <View className="items-end"><Button title="Skip onboarding" variant="ghost" onPress={() => onComplete('home')} /></View>
        <MoodPixelIllustration />
        <View className="mt-8 mb-10">
          <AppText variant="title3" color="text-accent">MOODPIXELS</AppText>
          <AppText variant="title3" className="mt-5">{page === 0 ? 'Welcome to MoodPixels' : 'Your journal, your device'}</AppText>
          <AppText variant="body" color="text-textMuted" className="mt-4">
            {page === 0 ? 'A little space to notice how you feel, one day at a time.' : 'Your entries stay on this device. You can create a backup or enable app lock in settings.'}
          </AppText>
        </View>
        {page === 0 ? (
          <Button title="Continue" size="lg" fullWidth onPress={() => setPage(1)} />
        ) : (
          <View className="gap-3">
            <Button title="Make your first entry" size="lg" fullWidth onPress={() => onComplete('entry')} />
            <Button title="Restore a backup" variant="secondary" fullWidth onPress={() => onComplete('backup')} />
            <Button title="Explore MoodPixels" variant="ghost" fullWidth onPress={() => onComplete('home')} />
          </View>
        )}
      </View>
    </Screen>
  );
}
