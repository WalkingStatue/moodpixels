import { useSyncExternalStore } from 'react';

/**
 * The accent colour the app is currently painted with.
 *
 * Held in a module-level store rather than React context so `lib/theme.ts` can
 * read it without importing from `components/` — AppearanceProvider already
 * imports `themeCssVars` from there, and a context would close that loop into
 * a cycle.
 *
 * `null` means "use the palette's own accent", which is what every consumer
 * outside the provider gets.
 */

let accentBase: string | null = null;
const listeners = new Set<() => void>();

export function getAccentBase(): string | null {
  return accentBase;
}

export function setAccentBase(hex: string | null): void {
  if (accentBase === hex) return;
  accentBase = hex;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Re-renders the caller whenever the accent changes. */
export function useAccentBase(): string | null {
  return useSyncExternalStore(subscribe, getAccentBase, getAccentBase);
}

/** Reset the store. Tests only. */
export function __resetAccentBase(): void {
  accentBase = null;
  listeners.clear();
}
