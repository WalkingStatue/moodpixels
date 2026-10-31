/**
 * Nudging the user to keep a backup.
 *
 * The app is deliberately local-only: no account, no cloud copy. That makes a
 * lost or wiped phone a total loss, and the export exists precisely so it
 * needn't be — but only if someone remembers to run it.
 *
 * Pure decision + thin storage wrappers, so the "when to nag" rule is testable
 * and does not need a clock injected at every call site.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

// Older timestamps represented share-sheet attempts, not confirmed saves.
export const LAST_BACKUP_KEY = 'moodpixels_last_confirmed_backup_at';

/** How long a backup stays fresh. */
export const BACKUP_STALE_DAYS = 30;

/**
 * Below this, a lost backup is not worth nagging about — someone three days
 * into the app has nothing to lose yet, and a prompt would only read as noise.
 */
export const MIN_ENTRIES_TO_NUDGE = 7;

const DAY_MS = 86_400_000;

export type NudgeReason =
  /** Never exported, and there is now enough to lose. */
  | 'never'
  /** Last export is older than BACKUP_STALE_DAYS. */
  | 'stale'
  /** Nothing to say. */
  | 'none';

/**
 * Whether to show the backup reminder.
 *
 * @param lastBackupAt Epoch ms of the last user-confirmed saved backup, or `null`.
 * @param entryCount How many days are logged.
 */
export function backupNudge({
  lastBackupAt,
  entryCount,
  now = Date.now(),
  staleDays = BACKUP_STALE_DAYS,
}: {
  lastBackupAt: number | null;
  entryCount: number;
  now?: number;
  staleDays?: number;
}): NudgeReason {
  if (entryCount < MIN_ENTRIES_TO_NUDGE) return 'none';
  if (lastBackupAt === null) return 'never';

  const elapsed = now - lastBackupAt;
  // A negative elapsed time means the clock moved backwards. Treat the backup
  // as fresh rather than nagging: a wrong nag is worse than a late one.
  if (elapsed < 0) return 'none';
  return elapsed >= staleDays * DAY_MS ? 'stale' : 'none';
}

/** How many whole days since the last backup, or `null` if there wasn't one. */
export function daysSinceBackup(lastBackupAt: number | null, now = Date.now()): number | null {
  if (lastBackupAt === null) return null;
  return Math.max(0, Math.floor((now - lastBackupAt) / DAY_MS));
}

export async function loadLastBackupAt(): Promise<number | null> {
  try {
    const raw = await AsyncStorage.getItem(LAST_BACKUP_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export async function recordBackup(now = Date.now()): Promise<void> {
  await AsyncStorage.setItem(LAST_BACKUP_KEY, String(now));
}
