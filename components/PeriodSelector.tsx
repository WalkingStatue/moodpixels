import { View } from 'react-native';
import { AppText } from './AppText';
import { Badge } from './Badge';
import { PressableScale } from './PressableScale';
import { IconSymbol } from './IconSymbol';
import { useThemeColors } from '../lib/theme';

type Props = {
  /** Big label, e.g. a month name or a year. */
  title: string;
  /** Secondary pill next to the title, e.g. the year beside a month name. */
  badge?: string;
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
export function PeriodSelector({ title, badge, onPrev, onNext, nextDisabled, className = '' }: Props) {
  const colors = useThemeColors();

  return (
    <View className={`flex-row items-center ${className}`}>
      <AppText variant="title2">{title}</AppText>
      {badge ? <Badge label={badge} tone="neutral" className="ml-2.5" /> : null}

      <View className="flex-1" />

      {onPrev ? (
        <PressableScale
          onPress={onPrev}
          haptic
          activeScale={0.9}
          className="w-10 h-10 rounded-full items-center justify-center bg-surface border border-border"
        >
          <IconSymbol name="chevron-left" size={20} color={colors.text} />
        </PressableScale>
      ) : null}

      {onNext ? (
        <PressableScale
          onPress={onNext}
          haptic
          disabled={nextDisabled}
          activeScale={0.9}
          className={`w-10 h-10 ml-2 rounded-full items-center justify-center bg-surface border border-border ${
            nextDisabled ? 'opacity-40' : ''
          }`}
        >
          <IconSymbol name="chevron-right" size={20} color={colors.text} />
        </PressableScale>
      ) : null}
    </View>
  );
}
