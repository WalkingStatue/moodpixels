import { View, Text } from 'react-native';
import { PressableScale } from './PressableScale';
import { IconSymbol, IconName } from './IconSymbol';
import { useThemeColors } from '../lib/theme';

type Action = { icon?: IconName; label?: string; onPress: () => void };

type Props = {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  action?: Action;
  /** Use the smaller title (title2) — good for sub-screens with a back button. */
  compact?: boolean;
};

/** Large-title screen header with optional back button and a right action. */
export function ScreenHeader({ title, subtitle, onBack, action, compact }: Props) {
  const colors = useThemeColors();
  return (
    <View className="flex-row items-center px-screen pt-2 pb-3">
      {onBack ? (
        <PressableScale onPress={onBack} haptic className="mr-1.5 -ml-1 p-1 rounded-full">
          <IconSymbol name="chevron-left" size={26} color={colors.text} />
        </PressableScale>
      ) : null}

      <View className="flex-1">
        <Text className={`${compact ? 'text-title2' : 'text-title1'} font-bold text-text`} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? <Text className="text-footnote text-textMuted mt-0.5">{subtitle}</Text> : null}
      </View>

      {action ? (
        <PressableScale
          onPress={action.onPress}
          haptic
          className="flex-row items-center px-3 py-2 rounded-full"
        >
          {action.icon ? <IconSymbol name={action.icon} size={20} color={colors.accent} /> : null}
          {action.label ? (
            <Text className={`text-callout font-semibold text-accent ${action.icon ? 'ml-1.5' : ''}`}>
              {action.label}
            </Text>
          ) : null}
        </PressableScale>
      ) : null}
    </View>
  );
}
