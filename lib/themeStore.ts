import { useSyncExternalStore } from 'react';

/**
 * The active theme: which scheme is on screen, and the accent chosen for it.
 *
 * A module-level store, for two reasons.
 *
 * 1. `lib/theme.ts` has to read it, and `components/AppearanceProvider.tsx`
 *    imports from `lib/theme.ts` — a React context would close that into a
 *    cycle.
 * 2. It has to be the SINGLE source of the scheme. NativeWind's own
 *    `useColorScheme()` is not usable for this: `setColorScheme()` never
 *    updates NativeWind's internal observable directly (outside tests), it
 *    only calls `Appearance.setColorScheme()` and waits for the OS to echo the
 *    change back through a listener that is itself gated on
 *    `AppState.currentState === 'active'`. When that echo does not arrive,
 *    NativeWind keeps reporting the previous scheme — and every consumer that
 *    trusted it rendered half a theme.
 *
 * AppearanceProvider owns the write side and derives the scheme from its own
 * state instead. Anything rendered outside the provider falls back to
 * NativeWind, which is correct for the system-following default.
 */

export type StoreScheme = 'light' | 'dark';

export type ThemeState = {
  /** `null` until AppearanceProvider has resolved the stored preference. */
  scheme: StoreScheme | null;
  /** Mood colour the accent is derived from; `null` keeps the built-in teal. */
  accentBase: string | null;
};

let state: ThemeState = { scheme: null, accentBase: null };
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

export function getThemeState(): ThemeState {
  return state;
}

export function setScheme(scheme: StoreScheme): void {
  if (state.scheme === scheme) return;
  state = { ...state, scheme };
  emit();
}

export function setAccentBase(accentBase: string | null): void {
  if (state.accentBase === accentBase) return;
  state = { ...state, accentBase };
  emit();
}

export function getAccentBase(): string | null {
  return state.accentBase;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Re-renders the caller whenever the theme changes.
 *
 * The identity of `state` is stable between writes, which `useSyncExternalStore`
 * requires — it compares snapshots by reference and would loop forever on a
 * fresh object each call.
 */
export function useThemeState(): ThemeState {
  return useSyncExternalStore(subscribe, getThemeState, getThemeState);
}

/** Reset the store. Tests only. */
export function __resetThemeStore(): void {
  state = { scheme: null, accentBase: null };
  listeners.clear();
}
