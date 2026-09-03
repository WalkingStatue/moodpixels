import { useColorScheme } from 'nativewind';

/**
 * Resolved palette for JS consumers that need color VALUES (not classNames):
 * charts (react-native-gifted-charts), the tab bar, StatusBar, SVG gradients.
 *
 * Keep these hex values in sync with the CSS variables in global/global.css.
 * Values are plain hex (never pre-alpha'd rgba) so both sides always agree —
 * apply opacity at the point of use instead.
 */
export const palette = {
  light: {
    background: '#F9F6F0',
    surface: '#FFFFFF',
    surfaceSunken: '#F1EEE8',
    surfaceAlt: '#F4F2ED',
    border: '#E8E6E0',
    borderStrong: '#D6D3CB',
    text: '#18181B',
    textMuted: '#71717A',
    textFaint: '#A1A1AA',
    accent: '#1A7F72',
    accentSoft: '#E4F0EE',
    accentContrast: '#FFFFFF',
    danger: '#DC2626',
    dangerSoft: '#FCE9E9',
    success: '#16A34A',
    badgeBg: '#E4F0EE',
    badgeText: '#14675C',
    chartGrid: '#E8E6E0',
    gridEmpty: '#EAE7E1',
    shadow: '#000000',
  },
  dark: {
    background: '#0C0C0E',
    surface: '#18181B',
    surfaceSunken: '#121214',
    surfaceAlt: '#1F1F23',
    border: '#27272A',
    borderStrong: '#3A3A40',
    text: '#F4F4F5',
    textMuted: '#A1A1AA',
    textFaint: '#71717A',
    accent: '#2DD4A8',
    accentSoft: '#12312A',
    accentContrast: '#0C0C0E',
    danger: '#F87171',
    dangerSoft: '#331B1B',
    success: '#4ADE80',
    badgeBg: '#12312A',
    badgeText: '#5EEAC4',
    chartGrid: '#27272A',
    gridEmpty: '#27272A',
    shadow: '#000000',
  },
} as const;

export type ThemeColors = { [K in keyof typeof palette.light]: string };
export type ColorScheme = 'light' | 'dark';

/**
 * Returns the resolved color palette for the active scheme.
 *
 * Reads NativeWind's colour scheme rather than the appearance context, so this
 * works in any component and cannot throw outside a provider. With
 * `darkMode: 'class'` that value already reflects the user's choice —
 * AppearanceProvider pushes the preference into NativeWind via
 * `setColorScheme`, and `system` resolves to the OS scheme there.
 */
export function useThemeColors(): ThemeColors {
  const { colorScheme } = useColorScheme();
  return palette[colorScheme === 'dark' ? 'dark' : 'light'];
}
