import { createRestoreHandoffGate } from '../lib/restoreHandoffGate';

it.each([true, false])('serializes import attempts even when handoff enabled=%s', (enabled) => {
  const gate = createRestoreHandoffGate();
  if (!enabled) gate.disable();
  const release = gate.beginImport();
  expect(release).not.toBeNull();
  expect(gate.beginImport()).toBeNull();
  release!();
  expect(gate.beginImport()).not.toBeNull();
});

it('waits for an active restore before finishing setup and rejects late restores', async () => {
  const gate = createRestoreHandoffGate();
  const release = gate.beginImport();
  expect(release).not.toBeNull();
  let finished = false;
  const closing = gate.close().then(() => { finished = true; });
  expect(gate.beginImport()).toBeNull();
  await Promise.resolve();
  expect(finished).toBe(false);
  release!();
  await closing;
  expect(finished).toBe(true);
});
