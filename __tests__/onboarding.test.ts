import { resolveOnboarding, prepareOnboarding } from '../lib/onboarding';

it('opens an existing journal when reading classification fails', async () => {
  const reportError = jest.fn();
  await expect(prepareOnboarding({
    readState: async () => { throw new Error('storage unavailable'); },
    hasExistingData: async () => true,
    writeState: async () => { throw new Error('storage unavailable'); },
    seed: async () => {}, reportError,
  })).resolves.toBe('complete');
  expect(reportError).toHaveBeenCalled();
});

it('fails safely when classification cannot be read and the database is empty', async () => {
  const seed = jest.fn();
  await expect(prepareOnboarding({
    readState: async () => { throw new Error('storage unavailable'); },
    hasExistingData: async () => false,
    writeState: async () => {}, seed,
  })).rejects.toThrow('storage unavailable');
  expect(seed).not.toHaveBeenCalled();
});

it('classifies a fresh install before seeding and persists its pending state', async () => {
  const events: string[] = [];
  const result = await resolveOnboarding({
    readState: async () => null,
    hasExistingData: async () => { events.push('inspect'); return false; },
    writeState: async (state) => { events.push(`write:${state}`); },
  });
  expect(result).toBe('pending');
  expect(events).toEqual(['inspect', 'write:pending']);
});

 it('keeps existing journals out of onboarding', async () => {
  const writeState = jest.fn().mockResolvedValue(undefined);
  const result = await resolveOnboarding({
    readState: async () => null,
    hasExistingData: async () => true,
    writeState,
  });
  expect(result).toBe('complete');
  expect(writeState).toHaveBeenCalledWith('complete');
});

it('resumes pending onboarding without reclassifying seeded data', async () => {
  const hasExistingData = jest.fn().mockResolvedValue(true);
  const writeState = jest.fn();
  expect(await resolveOnboarding({ readState: async () => 'pending', hasExistingData, writeState })).toBe('pending');
  expect(hasExistingData).not.toHaveBeenCalled();
  expect(writeState).not.toHaveBeenCalled();
});

it('persists the install classification before seeding so an interrupted launch resumes onboarding', async () => {
  const events: string[] = [];
  const result = await prepareOnboarding({
    readState: async () => null,
    hasExistingData: async () => { events.push('inspect'); return false; },
    writeState: async (state: string) => { events.push(`write:${state}`); },
    seed: async () => { events.push('seed'); },
  });
  expect(result).toBe('pending');
  expect(events).toEqual(['inspect', 'write:pending']);
});

it('does not seed if classification cannot be persisted', async () => {
  const seed = jest.fn();
  await expect(prepareOnboarding({
    readState: async () => null,
    hasExistingData: async () => false,
    writeState: async () => { throw new Error('storage unavailable'); },
    seed,
  })).rejects.toThrow('storage unavailable');
  expect(seed).not.toHaveBeenCalled();
});


it('keeps existing journals accessible if mood sync fails', async () => {
  const reportError = jest.fn();
  const result = await prepareOnboarding({
    readState: async () => 'complete',
    hasExistingData: async () => true,
    writeState: async () => {},
    seed: async () => { throw new Error('seed failed'); },
    reportError,
  });
  expect(result).toBe('complete');
  expect(reportError).toHaveBeenCalled();
});


it('defers seeding while a fresh install chooses whether to restore', async () => {
  const seed = jest.fn();
  await expect(prepareOnboarding({
    readState: async () => 'handoff:backup:2026-10-31',
    hasExistingData: async () => false,
    writeState: async () => {},
    seed,
  })).resolves.toBe('handoff:backup:2026-10-31');
  expect(seed).not.toHaveBeenCalled();
});

it('keeps legacy journals available when saving their classification fails', async () => {
  const reportError = jest.fn();
  const seed = jest.fn();
  await expect(prepareOnboarding({
    readState: async () => null,
    hasExistingData: async () => true,
    writeState: async () => { throw new Error('storage unavailable'); },
    seed,
    reportError,
  })).resolves.toBe('complete');
  expect(seed).toHaveBeenCalled();
  expect(reportError).toHaveBeenCalled();
});

it('resumes a persisted destination without reclassifying it', async () => {
  const hasExistingData = jest.fn();
  await expect(resolveOnboarding({
    readState: async () => 'handoff:entry:2026-10-31',
    hasExistingData,
    writeState: jest.fn(),
  })).resolves.toBe('handoff:entry:2026-10-31');
  expect(hasExistingData).not.toHaveBeenCalled();
});
