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
    <Animated.View style={entranceStyle} className="absolute bottom-6 right-6">
      <PressableScale
        onPress={onPress}
        haptic
        activeScale={0.9}
        className="w-16 h-16 rounded-full bg-accent items-center justify-center shadow-lg shadow-black/25"
      >
        <View>
          <IconSymbol name={icon} size={28} color={colors.accentContrast} />
        </View>
      </PressableScale>
    </Animated.View>
  );
}
