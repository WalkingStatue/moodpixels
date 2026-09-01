import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { AppText } from './AppText';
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
  /** Tint of the icon circle. Defaults to the accent tint. */
  tone?: 'accent' | 'danger';
};

/** Metric card: tinted icon circle, big number, uppercase caption. */
export function StatTile({ label, value, icon, countUp = false, suffix, tone = 'accent' }: Props) {
  const colors = useThemeColors();
  const numeric = typeof value === 'number';
  const animated = useCountUp(numeric && countUp ? (value as number) : 0);
  const display = numeric ? (countUp ? animated : value) : value;

  return (
    <Card className="flex-1 px-4 py-5 items-center">
      {icon ? (
        <View
          className={`w-11 h-11 rounded-full items-center justify-center mb-3 ${
            tone === 'danger' ? 'bg-dangerSoft' : 'bg-accentSoft'
          }`}
        >
          <IconSymbol name={icon} size={20} color={tone === 'danger' ? colors.danger : colors.accent} />
        </View>
      ) : null}

      <AppText variant="title1" className="text-center">
        {display}
        {suffix ? (
          <AppText variant="callout" color="text-textMuted">
            {suffix}
          </AppText>
        ) : null}
      </AppText>

      <AppText variant="label" color="text-textMuted" className="mt-1 text-center">
        {label}
      </AppText>
    </Card>
  );
}
