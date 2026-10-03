import { initializeAppLock } from '../lib/appLock';

function dependencies(lock: string | null = null) {
  return {
    readLock: jest.fn().mockResolvedValue(lock),
    authenticate: jest.fn().mockResolvedValue(true),
    releasePrivacy: jest.fn().mockResolvedValue(undefined),
    reportError: jest.fn(),
  };
}

it('opens an unlocked journal after privacy cleanup succeeds', async () => {
  const deps = dependencies();
  await expect(initializeAppLock(deps)).resolves.toBe(true);
  expect(deps.releasePrivacy).toHaveBeenCalledTimes(1);
  expect(deps.authenticate).not.toHaveBeenCalled();
});

it('finishes unlocked startup when Android loses its activity during cleanup', async () => {
  const deps = dependencies('false');
  const error = new Error('The current activity is no longer available');
  deps.releasePrivacy.mockRejectedValueOnce(error);
  await expect(initializeAppLock(deps)).resolves.toBe(true);
  expect(deps.reportError).toHaveBeenCalledWith(expect.any(String), error);
  expect(deps.authenticate).not.toHaveBeenCalled();
});

it('requires authentication when lock is enabled and never removes protection', async () => {
  const deps = dependencies('true');
  await expect(initializeAppLock(deps)).resolves.toBe(true);
  expect(deps.authenticate).toHaveBeenCalledTimes(1);
  expect(deps.releasePrivacy).not.toHaveBeenCalled();
});

it('stays locked after cancelled authentication', async () => {
  const deps = dependencies('true');
  deps.authenticate.mockResolvedValueOnce(false);
  await expect(initializeAppLock(deps)).resolves.toBe(false);
});

it('stays locked if protection or authentication throws', async () => {
  const deps = dependencies('true');
  deps.authenticate.mockRejectedValueOnce(new Error('native failure'));
  await expect(initializeAppLock(deps)).resolves.toBe(false);
  expect(deps.releasePrivacy).not.toHaveBeenCalled();
});

it('stays locked if the saved lock preference cannot be read', async () => {
  const deps = dependencies();
  deps.readLock.mockRejectedValueOnce(new Error('storage failure'));
  await expect(initializeAppLock(deps)).resolves.toBe(false);
  expect(deps.authenticate).not.toHaveBeenCalled();
  expect(deps.releasePrivacy).not.toHaveBeenCalled();
});
