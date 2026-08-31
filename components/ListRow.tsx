import { View, Text } from 'react-native';
import { PressableScale } from './PressableScale';
import { IconSymbol, IconName } from './IconSymbol';
import { useThemeColors } from '../lib/theme';

type Props = {
  icon?: IconName;
  label: string;
  sublabel?: string;
  trailing?: React.ReactNode;
  showChevron?: boolean;
  onPress?: () => void;
  destructive?: boolean;
  /** Omit the bottom divider (use on the last row of a grouped Card). */
  last?: boolean;
};

/** System-style settings row: leading icon tile, label/sublabel, trailing + chevron. */
export function ListRow({
  icon,
  label,
  sublabel,
  trailing,
  showChevron = true,
  onPress,
  destructive = false,
  last = false,
}: Props) {
  const colors = useThemeColors();

  const content = (
    <View className={`flex-row items-center px-4 py-3.5 ${last ? '' : 'border-b border-border'}`}>
      {icon ? (
        <View className="w-9 h-9 rounded-md bg-surfaceAlt items-center justify-center mr-3">
          <IconSymbol name={icon} size={18} color={destructive ? colors.danger : colors.accent} />
        </View>
      ) : null}
      <View className="flex-1">
        <Text className={`text-body font-medium ${destructive ? 'text-danger' : 'text-text'}`}>{label}</Text>
        {sublabel ? <Text className="text-caption text-textMuted mt-0.5">{sublabel}</Text> : null}
      </View>
      {trailing ? <View className="ml-2">{trailing}</View> : null}
      {showChevron && onPress ? (
        <View className="ml-1">
          <IconSymbol name="chevron-right" size={18} color={colors.textFaint} />
        </View>
      ) : null}
    </View>
  );

  if (onPress) {
    return (
      <PressableScale onPress={onPress} haptic activeScale={0.99}>
        {content}
      </PressableScale>
    );
  }
  return content;
}
