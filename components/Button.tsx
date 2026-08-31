import { View, Text, ActivityIndicator } from 'react-native';
import { PressableScale } from './PressableScale';
import { IconSymbol, IconName } from './IconSymbol';
import { useThemeColors } from '../lib/theme';

type Variant = 'primary' | 'secondary' | 'ghost' | 'destructive';
type Size = 'md' | 'lg';

type Props = {
  title: string;
  onPress: () => void;
  variant?: Variant;
  size?: Size;
  leftIcon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
};

const CONTAINER: Record<Variant, string> = {
  primary: 'bg-accent',
  secondary: 'bg-surfaceAlt border border-border',
  ghost: 'bg-transparent',
  destructive: 'bg-transparent',
};

const LABEL: Record<Variant, string> = {
  primary: 'text-accentContrast',
  secondary: 'text-text',
  ghost: 'text-accent',
  destructive: 'text-danger',
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  leftIcon,
  disabled = false,
  loading = false,
  fullWidth = false,
}: Props) {
  const colors = useThemeColors();
  const iconColor =
    variant === 'primary'
      ? colors.accentContrast
      : variant === 'destructive'
        ? colors.danger
        : variant === 'ghost'
          ? colors.accent
          : colors.text;

  const height = size === 'lg' ? 'h-14' : 'h-12';

  return (
    <PressableScale
      onPress={onPress}
      haptic
      disabled={disabled || loading}
      className={`${CONTAINER[variant]} ${height} ${fullWidth ? 'w-full' : ''} ${
        disabled ? 'opacity-40' : ''
      } rounded-md px-5 flex-row items-center justify-center`}
    >
      {loading ? (
        <ActivityIndicator color={iconColor} />
      ) : (
        <View className="flex-row items-center justify-center">
          {leftIcon ? (
            <View className="mr-2">
              <IconSymbol name={leftIcon} size={18} color={iconColor} />
            </View>
          ) : null}
          <Text className={`text-callout font-semibold ${LABEL[variant]}`}>{title}</Text>
        </View>
      )}
    </PressableScale>
  );
}
