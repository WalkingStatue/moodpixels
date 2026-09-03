import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance } from 'react-native';
import { useColorScheme } from 'nativewind';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  DEFAULT_THEME_PREFERENCE,
  THEME_KEY,
  parseThemePreference,
  resolveScheme,
  type ResolvedScheme,
  type ThemePreference,
} from '../lib/appearance';

type AppearanceContextValue = {
  /** What the user chose. */
  preference: ThemePreference;
  /** What is actually on screen right now. */
  scheme: ResolvedScheme;
  setPreference: (next: ThemePreference) => void;
  /** False until the stored preference has been read and applied. */
  ready: boolean;
};

const AppearanceContext = createContext<AppearanceContextValue | null>(null);

/**
 * Owns the light/dark choice and pushes it into NativeWind.
 *
 * `tailwind.config.js` uses `darkMode: 'class'`, so NativeWind's colour-scheme
 * state — not `prefers-color-scheme` — decides whether the `dark:` variant and
 * the `.dark:root` token block apply. `setColorScheme` is therefore the only
 * thing that actually changes what is rendered; AsyncStorage just remembers it
 * for the next launch.
 *
 * Mount this ABOVE anything that reads theme colours (Toast, the tab bar, every
 * screen), and hold the splash screen until `ready` — applying the preference
 * after first paint is what produces a light flash on a dark-pinned install.
 */
export function AppearanceProvider({ children }: { children: React.ReactNode }) {
  const { colorScheme, setColorScheme } = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>(DEFAULT_THEME_PREFERENCE);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    AsyncStorage.getItem(THEME_KEY)
      .then((stored) => {
        if (cancelled) return;
        const parsed = parseThemePreference(stored);
        setPreferenceState(parsed);
        setColorScheme(parsed);
      })
      .catch((e) => {
        // A failed read is not worth blocking launch over: fall through to
        // following the system, which is the default anyway.
        console.error('Could not read the appearance preference', e);
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });

    return () => {
      cancelled = true;
    };
  }, [setColorScheme]);

  const setPreference = useCallback(
    (next: ThemePreference) => {
      setPreferenceState(next);
      setColorScheme(next);
      AsyncStorage.setItem(THEME_KEY, next).catch((e) => {
        // The change is already applied; only its persistence failed.
        console.error('Could not save the appearance preference', e);
      });
    },
    [setColorScheme],
  );

  /*
   * NativeWind reports the RESOLVED scheme, which is what the palette needs.
   * `Appearance.getColorScheme()` is the fallback for the first render, before
   * NativeWind has settled.
   */
  const scheme: ResolvedScheme = useMemo(() => {
    if (colorScheme === 'dark' || colorScheme === 'light') return colorScheme;
    return resolveScheme(preference, Appearance.getColorScheme() as ResolvedScheme | null);
  }, [colorScheme, preference]);

  const value = useMemo(
    () => ({ preference, scheme, setPreference, ready }),
    [preference, scheme, setPreference, ready],
  );

  return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>;
}

/**
 * Read or change the appearance preference.
 *
 * Throws outside the provider rather than silently defaulting — a screen that
 * renders without it would look right in light mode and be wrong in dark, which
 * is the hardest kind of bug to notice.
 */
export function useAppearance(): AppearanceContextValue {
  const value = useContext(AppearanceContext);
  if (!value) throw new Error('useAppearance must be used inside an AppearanceProvider');
  return value;
}
