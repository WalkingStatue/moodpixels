import { View, ViewProps } from 'react-native';
import { useColorScheme } from 'nativewind';
import { useThemeColors } from '../lib/theme';

type Props = ViewProps & {
  className?: string;
  /**
   * Lift the card off the page with a shadow. Reserve it for something that
   * genuinely floats above the content (a profile header, a callout) — when
   * every card is lifted, nothing reads as lifted.
   */
  elevated?: boolean;
  children?: React.ReactNode;
};

/**
 * The primary surface: solid fill, large radius, and by default NO shadow.
 *
 * The seamless look comes from the small step between the page background and
 * the surface, not from a drop shadow. Note that on Android `elevation` — not
 * `shadowOpacity` — is what makes a shadow look heavy, so even the elevated
 * variant keeps it at 1.
 */
export function Card({ className = '', elevated = false, children, ...rest }: Props) {
  const colors = useThemeColors();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  // Dark mode has no background/surface step to speak of, so a card is
  // separated by a hairline instead.
  const hairline = { borderWidth: 1, borderColor: colors.border };

  const lift = {
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  };

  const surfaceStyle = isDark ? hairline : elevated ? lift : undefined;

  return (
    <View className={`bg-surface rounded-card ${className}`} style={surfaceStyle} {...rest}>
      {children}
    </View>
  );
}
