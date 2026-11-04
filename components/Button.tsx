import { View, ActivityIndicator } from 'react-native';
import { AppText } from './AppText';
import { PressableScale } from './PressableScale';
import { IconSymbol, IconName } from './IconSymbol';
import { useThemeColors } from '../lib/theme';

type Variant = 'primary' | 'secondary' | 'ghost' | 'destructive' | 'destructiveFilled';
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
  adaptiveHeight?: boolean;
};

const CONTAINER: Record<Variant, string> = {
  primary: 'bg-accent',
  secondary: 'bg-surface border border-border',
  ghost: 'bg-transparent',
  destructive: 'bg-transparent',
  destructiveFilled: 'bg-danger',
};

const LABEL: Record<Variant, string> = {
  primary: 'text-accentContrast',
  secondary: 'text-text',
  ghost: 'text-accent',
  destructive: 'text-danger',
  destructiveFilled: 'text-accentContrast',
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
  adaptiveHeight = false,
}: Props) {
  const colors = useThemeColors();

  const iconColor =
    variant === 'primary' || variant === 'destructiveFilled'
      ? colors.accentContrast
      : variant === 'destructive'
        ? colors.danger
        : variant === 'ghost'
          ? colors.accent
          : colors.text;

  const height = adaptiveHeight
    ? size === 'lg' ? 'min-h-14 py-3' : 'min-h-12 py-3'
    : size === 'lg' ? 'h-14' : 'h-12';

  return (
    <PressableScale
      onPress={onPress}
      haptic
      disabled={disabled || loading}
      className={`${CONTAINER[variant]} ${height} ${fullWidth ? 'w-full' : ''} ${
        disabled ? 'opacity-40' : ''
      } rounded-xl px-6 flex-row items-center justify-center`}
    >
      {loading ? (
        <ActivityIndicator color={iconColor} />
      ) : (
        <View className={`flex-row items-center justify-center ${adaptiveHeight ? 'shrink' : ''}`}>
          {leftIcon ? (
            <View className="mr-2">
              <IconSymbol name={leftIcon} size={18} color={iconColor} />
            </View>
          ) : null}
          <AppText variant="callout" color={LABEL[variant]} className={adaptiveHeight ? 'shrink' : undefined}>
            {title}
          </AppText>
        </View>
      )}
    </PressableScale>
  );
}
