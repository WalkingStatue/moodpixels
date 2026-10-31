// Coordinates the restore screen and root navigator while a fresh-install
// handoff is active. Closing is synchronous; waiting for imports is async.
export function createRestoreHandoffGate() {
  let closed = false;
  let enabled = true;
  let active = 0;
  const waiters: (() => void)[] = [];
  return {
    beginImport(): (() => void) | null {
      if ((enabled && closed) || active > 0) return null;
      active++;
      let released = false;
      return () => {
        if (released) return;
        released = true;
        if (--active === 0) waiters.splice(0).forEach((resolve) => resolve());
      };
    },
    close(): Promise<void> {
      if (!enabled) return Promise.resolve();
      closed = true;
      return active === 0 ? Promise.resolve() : new Promise((resolve) => waiters.push(resolve));
    },
    open() { if (!enabled) { enabled = true; closed = false; } },
    disable() { enabled = false; closed = false; },
  };
}

export const restoreHandoffGate = createRestoreHandoffGate();
restoreHandoffGate.disable();
