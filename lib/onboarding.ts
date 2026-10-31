export async function resolveOnboarding(deps: {
  readState: () => Promise<string | null>;
  hasExistingData: () => Promise<boolean>;
  writeState: (state: string) => Promise<void>;
  reportError?: (error: unknown) => void;
}): Promise<string> {
  let stored: string | null;
  try {
    stored = await deps.readState();
  } catch (error) {
    // Only bypass unavailable classification storage when durable journal
    // evidence exists. An empty database must not be seeded speculatively.
    if (!(await deps.hasExistingData())) throw error;
    deps.reportError?.(error);
    return 'complete';
  }
  if (stored === 'pending' || stored === 'complete' || /^handoff:(home|entry|backup):\d{4}-\d{2}-\d{2}$/.test(stored ?? '')) return stored!;
  const state = await deps.hasExistingData() ? 'complete' : 'pending';
  try {
    await deps.writeState(state);
  } catch (error) {
    if (state !== 'complete') throw error;
    deps.reportError?.(error);
  }
  return state;
}

/** Persist classification before seeding so an interrupted first launch is resumable. */
export async function prepareOnboarding(deps: Parameters<typeof resolveOnboarding>[0] & {
  seed: () => Promise<void>;
  reportError?: (error: unknown) => void;
}): Promise<string> {
  const state = await resolveOnboarding(deps);
  if (state !== 'complete') return state;
  try {
    await deps.seed();
  } catch (error) {
    // Existing journals remain usable even if a default-mood update fails.
    if (state !== 'complete') throw error;
    deps.reportError?.(error);
  }
  return state;
}
