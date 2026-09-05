import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance, View } from 'react-native';
import { useColorScheme, vars } from 'nativewind';
import { themeCssVars } from '../lib/theme';
import { setAccentBase, setScheme, useThemeState } from '../lib/themeStore';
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
  const { setColorScheme } = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>(DEFAULT_THEME_PREFERENCE);
  /**
   * The OS scheme, tracked with our OWN listener.
   *
   * NativeWind's `useColorScheme()` is deliberately not used to derive the
   * scheme: `setColorScheme()` does not update its observable directly, it
   * calls `Appearance.setColorScheme()` and waits for the OS to echo back
   * through a listener gated on `AppState.currentState === 'active'`. When
   * that echo does not arrive, NativeWind keeps reporting the old scheme.
   * Reading `preference` — which is ours, and synchronous — makes an explicit
   * light/dark choice take effect immediately and in both directions.
   */
  const [systemScheme, setSystemScheme] = useState<ResolvedScheme>(
    () => (Appearance.getColorScheme() === 'dark' ? 'dark' : 'light'),
  );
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

  useEffect(() => {
    const subscription = Appearance.addChangeListener(({ colorScheme: next }) => {
      setSystemScheme(next === 'dark' ? 'dark' : 'light');
    });
    return () => subscription.remove();
  }, []);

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

  /**
   * What is actually on screen: the user's choice, resolved against the OS.
   *
   * Derived from our own state, so it is correct on the render in which the
   * preference changes rather than whenever NativeWind catches up.
   */
  const scheme: ResolvedScheme = useMemo(
    () => resolveScheme(preference, systemScheme),
    [preference, systemScheme],
  );

  /*
   * Published so lib/theme.ts can read it without a context, which would be a
   * cycle. This is what makes useThemeColors() and the CSS variables agree —
   * they now come from the same value, rather than each asking NativeWind
   * separately and getting different answers mid-transition.
   */
  useEffect(() => {
    setScheme(scheme);
  }, [scheme]);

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
 * This is the ONLY mechanism that themes the app. `global/global.css` carries
 * the light tokens on `:root` purely as a first-paint default, and no longer
 * declares a dark block at all — a second, stylesheet-driven path resolved on
 * NativeWind's colour scheme while these resolve on ours, and when the two
 * disagreed mid-transition the app rendered half of each theme: light cards
 * with near-white dark-mode text on them.
 *
 * Element-level variables win: the interop merges its own over the inherited
 * ones (`Object.assign({}, inherited, own)` in native-interop.js), so these
 * override anything from `:root`.
 *
 * Mount this above everything that renders themed UI — including
 * ToastProvider, whose toast is a sibling of the screens rather than a child
 * of one.
 */
export function ThemeVarsRoot({ children }: { children: React.ReactNode }) {
  const { scheme } = useAppearance();
  const { accentBase } = useThemeState();
  return (
    <View style={vars(themeCssVars(scheme, accentBase))} className="flex-1 bg-background">
      {children}
    </View>
  );
}
