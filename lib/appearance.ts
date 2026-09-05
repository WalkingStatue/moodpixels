/**
 * Appearance preference: follow the system, or pin light/dark.
 *
 * MoodPixels previously followed the system only, with `darkMode: 'media'` in
 * `tailwind.config.js` — the OS media query was the single source of truth and
 * there was nothing to override it. Adding a manual choice means moving Tailwind
 * to `darkMode: 'class'` so NativeWind's own colour-scheme state drives the
 * `dark:` variant (and the `.dark:root` token block in `global/global.css`)
 * instead of `prefers-color-scheme`.
 *
 * NativeWind does not persist the choice across launches, so it is mirrored into
 * AsyncStorage here and re-applied before the splash screen hides — otherwise a
 * user who picked dark would see a light flash on every cold start.
 *
 * Pure and storage-free so the resolution rules can be unit-tested; the React
 * wiring lives in components/AppearanceProvider.tsx.
 */

export const THEME_KEY = 'moodpixels_theme_preference';

/** What the user asked for — not necessarily what is on screen. */
export type ThemePreference = 'system' | 'light' | 'dark';

/** What is actually rendered. `system` always resolves to one of these. */
export type ResolvedScheme = 'light' | 'dark';

export const THEME_PREFERENCES: readonly ThemePreference[] = ['system', 'light', 'dark'] as const;

export const DEFAULT_THEME_PREFERENCE: ThemePreference = 'system';

/**
 * Whether a stored value is still a preference this build understands.
 * Anything else (a key from a future version, a corrupted write) falls back to
 * following the system rather than failing.
 */
export function isThemePreference(value: unknown): value is ThemePreference {
  return typeof value === 'string' && (THEME_PREFERENCES as readonly string[]).includes(value);
}

export function parseThemePreference(value: string | null | undefined): ThemePreference {
  return isThemePreference(value) ? value : DEFAULT_THEME_PREFERENCE;
}

/**
 * Resolve a preference against the system scheme.
 *
 * @param systemScheme What the OS reports. `null`/`undefined` means the OS has
 *   not told us yet, which resolves to light — the same assumption the CSS
 *   makes, since `:root` carries the light tokens and the dark block overrides
 *   them.
 */
export function resolveScheme(
  preference: ThemePreference,
  systemScheme: ResolvedScheme | null | undefined,
): ResolvedScheme {
  if (preference === 'light' || preference === 'dark') return preference;
  return systemScheme === 'dark' ? 'dark' : 'light';
}

/** Label for the appearance row in Settings. */
export function themePreferenceLabel(preference: ThemePreference): string {
  switch (preference) {
    case 'light':
      return 'Light';
    case 'dark':
      return 'Dark';
    default:
      return 'Follow system';
  }
}

/** One-line description of what each option does. */
export function themePreferenceDescription(preference: ThemePreference): string {
  switch (preference) {
    case 'light':
      return 'Always light, whatever your device is set to';
    case 'dark':
      return 'Always dark, whatever your device is set to';
    default:
      return 'Match your device’s light or dark setting';
  }
}
