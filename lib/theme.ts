import { useColorScheme } from 'nativewind';
import { contrastRatio, hexToRgb, preferredTextOn, withLightness } from './color';
import { useThemeState } from './themeStore';

/**
 * Resolved palette for JS consumers that need color VALUES (not classNames):
 * charts (react-native-svg), the tab bar, StatusBar, SVG gradients.
 *
 * This is also the SOURCE of the CSS variables at runtime: `themeCssVars()`
 * converts it to the `R G B` triplets `global/global.css` declares, and
 * app/_layout.tsx injects the active scheme's set via NativeWind's `vars()`.
 * The stylesheet's own `:root` / `.dark:root` blocks remain as the first-paint
 * default, so the two must still agree — `__tests__/theme.test.ts` asserts it
 * rather than trusting this comment.
 *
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
 * How the accent is derived from a mood colour.
 *
 * The user's chosen profile face sets the app's accent, but a mood's raw hex
 * cannot BE the accent: those colours are picked to look good as a filled grid
 * cell, not behind a label. Pale ones (yellow, light cyan) would give
 * unreadable buttons.
 *
 * So only the HUE is taken, and lightness is forced to a value that works for
 * the scheme. These numbers were chosen by measuring every one of the 27 mood
 * colours — `__tests__/accent.test.ts` asserts all of them clear WCAG AA
 * (4.5:1) both against the surface behind them and against their own label.
 */
const ACCENT = {
  light: { lightness: 28, softLightness: 92, badgeTextLightness: 25 },
  dark: { lightness: 68, softLightness: 18, badgeTextLightness: 78 },
} as const;

/** Floor the saturation so a washed-out mood still reads as a colour, not grey. */
const ACCENT_MIN_SATURATION = 38;

/** The tokens an accent choice replaces. Everything else stays neutral. */
export type AccentTokens = Pick<
  ThemeColors,
  'accent' | 'accentSoft' | 'accentContrast' | 'badgeBg' | 'badgeText'
>;

/**
 * Build the accent tokens from one mood colour.
 *
 * `accentSoft` is derived from the ORIGINAL mood hex at a forced lightness,
 * not from the darkened accent. The old approach mixed 14% of a dark (L=28)
 * accent into the background, which desaturated the tint into a warm grey
 * rather than a pale hue — see TODO.md D10.
 */
export function deriveAccent(baseHex: string, scheme: ColorScheme): AccentTokens {
  const config = ACCENT[scheme];
  const accent = withLightness(baseHex, config.lightness, ACCENT_MIN_SATURATION);
  const soft = withLightness(baseHex, config.softLightness, 30);

  return {
    accent,
    accentSoft: soft,
    accentContrast: preferredTextOn(accent),
    badgeBg: soft,
    badgeText: withLightness(baseHex, config.badgeTextLightness, 40),
  };
}

/**
 * The palette for a scheme, with the accent replaced when the user has chosen
 * one. `accentBase` is a mood colour (see components/MoodFace/moodColors.ts);
 * `null` keeps the built-in teal.
 */
export function resolveTheme(scheme: ColorScheme, accentBase: string | null): ThemeColors {
  const base = palette[scheme];
  if (!accentBase) return base;
  return { ...base, ...deriveAccent(accentBase, scheme) };
}

/** Re-exported so tests and callers can measure what they build. */
export { contrastRatio };

/** `surfaceSunken` -> `--surface-sunken`, matching global/global.css. */
function cssVarName(key: string): string {
  return `--${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;
}

/**
 * The palette as CSS custom properties, for NativeWind's `vars()`.
 *
 * Injected at the root of the tree in app/_layout.tsx so the tokens come from
 * React state rather than from the stylesheet's cascade.
 *
 * This is not a nicety. With the dark tokens declared under `.dark:root`,
 * NativeWind re-resolves them when that rule STARTS applying but not when it
 * stops: switching dark -> light left `--text` at its near-white dark value
 * over an already-light background, until the app was reloaded. Values that
 * arrive as props re-resolve in both directions.
 *
 * Triplets, not hex, because tailwind.config.js reads them as
 * `rgb(var(--x) / <alpha-value>)` to keep opacity utilities working.
 */
export function themeCssVars(
  scheme: ColorScheme,
  accentBase: string | null = null,
): Record<string, string> {
  const colors = resolveTheme(scheme, accentBase);
  const out: Record<string, string> = {};
  for (const [key, hex] of Object.entries(colors)) {
    const [r, g, b] = hexToRgb(hex);
    out[cssVarName(key)] = `${r} ${g} ${b}`;
  }
  return out;
}

/**
 * The scheme currently on screen.
 *
 * Prefers `lib/themeStore.ts`, which AppearanceProvider derives from its own
 * state, and falls back to NativeWind only outside the provider (or before it
 * has resolved the stored preference). NativeWind's value cannot be trusted on
 * its own — see the note in themeStore.ts — and mixing the two is what left
 * half the app in one theme and half in the other.
 *
 * Safe in any component: a store read cannot throw the way a context read can.
 */
export function useResolvedScheme(): ColorScheme {
  const { scheme } = useThemeState();
  const { colorScheme } = useColorScheme();
  if (scheme) return scheme;
  return colorScheme === 'dark' ? 'dark' : 'light';
}

/** Returns the resolved color palette for the active scheme. */
export function useThemeColors(): ThemeColors {
  const scheme = useResolvedScheme();
  const { accentBase } = useThemeState();
  return resolveTheme(scheme, accentBase);
}
