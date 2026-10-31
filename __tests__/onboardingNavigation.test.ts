import { onboardingTarget, afterEntrySave } from '../lib/onboardingNavigation';

describe('onboarding handoff', () => {
  it('starts each explicit choice from the journal, independent of an incoming deep link', () => {
    expect(onboardingTarget('home', '2026-10-31')).toEqual('/');
    expect(onboardingTarget('backup', '2026-10-31')).toEqual('/settings/backup');
    expect(onboardingTarget('entry', '2026-10-31')).toEqual('/day/2026-10-31?onboarding=1');
  });
  it('offers the reminder only after a successful onboarding entry save', () => {
    expect(afterEntrySave('1')).toBe('/settings/reminder?onboarding=1');
    expect(afterEntrySave(undefined)).toBeNull();
    expect(afterEntrySave('unexpected')).toBeNull();
  });
});

it('serializes competing choices and permits a retry after a failed write', async () => {
  const { createOnboardingChoiceHandler } = require('../lib/onboardingNavigation');
  let rejectWrite: (error: Error) => void = () => {};
  const write = jest.fn().mockImplementationOnce(() => new Promise((_resolve, reject) => { rejectWrite = reject; })).mockResolvedValue(undefined);
  const choose = createOnboardingChoiceHandler(write);
  const first = choose('entry', '2026-10-31');
  await expect(choose('backup', '2026-10-31')).resolves.toBeNull();
  expect(write).toHaveBeenCalledTimes(1);
  rejectWrite(new Error('failed'));
  await expect(first).rejects.toThrow('failed');
  await expect(choose('backup', '2026-10-31')).resolves.toBe('handoff:backup:2026-10-31');
});

it('acknowledges only the persisted destination after navigation starts', () => {
  const { hasReachedOnboardingTarget } = require('../lib/onboardingNavigation');
  expect(hasReachedOnboardingTarget('entry', '2026-10-31', '/day/2026-10-31', undefined)).toBe(false);
  expect(hasReachedOnboardingTarget('entry', '2026-10-31', '/day/2026-10-31', '1')).toBe(true);
  expect(hasReachedOnboardingTarget('backup', '2026-10-31', '/', undefined)).toBe(false);
  expect(hasReachedOnboardingTarget('backup', '2026-10-31', '/settings/backup', undefined)).toBe(true);
  expect(hasReachedOnboardingTarget('home', '2026-10-31', '/', undefined)).toBe(true);
});
