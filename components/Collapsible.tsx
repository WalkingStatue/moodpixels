import { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import { AppText } from './AppText';
import { PressableScale } from './PressableScale';
import { IconSymbol, IconName } from './IconSymbol';
import { useThemeColors } from '../lib/theme';

type Props = {
  title: string;
  /** Small count rendered next to the title, e.g. "(2)". */
  count?: number;
  icon?: IconName;
  defaultOpen?: boolean;
  children: React.ReactNode;
  className?: string;
};

/** Disclosure section — "Restore Archived (2)". */
export function Collapsible({ title, count, icon, defaultOpen = false, children, className = '' }: Props) {
  const [open, setOpen] = useState(defaultOpen);
  const colors = useThemeColors();

  return (
    <Animated.View layout={LinearTransition.springify().damping(20)} className={className}>
      <PressableScale
        onPress={() => setOpen((o) => !o)}
        haptic
        activeScale={0.99}
        className="flex-row items-center py-3"
      >
        {icon ? (
          <View className="mr-2.5">
            <IconSymbol name={icon} size={18} color={colors.textMuted} />
          </View>
        ) : null}
        <AppText variant="callout" color="text-textMuted">
          {title}
        </AppText>
        {typeof count === 'number' ? (
          <AppText variant="footnote" color="text-textFaint" className="ml-1.5">
            ({count})
          </AppText>
        ) : null}
        <View className="flex-1" />
        <IconSymbol name={open ? 'chevron-up' : 'chevron-down'} size={20} color={colors.textMuted} />
      </PressableScale>

      {open ? (
        <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(120)}>
          {children}
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}
