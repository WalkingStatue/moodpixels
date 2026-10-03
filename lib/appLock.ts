/**
 * App-lock policy.
 *
 * The lock used to re-prompt on *every* `background → active` transition, which
 * meant the share sheet and the document picker — both of which background the
 * app by design — charged a biometric prompt on the way back. Exporting a
 * backup was punished by the feature meant to protect it.
 *
 * Two rules fix that without weakening the lock:
 *
 *  1. An **external flow** the app itself started (share, pick a file) does not
 *     count as leaving the app. Call sites declare these via `runExternalFlow`.
 *  2. A **grace window** covers the incidental case — glancing at a
 *     notification, switching apps for a moment. Long enough to be humane,
 *     short enough that a phone left on a table locks.
 *
 * The decision itself is a pure function so the policy is testable; only the
 * external-flow flag is module state, because the call sites that set it are
 * nowhere near the `AppState` listener that reads it.
 */

export const APP_LOCK_KEY = 'moodpixels_app_lock';

/** Resolve startup without leaving the loading screen on a rejected native call. */
export async function initializeAppLock({
  readLock,
  authenticate,
  releasePrivacy,
  reportError,
}: {
  readLock: () => Promise<string | null>;
  authenticate: () => Promise<boolean>;
  releasePrivacy: () => Promise<void>;
  reportError: (message: string, error: unknown) => void;
}): Promise<boolean> {
  try {
    if (await readLock() === 'true') return await authenticate();
    try {
      await releasePrivacy();
    } catch (error) {
      // Lock is explicitly off. A disappearing Android activity can reject
      // this cleanup; failing to REMOVE protection cannot expose locked data.
      reportError('Could not release screen privacy while App Lock is off', error);
    }
    return true;
  } catch (error) {
    // An unreadable preference or failed protection/authentication must not
    // unlock a journal whose lock policy is unknown or enabled.
    reportError('Could not initialize App Lock', error);
    return false;
  }
}

/** How long the app may sit in the background before the lock re-arms. */
export const LOCK_GRACE_MS = 20_000;

/**
 * How long an external flow keeps suppressing the lock after it resolves.
 *
 * `AppState` reports `active` a beat *after* the share sheet's promise settles,
 * so without a trailing hold the flag would already be clear when the listener
 * runs and the prompt would appear anyway.
 */
export const EXTERNAL_FLOW_TRAILING_MS = 2_000;

let externalFlowDepth = 0;
let externalFlowEndedAt = 0;

/**
 * Whether the app is in (or has just returned from) a flow it launched itself.
 * Nested flows are counted, so an import that shares a result stays covered.
 */
export function isExternalFlowActive(now: number = Date.now()): boolean {
  if (externalFlowDepth > 0) return true;
  return externalFlowEndedAt > 0 && now - externalFlowEndedAt < EXTERNAL_FLOW_TRAILING_MS;
}

/**
 * Run an operation that hands control to another app, exempting the round trip
 * from the lock.
 *
 * The flag is cleared in a `finally`, so a thrown or cancelled flow cannot
 * leave the lock permanently suppressed.
 */
export async function runExternalFlow<T>(fn: () => Promise<T>): Promise<T> {
  externalFlowDepth += 1;
  try {
    return await fn();
  } finally {
    externalFlowDepth -= 1;
    if (externalFlowDepth <= 0) {
      externalFlowDepth = 0;
      externalFlowEndedAt = Date.now();
    }
  }
}

/** Reset the module flag. Tests only. */
export function __resetExternalFlow(): void {
  externalFlowDepth = 0;
  externalFlowEndedAt = 0;
}

export type RelockReason =
  /** Re-arm the lock and prompt. */
  | 'relock'
  /** Away too briefly to be worth a prompt. */
  | 'grace'
  /** The app sent the user to another app on purpose. */
  | 'external'
  /** Never actually backgrounded, so there is nothing to decide. */
  | 'not-backgrounded';

/**
 * Whether returning to the foreground should re-prompt for authentication.
 *
 * @param backgroundedAt When the app last went to background, or `null` if it
 *   has not — a transition through `inactive` alone (an incoming call banner, the
 *   iOS app switcher preview) must not be treated as leaving.
 */
export function relockDecision({
  backgroundedAt,
  now = Date.now(),
  externalFlowActive = isExternalFlowActive(now),
  graceMs = LOCK_GRACE_MS,
}: {
  backgroundedAt: number | null;
  now?: number;
  externalFlowActive?: boolean;
  graceMs?: number;
}): RelockReason {
  if (backgroundedAt === null) return 'not-backgrounded';
  if (externalFlowActive) return 'external';
  // A clock that moved backwards (timezone change, NTP correction) reads as a
  // negative elapsed time; treat it as "away long enough" and prompt, since
  // failing safe here costs one prompt and failing open costs the lock.
  const elapsed = now - backgroundedAt;
  if (elapsed >= 0 && elapsed < graceMs) return 'grace';
  return 'relock';
}
