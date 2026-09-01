import { useEffect } from 'react';
import { View, DimensionValue } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming, Easing } from 'react-native-reanimated';

type Props = {
  width?: DimensionValue;
  height?: number;
  radius?: number;
  className?: string;
};

/**
 * Shimmering placeholder block. Preferred over a full-screen spinner on first
 * paint: the layout does not jump when the live query resolves.
 */
export function Skeleton({ width = '100%', height = 16, radius = 8, className = '' }: Props) {
  const pulse = useSharedValue(0.5);

  useEffect(() => {
    pulse.value = withRepeat(
      withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    );
  }, [pulse]);

  const style = useAnimatedStyle(() => ({ opacity: pulse.value }));

  return (
    <Animated.View style={[style, { width, height, borderRadius: radius }]} className={`bg-surfaceAlt ${className}`} />
  );
}

/** A few stacked skeleton lines, for list-shaped content. */
export function SkeletonList({ rows = 3, className = '' }: { rows?: number; className?: string }) {
  return (
    <View className={className}>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} className="flex-row items-center mb-3">
          <Skeleton width={40} height={40} radius={20} />
          <View className="flex-1 ml-3.5">
            <Skeleton width="55%" height={14} />
            <View className="h-2" />
            <Skeleton width="35%" height={11} />
          </View>
        </View>
      ))}
    </View>
  );
}
