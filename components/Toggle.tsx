import { Switch } from 'react-native';
import { useThemeColors } from '../lib/theme';

type Props = {
  value: boolean;
  onValueChange: (v: boolean) => void;
  disabled?: boolean;
};

/** Themed switch (accent track when on). */
export function Toggle({ value, onValueChange, disabled }: Props) {
  const colors = useThemeColors();
  return (
    <Switch
      value={value}
      onValueChange={onValueChange}
      disabled={disabled}
      trackColor={{ true: colors.accent, false: colors.border }}
      thumbColor={colors.surface}
      ios_backgroundColor={colors.border}
    />
  );
}
