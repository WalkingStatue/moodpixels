import type { OnboardingDestination } from '../components/OnboardingScreen';

/** Explicit onboarding choices override any initial deep link. */
export function onboardingTarget(destination: OnboardingDestination, date: string): string {
  if (destination === 'entry') return `/day/${date}?onboarding=1`;
  if (destination === 'backup') return '/settings/backup';
  return '/';
}

/** Called only after the entry transaction commits. */
export function afterEntrySave(onboarding: string | string[] | undefined): string | null {
  return onboarding === '1' ? '/settings/reminder?onboarding=1' : null;
}

/** The first tap wins until persisted; a failed write permits a retry. */
export function createOnboardingChoiceHandler(write: (state: string) => Promise<void>) {
  let inFlight = false;
  return async (destination: OnboardingDestination, date: string): Promise<string | null> => {
    if (inFlight) return null;
    inFlight = true;
    const state = `handoff:${destination}:${date}`;
    try {
      await write(state);
      return state;
    } catch (error) {
      inFlight = false;
      throw error;
    }
  };
}

export function parseOnboardingHandoff(state: string | null): { destination: OnboardingDestination; date: string } | null {
  const match = /^handoff:(home|entry|backup):(\d{4}-\d{2}-\d{2})$/.exec(state ?? '');
  return match ? { destination: match[1] as OnboardingDestination, date: match[2] } : null;
}

export function hasReachedOnboardingTarget(destination: OnboardingDestination, date: string, pathname: string, onboarding: string | string[] | undefined): boolean {
  const expected = destination === 'entry' ? `/day/${date}` : destination === 'backup' ? '/settings/backup' : '/';
  return pathname === expected && (destination !== 'entry' || onboarding === '1');
}
