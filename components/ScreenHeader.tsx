import { View } from 'react-native';
import { AppText } from './AppText';
import { PressableScale } from './PressableScale';
import { IconSymbol, IconName } from './IconSymbol';
import { useThemeColors } from '../lib/theme';

type Action = {
  icon?: IconName;
  /** Visible text, rendered beside the icon when both are given. */
  label?: string;
  /**
   * Spoken name. Required in practice for an icon-only action, which would
   * otherwise announce nothing; falls back to `label`, then the icon name.
   */
  a11yLabel?: string;
  onPress: () => void;
};

type Props = {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  action?: Action;
  /**
   * A second action, rendered to the LEFT of `action`.
   *
   * Icon-only and always labelled for a screen reader — two adjacent glyphs
   * are indistinguishable to one otherwise. Only honoured on the large header;
   * the compact one reserves a single back-button width to keep its title
   * optically centred, and a second button there would knock it off.
   */
  secondaryAction?: Action;
  /**
   * Sub-screen style: smaller title, centred between the back button and the
   * action — matching the mockups' pushed screens. Tab roots use the default
   * large left-aligned title.
   */
  compact?: boolean;
};

/** Screen header: large title for tab roots, centred compact title for sub-screens. */
export function ScreenHeader({
  title,
  subtitle,
  onBack,
  action,
  secondaryAction,
  compact,
}: Props) {
  const colors = useThemeColors();

  const backButton = onBack ? (
    <PressableScale onPress={onBack} haptic accessibilityRole="button" accessibilityLabel="Go back" className="w-12 h-12 -ml-2 items-center justify-center rounded-full">
      <IconSymbol name="chevron-left" size={26} color={colors.text} />
    </PressableScale>
  ) : null;

  const renderAction = (item: Action, isLast: boolean) => (
    <PressableScale
      onPress={item.onPress}
      haptic
      accessibilityRole="button"
      // Falls back to the icon name so an icon-only button is never silent.
      accessibilityLabel={item.a11yLabel ?? item.label ?? item.icon}
      className={`flex-row items-center justify-center min-w-12 min-h-12 px-3 rounded-lg ${isLast ? '-mr-2' : ''}`}
    >
      {item.icon ? <IconSymbol name={item.icon} size={20} color={colors.accent} /> : null}
      {item.label ? (
        <AppText variant="callout" color="text-accent" className={item.icon ? 'ml-1.5' : ''}>
          {item.label}
        </AppText>
      ) : null}
    </PressableScale>
  );

  const actionButton = action ? renderAction(action, true) : null;

  if (compact) {
    return (
      <View className="flex-row items-center px-screen pb-2 mb-3 border-b border-border">
        <View className="w-12">{backButton}</View>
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
        <View className="w-12 items-end">{actionButton}</View>
      </View>
    );
  }

  return (
    <View className="flex-row items-center mx-screen pt-2 pb-3 mb-4 border-b border-borderStrong">
      <View className="flex-1">
        <AppText variant="title1" accessibilityRole="header">
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="footnote" color="text-textMuted" className="mt-1">
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {secondaryAction ? renderAction(secondaryAction, false) : null}
      {actionButton}
    </View>
  );
}
