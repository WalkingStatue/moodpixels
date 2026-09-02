import { View } from 'react-native';
import { AppText } from './AppText';
import { PressableScale } from './PressableScale';
import { IconSymbol, IconName } from './IconSymbol';
import { useThemeColors } from '../lib/theme';

type Action = { icon?: IconName; label?: string; onPress: () => void };

type Props = {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  action?: Action;
  /**
   * Sub-screen style: smaller title, centred between the back button and the
   * action — matching the mockups' pushed screens. Tab roots use the default
   * large left-aligned title.
   */
  compact?: boolean;
};

/** Screen header: large title for tab roots, centred compact title for sub-screens. */
export function ScreenHeader({ title, subtitle, onBack, action, compact }: Props) {
  const colors = useThemeColors();

  const backButton = onBack ? (
    <PressableScale onPress={onBack} haptic className="w-10 h-10 -ml-2 items-center justify-center rounded-full">
      <IconSymbol name="chevron-left" size={26} color={colors.text} />
    </PressableScale>
  ) : null;

  const actionButton = action ? (
    <PressableScale
      onPress={action.onPress}
      haptic
      className="flex-row items-center px-3 h-10 -mr-2 rounded-full"
    >
      {action.icon ? <IconSymbol name={action.icon} size={20} color={colors.accent} /> : null}
      {action.label ? (
        <AppText variant="callout" color="text-accent" className={action.icon ? 'ml-1.5' : ''}>
          {action.label}
        </AppText>
      ) : null}
    </PressableScale>
  ) : null;

  if (compact) {
    return (
      <View className="flex-row items-center px-screen pb-3">
        <View className="w-10">{backButton}</View>
        <View className="flex-1 items-center">
          <AppText variant="title3" numberOfLines={1}>
            {title}
          </AppText>
          {subtitle ? (
            <AppText variant="caption" color="text-textMuted" numberOfLines={1}>
              {subtitle}
            </AppText>
          ) : null}
        </View>
        {/* Mirrors the back button's width so the title stays optically centred. */}
        <View className="w-10 items-end">{actionButton}</View>
      </View>
    );
  }

  return (
    <View className="flex-row items-end px-screen pt-1 pb-4">
      <View className="flex-1">
        <AppText variant="title1" numberOfLines={1}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="footnote" color="text-textMuted" className="mt-1">
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {actionButton}
    </View>
  );
}
