import { View } from 'react-native';
import { AppText } from './AppText';
import { Badge } from './Badge';
import { PressableScale } from './PressableScale';
import { IconSymbol } from './IconSymbol';
import { useThemeColors } from '../lib/theme';

type Props = {
  /** Big label, e.g. a month name or a year. */
  title: string;
  /** Secondary badge below the title, e.g. the year beside a month name. */
  badge?: string;
  /** Tap the title (and badge) — used to open a day or month picker. */
  onTitlePress?: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  /** Disable forward navigation past the current period. */
  nextDisabled?: boolean;
  className?: string;
};

/**
 * Period stepper: big title + optional badge on the left, prev/next on the
 * right. Used for the year on the grid and the month on stats.
 */
export function PeriodSelector({
  title,
  badge,
  onTitlePress,
  onPrev,
  onNext,
  nextDisabled,
  className = '',
}: Props) {
  const colors = useThemeColors();

  const heading = (
    <View className="items-start">
      <View className="flex-row items-center">
        <AppText variant="title2" className="shrink">{title}</AppText>
        {onTitlePress ? (
          <View className="ml-1">
            <IconSymbol name="chevron-down" size={18} color={colors.textMuted} />
          </View>
        ) : null}
      </View>
      {badge ? <Badge label={badge} tone="neutral" className="mt-1" /> : null}
    </View>
  );

  return (
    <View className={`flex-row items-center ${className}`}>
      {onTitlePress ? (
        <PressableScale
          accessibilityRole="button"
          onPress={onTitlePress}
          haptic
          activeScale={0.98}
          containerClassName="flex-1 mr-2"
          className="min-h-12 justify-center"
        >
          {heading}
        </PressableScale>
      ) : (
        <View className="flex-1 mr-2">{heading}</View>
      )}

      {onPrev ? (
        <PressableScale
          accessibilityRole="button" accessibilityLabel="Previous period"
          onPress={onPrev}
          haptic
          activeScale={0.9}
          className="w-12 h-12 rounded-lg items-center justify-center bg-surface border border-border"
        >
          <IconSymbol name="chevron-left" size={20} color={colors.text} />
        </PressableScale>
      ) : null}

      {onNext ? (
        <PressableScale
          accessibilityRole="button" accessibilityLabel="Next period"
          onPress={onNext}
          haptic
          disabled={nextDisabled}
          activeScale={0.9}
          className={`w-12 h-12 ml-1 rounded-lg items-center justify-center bg-surface border border-border ${
            nextDisabled ? 'opacity-40' : ''
          }`}
        >
          <IconSymbol name="chevron-right" size={20} color={colors.text} />
        </PressableScale>
      ) : null}
    </View>
  );
}
