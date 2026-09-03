import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance, View } from 'react-native';
import { useColorScheme, vars } from 'nativewind';
import { themeCssVars } from '../lib/theme';
import { setAccentBase, useAccentBase } from '../lib/accent';
import { moodColors } from './MoodFace';
import type { EmotionName } from './MoodFace';
import {
  DEFAULT_AVATAR_EMOTION,
  loadAvatarEmotion,
  saveAvatarEmotion,
} from '../lib/profile';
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
  /**
   * The profile face. Lives here rather than in the screen that edits it
   * because it also sets the app's accent colour, so a change has to reach
   * every screen at once.
   */
  avatar: EmotionName;
  setAvatar: (next: EmotionName) => void;
  /** False until the stored preferences have been read and applied. */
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
  const [avatar, setAvatarState] = useState<EmotionName>(DEFAULT_AVATAR_EMOTION);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    Promise.all([AsyncStorage.getItem(THEME_KEY), loadAvatarEmotion()])
      .then(([storedTheme, storedAvatar]) => {
        if (cancelled) return;
        const parsed = parseThemePreference(storedTheme);
        setPreferenceState(parsed);
        setColorScheme(parsed);
        setAvatarState(storedAvatar);
        setAccentBase(moodColors[storedAvatar]);
      })
      .catch((e) => {
        // A failed read is not worth blocking launch over: fall through to
        // following the system with the built-in accent, which is the default
        // anyway.
        console.error('Could not read the appearance preferences', e);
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

  const setAvatar = useCallback((next: EmotionName) => {
    setAvatarState(next);
    // Pushed into the accent store immediately, so every screen repaints on
    // this render rather than on the next launch.
    setAccentBase(moodColors[next]);
    saveAvatarEmotion(next).catch((e) => {
      // The change is already applied; only its persistence failed.
      console.error('Could not save the profile face', e);
    });
  }, []);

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
    () => ({ preference, scheme, setPreference, avatar, setAvatar, ready }),
    [preference, scheme, setPreference, avatar, setAvatar, ready],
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

/**
 * Supplies the design tokens as CSS variables, from React state.
 *
 * `global/global.css` declares the same tokens (`:root` light, `.dark:root`
 * dark) and that remains the first-paint default — but it cannot be the only
 * mechanism. NativeWind re-resolves variables when `.dark:root` STARTS
 * applying and not when it stops, so switching dark -> light left `--text` at
 * its near-white dark value over an already-light background until the app was
 * reloaded. Light -> dark looked fine, which is why it survived review.
 *
 * Variables passed as a prop re-resolve in both directions. Mount this above
 * everything that renders themed UI — including ToastProvider, whose toast is
 * a sibling of the screens rather than a child of one.
 */
export function ThemeVarsRoot({ children }: { children: React.ReactNode }) {
  const { scheme } = useAppearance();
  const accentBase = useAccentBase();
  return (
    <View style={vars(themeCssVars(scheme, accentBase))} className="flex-1 bg-background">
      {children}
    </View>
  );
}
