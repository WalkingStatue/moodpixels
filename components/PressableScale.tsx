import { Pressable, PressableProps, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';

type Props = Omit<PressableProps, 'style'> & {
  /**
   * Visual styling — applied to the INNER scaling view.
   *
   * Layout classes that must affect this element's position in its PARENT
   * (`flex-1`, `w-1/2`, `absolute`, margins in a flex row) do NOT belong here:
   * the parent lays out the outer Pressable, which is not what this styles.
   * Use `containerClassName` for those.
   */
  className?: string;
  /** Layout styling for the outer Pressable — how the parent should size it. */
  containerClassName?: string;
  /** Applied to the scaling inner view (e.g. dynamic mood background/border). */
  style?: StyleProp<ViewStyle>;
  /** Fill an explicitly sized press target, such as a calendar square. */
  fill?: boolean;
  /** Fire a light selection tick on press. */
  haptic?: boolean;
  /** How far the element scales down while pressed (default 0.96). */
  activeScale?: number;
  children?: React.ReactNode;
};

/**
 * Touchable that springs its child down slightly while pressed. The visual
 * styling (className) lives on a regular View inside the animation.
 *
 * Haptics fire on press (not press-in) so a cancelled drag stays silent, and
 * failures are swallowed — a device with no vibrator must not break a tap.
 */
export function PressableScale({
  className,
  containerClassName,
  haptic = false,
  activeScale = 0.96,
  style,
  fill = false,
  onPressIn,
  onPress,
  children,
  disabled,
  ...rest
}: Props) {
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Pressable
      disabled={disabled}
      className={containerClassName}
      onPressIn={(e) => {
        /*
         * react-hooks/immutability does not model Reanimated shared values,
         * which exist precisely to be assigned outside the render cycle — that
         * is how an animation runs on the UI thread without a re-render.
         * Assigning `.value` is the documented API, not a mutation of React
         * state.
         */
        // eslint-disable-next-line react-hooks/immutability
        scale.value = withSpring(activeScale, { damping: 18, stiffness: 320 });
        onPressIn?.(e);
      }}
      onPressOut={() => {
        // eslint-disable-next-line react-hooks/immutability
        scale.value = withSpring(1, { damping: 18, stiffness: 320 });
      }}
      onPress={(e) => {
        if (haptic) {
          Haptics.selectionAsync().catch(() => {});
        }
        onPress?.(e);
      }}
      {...rest}
    >
      <Animated.View style={[fill && styles.fill, animatedStyle]}>
        <View className={className} style={style}>{children}</View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flexGrow: 1 },
});
