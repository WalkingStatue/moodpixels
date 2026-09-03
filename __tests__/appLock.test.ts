import {
  EXTERNAL_FLOW_TRAILING_MS,
  LOCK_GRACE_MS,
  __resetExternalFlow,
  isExternalFlowActive,
  relockDecision,
  runExternalFlow,
} from '../lib/appLock';

beforeEach(() => {
  __resetExternalFlow();
});

describe('relockDecision', () => {
  const NOW = 1_800_000_000_000;

  it('does nothing when the app never backgrounded', () => {
    // `inactive` alone — the iOS app-switcher preview, an incoming-call banner,
    // or the biometric prompt itself — must not read as leaving the app.
    expect(relockDecision({ backgroundedAt: null, now: NOW })).toBe('not-backgrounded');
  });

  it('re-locks after the grace window', () => {
    expect(relockDecision({ backgroundedAt: NOW - LOCK_GRACE_MS - 1, now: NOW })).toBe('relock');
  });

  it('re-locks exactly at the boundary', () => {
    expect(relockDecision({ backgroundedAt: NOW - LOCK_GRACE_MS, now: NOW })).toBe('relock');
  });

  it('stays unlocked for a brief glance away', () => {
    expect(relockDecision({ backgroundedAt: NOW - 1_000, now: NOW })).toBe('grace');
    expect(relockDecision({ backgroundedAt: NOW - (LOCK_GRACE_MS - 1), now: NOW })).toBe('grace');
  });

  // B3: the share sheet and the document picker background the app on purpose.
  it('stays unlocked through a flow the app started itself', () => {
    expect(
      relockDecision({
        backgroundedAt: NOW - 10 * LOCK_GRACE_MS,
        now: NOW,
        externalFlowActive: true,
      }),
    ).toBe('external');
  });

  it('prompts when the clock moves backwards rather than failing open', () => {
    // A timezone change or NTP correction can make the elapsed time negative.
    // One extra prompt is the safe direction to fail.
    expect(relockDecision({ backgroundedAt: NOW + 60_000, now: NOW })).toBe('relock');
  });

  it('honours a custom grace window', () => {
    expect(relockDecision({ backgroundedAt: NOW - 5_000, now: NOW, graceMs: 1_000 })).toBe('relock');
    expect(relockDecision({ backgroundedAt: NOW - 5_000, now: NOW, graceMs: 60_000 })).toBe('grace');
  });
});

describe('runExternalFlow', () => {
  it('marks the flow active for its duration', async () => {
    expect(isExternalFlowActive()).toBe(false);

    let observed = false;
    await runExternalFlow(async () => {
      observed = isExternalFlowActive();
    });

    expect(observed).toBe(true);
  });

  it('keeps suppressing briefly after resolving', async () => {
    // AppState reports `active` a beat after the share sheet's promise settles.
    await runExternalFlow(async () => undefined);
    expect(isExternalFlowActive()).toBe(true);
  });

  it('stops suppressing once the trailing hold expires', async () => {
    await runExternalFlow(async () => undefined);
    expect(isExternalFlowActive(Date.now() + EXTERNAL_FLOW_TRAILING_MS + 1)).toBe(false);
  });

  it('clears the flag when the flow throws', async () => {
    await expect(
      runExternalFlow(async () => {
        throw new Error('user cancelled');
      }),
    ).rejects.toThrow('user cancelled');

    // A cancelled share must not leave the lock suppressed forever.
    expect(isExternalFlowActive(Date.now() + EXTERNAL_FLOW_TRAILING_MS + 1)).toBe(false);
  });

  it('returns the wrapped value through', async () => {
    await expect(runExternalFlow(async () => 'uri://backup.json')).resolves.toBe(
      'uri://backup.json',
    );
  });

  it('counts nested flows, staying active until the outermost ends', async () => {
    await runExternalFlow(async () => {
      await runExternalFlow(async () => undefined);
      // The inner flow finished, but we are still inside the outer one.
      expect(isExternalFlowActive()).toBe(true);
    });

    expect(isExternalFlowActive(Date.now() + EXTERNAL_FLOW_TRAILING_MS + 1)).toBe(false);
  });
});
