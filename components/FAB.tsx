import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { PressableScale } from './PressableScale';
import { IconSymbol, IconName } from './IconSymbol';
import { useThemeColors } from '../lib/theme';

type Props = {
  icon?: IconName;
  onPress: () => void;
};

/** Floating action button with a spring entrance and press feedback. */
export function FAB({ icon = 'plus', onPress }: Props) {
  const colors = useThemeColors();
  const enter = useSharedValue(0);

  useEffect(() => {
    enter.value = withSpring(1, { damping: 12, stiffness: 200 });
  }, [enter]);

  const entranceStyle = useAnimatedStyle(() => ({
    transform: [{ scale: enter.value }],
    opacity: enter.value,
  }));

  return (
    <Animated.View
      style={[entranceStyle, { position: 'absolute', right: 20, bottom: 20 }]}
    >
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel="Log today's mood"
        onPress={onPress}
        haptic
        activeScale={0.9}
        // The FAB is the one element that genuinely floats, but Android's
        // elevation reads much heavier than the iOS shadow — keep it low.
        style={{
          shadowColor: colors.shadow,
          shadowOffset: { width: 0, height: 3 },
          shadowOpacity: 0.16,
          shadowRadius: 8,
          elevation: 3,
        }}
        className="w-[60px] h-[60px] rounded-[30px] bg-accent items-center justify-center"
      >
        <View>
          <IconSymbol name={icon} size={28} color={colors.accentContrast} />
        </View>
      </PressableScale>
    </Animated.View>
  );
}
