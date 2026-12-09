import { View } from 'react-native';
import { AppText } from './AppText';
import { IconSymbol, IconName } from './IconSymbol';
import { useThemeColors } from '../lib/theme';

type Props = {
  label: string;
  value: number;
  icon: IconName;
};

export function StatTile({ label, value, icon }: Props) {
  const colors = useThemeColors();

  return (
    <View className="flex-1 px-2 py-1 items-start">
      <View className="w-7 h-7 rounded-md items-center justify-center mb-1 bg-accentSoft">
        <IconSymbol name={icon} size={20} color={colors.accent} />
      </View>
      <AppText variant="title1">{value}</AppText>
      <AppText variant="label" color="text-textMuted" className="mt-1">
        {label}
      </AppText>
    </View>
  );
}
