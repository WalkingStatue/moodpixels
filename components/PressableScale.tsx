import { Pressable, PressableProps, StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

type Props = Omit<PressableProps, 'style'> & {
  className?: string;
  /** Applied to the scaling inner view (e.g. dynamic mood background/border). */
  style?: StyleProp<ViewStyle>;
  /** Deprecated no-op: haptics are disabled app-wide. */
  haptic?: boolean;
  /** How far the element scales down while pressed (default 0.96). */
  activeScale?: number;
  children?: React.ReactNode;
};

/**
 * Touchable that springs its child down slightly while pressed. The visual
 * styling (className) lives on the inner Animated.View so the whole box scales.
 */
export function PressableScale({
  className,
  haptic,
  activeScale = 0.96,
  style,
  onPressIn,
  onPress,
  children,
  disabled,
  haptic: _haptic,
  ...rest
}: Props) {
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Pressable
      disabled={disabled}
      onPressIn={(e) => {
        scale.value = withSpring(activeScale, { damping: 18, stiffness: 320 });
        onPressIn?.(e);
      }}
      onPressOut={() => {
        scale.value = withSpring(1, { damping: 18, stiffness: 320 });
      }}
      onPress={(e) => {
        onPress?.(e);
      }}
      {...rest}
    >
      <Animated.View style={[animatedStyle, style]} className={className}>
        {children}
      </Animated.View>
    </Pressable>
  );
}
