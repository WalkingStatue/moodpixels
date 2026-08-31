import { useColorScheme } from 'nativewind';

/**
 * Resolved palette for JS consumers that need color VALUES (not classNames):
 * charts (react-native-gifted-charts), the tab bar, StatusBar, gradients, glass.
 *
 * Keep these hex values in sync with the CSS variables in global/global.css —
 * this file is the single source of truth for the JS side.
 */
export const palette = {
  light: {
    background: '#F9F6F0',
    surface: '#FFFFFF',
    surfaceAlt: '#F4F4F5',
    border: '#E4E4E7',
    text: '#18181B',
    textMuted: '#71717A',
    textFaint: '#A1A1AA',
    accent: '#208AEF',
    accentContrast: '#FFFFFF',
    danger: '#DC2626',
    success: '#16A34A',
    gridEmpty: '#E4E4E7',
  },
  dark: {
    background: '#0C0C0E',
    surface: '#18181B',
    surfaceAlt: '#27272A',
    border: '#27272A',
    text: '#F4F4F5',
    textMuted: '#A1A1AA',
    textFaint: '#71717A',
    accent: '#3898FF',
    accentContrast: '#0C0C0E',
    danger: '#F87171',
    success: '#4ADE80',
    gridEmpty: '#27272A',
  },
} as const;

export type ThemeColors = { [K in keyof typeof palette.light]: string };
export type ColorScheme = 'light' | 'dark';

/** Returns the resolved color palette for the active scheme (follows system). */
export function useThemeColors(): ThemeColors {
  const { colorScheme } = useColorScheme();
  return palette[colorScheme === 'dark' ? 'dark' : 'light'];
}
