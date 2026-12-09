import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { AppText } from './AppText';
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
  /** Tint of the icon. Defaults to the accent tint. */
  tone?: 'accent' | 'danger';
};

/** One metric in the Insights summary row. */
export function StatTile({ label, value, icon, countUp = false, suffix, tone = 'accent' }: Props) {
  const colors = useThemeColors();
  const numeric = typeof value === 'number';
  const animated = useCountUp(numeric && countUp ? (value as number) : 0);
  const display = numeric ? (countUp ? animated : value) : value;

  return (
    <View className="flex-1 px-2 py-1 items-start">
      {icon ? (
        <View
          className={`w-7 h-7 rounded-md items-center justify-center mb-1 ${
            tone === 'danger' ? 'bg-dangerSoft' : 'bg-accentSoft'
          }`}
        >
          <IconSymbol name={icon} size={20} color={tone === 'danger' ? colors.danger : colors.accent} />
        </View>
      ) : null}

      <AppText variant="title1">
        {display}
        {suffix ? (
          <AppText variant="callout" color="text-textMuted">
            {suffix}
          </AppText>
        ) : null}
      </AppText>

      <AppText variant="label" color="text-textMuted" className="mt-1">
        {label}
      </AppText>
    </View>
  );
}
