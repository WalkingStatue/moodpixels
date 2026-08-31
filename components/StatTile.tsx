import { useEffect, useState } from 'react';
import { View, Text } from 'react-native';
import { Card } from './Card';
import { IconSymbol, IconName } from './IconSymbol';
import { useThemeColors } from '../lib/theme';

/** Ease-out count-up from 0 to target over `duration` ms. */
function useCountUp(target: number, duration = 650): number {
  const [val, setVal] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = Date.now();
    const tick = () => {
      const t = Math.min(1, (Date.now() - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setVal(Math.round(eased * target));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return val;
}

type Props = {
  label: string;
  value: number | string;
  icon?: IconName;
  countUp?: boolean;
  suffix?: string;
};

/** Metric card with an optional animated count-up number. */
export function StatTile({ label, value, icon, countUp = false, suffix }: Props) {
  const colors = useThemeColors();
  const numeric = typeof value === 'number';
  const animated = useCountUp(numeric && countUp ? (value as number) : 0);
  const display = numeric ? (countUp ? animated : value) : value;

  return (
    <Card className="flex-1 p-4">
      {icon ? (
        <View className="mb-2">
          <IconSymbol name={icon} size={18} color={colors.accent} />
        </View>
      ) : null}
      <Text className="text-title1 font-bold text-text">
        {display}
        {suffix ? <Text className="text-callout font-semibold text-textMuted">{suffix}</Text> : null}
      </Text>
      <Text className="text-caption text-textMuted mt-0.5">{label}</Text>
    </Card>
  );
}
