import type { ColorValue } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import { useThemeColors } from '../lib/theme';

export type IconName = React.ComponentProps<typeof Feather>['name'];

type Props = {
  name: IconName;
  size?: number;
  /** Overrides the default themed text color. */
  color?: ColorValue;
};

/**
 * Single choke point for icons (Feather line set) so the whole app can swap
 * icon libraries in one place. Defaults to the themed text color.
 */
export function IconSymbol({ name, size = 22, color }: Props) {
  const colors = useThemeColors();
  return <Feather name={name} size={size} style={{ color: color ?? colors.text }} />;
}
