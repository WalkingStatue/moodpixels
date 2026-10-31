/**
 * Backup serialisation and validation.
 *
 * Kept pure and free of any `db` import so the rules can be unit-tested without
 * a SQLite connection — the import path is exactly where a malformed file has
 * to be caught, and it was previously trusted wholesale.
 */

import { canonicalDefaultNames, defaultValenceFor, looksUserModified } from '../db/seedRules';
import { moodColors, labelToEmotion } from '../components/MoodFace';

export type BackupMood = {
  id: string;
  label: string;
  colorHex: string;
  icon: string;
  emotion: string | null;
  /**
   * How pleasant the mood is, -2..+2. Carried through a backup for the same
   * reason as `isUserModified`: restoring without it would silently reset
   * every mood to neutral and empty out the trends.
   */
  valence: number;
  sortOrder: number;
  isDefault: boolean;
  isArchived: boolean;
  /**
   * Whether the user has customised this built-in. Carried through a backup on
   * purpose: without it, restoring would hand a recoloured built-in back
   * unprotected, and the next palette change would revert it — undoing B2 and
   * the seed guard at once.
   */
  isUserModified: boolean;
};

export type BackupEntry = {
  date: string;
  note: string | null;
  createdAt: string;
  updatedAt: string;
};

export type BackupEntryMood = {
  dayEntryDate: string;
  moodId: string;
  loggedOrder: number;
};

export type Backup = {
  /** Absent in files written before versioning; treated as version 1. */
  version?: number;
  /** ISO timestamp of the export. Informational only. */
  exportedAt?: string;
  moods: BackupMood[];
  entries: BackupEntry[];
  entryMoods: BackupEntryMood[];
};

/**
 * Format version of files this app writes.
 *
 *  1 — the original shape: `{ moods, entries, entryMoods }`, no version field.
 *  2 — adds `version` and `exportedAt`. The row shape is unchanged, so a v1
 *      file still imports cleanly.
 *  3 — adds `isUserModified` to each mood. When absent, legacy customised
 *      built-ins are inferred using the same rules as the seed backfill.
 *  4 — adds `valence`. When absent, known built-ins receive their default;
 *      custom and unrecognised moods remain neutral.
 */
export const BACKUP_VERSION = 4;

/** Limits prevent a malformed import from exhausting memory on a phone. */
export const MAX_BACKUP_ROWS = 10_000;
export const MAX_NOTE_LENGTH = 20_000;
export const MAX_MOOD_LABEL_LENGTH = 120;

export type ParseResult =
  | { ok: true; backup: Backup; stats: BackupStats }
  | { ok: false; error: string };

export type BackupStats = {
  moods: number;
  entries: number;
  entryMoods: number;
};

/** A non-mutating restore summary shown before any journal row is written. */
export type RestorePreview = {
  newDates: string[];
  conflictingDates: string[];
  incomingMoodCount: number;
};

export function previewRestore(backup: Backup, existingDates: Iterable<string>): RestorePreview {
  const existing = new Set(existingDates);
  const newDates: string[] = [];
  const conflictingDates: string[] = [];
  for (const entry of backup.entries) {
    (existing.has(entry.date) ? conflictingDates : newDates).push(entry.date);
  }
  return { newDates, conflictingDates, incomingMoodCount: backup.moods.length };
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** A `YYYY-MM-DD` string that also denotes a real calendar day. */
export function isValidDateKey(value: unknown): value is string {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1) return false;
  // Round-trip through Date to reject 2026-02-30 and friends.
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

/** Editable routes must identify a real day no later than the local current day. */
export function isEditableDateKey(value: unknown, today: string): value is string {
  return isValidDateKey(value) && value <= today;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const isNonEmptyString = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;

const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);

/**
 * SQLite has no boolean type, so Drizzle's `{ mode: 'boolean' }` columns come
 * back as 0/1 from older exports and as real booleans from newer ones.
 */
const asBool = (v: unknown): boolean | null => {
  if (typeof v === 'boolean') return v;
  if (v === 0 || v === 1) return v === 1;
  return null;
};

/** Build the object written to disk. */
export function buildBackup(data: {
  moods: BackupMood[];
  entries: BackupEntry[];
  entryMoods: BackupEntryMood[];
}): Backup {
  return {
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    moods: data.moods,
    entries: data.entries,
    entryMoods: data.entryMoods,
  };
}

/** Filename for an export, dated so successive backups don't overwrite. */
export function backupFileName(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}-${String(now.getMilliseconds()).padStart(3, '0')}`;
  return `moodpixels-backup-${stamp}.json`;
}

/**
 * Validate a parsed backup before any of it is written.
 *
 * Nothing is repaired and nothing is partially accepted: a bad file is
 * rejected whole, because a half-applied import is indistinguishable from
 * corruption once it is in the database. The referential check on `moodId` is
 * the important one — an entry mood pointing at an absent mood used to be
 * inserted happily, and the grid's `leftJoin` then dropped the whole day
 * rather than reporting anything.
 */
export function parseBackup(raw: unknown): ParseResult {
  if (!isRecord(raw)) return { ok: false, error: 'That file is not a MoodPixels backup.' };

  const { moods, entries, entryMoods, version } = raw;

  if (version !== undefined && (!isInt(version) || version < 1)) {
    return { ok: false, error: 'That backup has an unreadable version.' };
  }
  if (isInt(version) && version > BACKUP_VERSION) {
    return {
      ok: false,
      error: `That backup was written by a newer version of MoodPixels (format ${version}). Update the app and try again.`,
    };
  }

  if (!Array.isArray(moods) || !Array.isArray(entries) || !Array.isArray(entryMoods)) {
    return { ok: false, error: 'That backup is missing its moods or entries.' };
  }
  if (moods.length > MAX_BACKUP_ROWS || entries.length > MAX_BACKUP_ROWS || entryMoods.length > MAX_BACKUP_ROWS * 4) {
    return { ok: false, error: 'That backup is too large to restore safely.' };
  }

  // ── Moods ──────────────────────────────────────────────────────────────
  const cleanMoods: BackupMood[] = [];
  const moodIds = new Set<string>();
  const canonical = canonicalDefaultNames();

  for (const [i, row] of moods.entries()) {
    if (!isRecord(row)) return { ok: false, error: `Mood ${i + 1} is not readable.` };
    if (!isNonEmptyString(row.id)) return { ok: false, error: `Mood ${i + 1} has no id.` };
    if (!isNonEmptyString(row.label) || row.label.length > MAX_MOOD_LABEL_LENGTH) return { ok: false, error: `Mood ${i + 1} has no name.` };
    if (typeof row.colorHex !== 'string' || !/^#[0-9a-f]{6}$/i.test(row.colorHex)) {
      return { ok: false, error: `Mood “${row.label}” has an invalid color.` };
    }
    if (moodIds.has(row.id)) return { ok: false, error: `Mood “${row.label}” appears twice.` };

    const isDefault = asBool(row.isDefault);
    const isArchived = asBool(row.isArchived);
    if (isDefault === null || isArchived === null) {
      return { ok: false, error: `Mood “${row.label}” has unreadable flags.` };
    }
    // Older files omit the flag; infer it after validation below.
    const isUserModified = row.isUserModified === undefined ? false : asBool(row.isUserModified);
    if (isUserModified === null) {
      return { ok: false, error: `Mood “${row.label}” has unreadable flags.` };
    }

    // Reject out-of-range values rather than silently clamping them.
    if (row.valence !== undefined && (!isInt(row.valence) || row.valence < -2 || row.valence > 2)) {
      return { ok: false, error: `Mood “${row.label}” has an invalid feeling score.` };
    }
    const valence = isInt(row.valence) ? row.valence : (isDefault ? defaultValenceFor(row.label) ?? 0 : 0);

    moodIds.add(row.id);
    const mood: BackupMood = {
      id: row.id,
      label: row.label,
      colorHex: row.colorHex,
      icon: typeof row.icon === 'string' ? row.icon : '',
      emotion: typeof row.emotion === 'string' ? row.emotion : null,
      valence,
      sortOrder: isInt(row.sortOrder) ? row.sortOrder : cleanMoods.length,
      isDefault,
      isArchived,
      isUserModified,
    };
    // Legacy custom moods stored their face in icon before emotion existed.
    // Normalize on import because a fresh restore intentionally skips seeding.
    if (!mood.isDefault && mood.emotion === null) {
      mood.emotion = Object.prototype.hasOwnProperty.call(moodColors, mood.icon)
        ? mood.icon
        : labelToEmotion(mood.label) ?? null;
    }
    if (row.isUserModified === undefined && looksUserModified(mood, canonical)) {
      mood.isUserModified = true;
    }
    cleanMoods.push(mood);
  }

  // ── Day entries ────────────────────────────────────────────────────────
  const cleanEntries: BackupEntry[] = [];
  const entryDates = new Set<string>();

  for (const [i, row] of entries.entries()) {
    if (!isRecord(row)) return { ok: false, error: `Entry ${i + 1} is not readable.` };
    if (!isValidDateKey(row.date)) {
      return { ok: false, error: `Entry ${i + 1} has an invalid date (${String(row.date)}).` };
    }
    if (entryDates.has(row.date)) return { ok: false, error: `${row.date} appears twice.` };
    if (typeof row.note === 'string' && row.note.length > MAX_NOTE_LENGTH) {
      return { ok: false, error: `Entry ${i + 1} has a note that is too large.` };
    }

    entryDates.add(row.date);
    const timestamp = new Date().toISOString();
    cleanEntries.push({
      date: row.date,
      note: typeof row.note === 'string' ? row.note : null,
      // Timestamps are metadata; a missing one should not cost the entry.
      createdAt: isNonEmptyString(row.createdAt) ? row.createdAt : timestamp,
      updatedAt: isNonEmptyString(row.updatedAt) ? row.updatedAt : timestamp,
    });
  }

  // ── Logged moods ───────────────────────────────────────────────────────
  const cleanEntryMoods: BackupEntryMood[] = [];
  const seenPairs = new Set<string>();

  for (const [i, row] of entryMoods.entries()) {
    if (!isRecord(row)) return { ok: false, error: `Logged mood ${i + 1} is not readable.` };
    if (!isValidDateKey(row.dayEntryDate)) {
      return {
        ok: false,
        error: `Logged mood ${i + 1} has an invalid date (${String(row.dayEntryDate)}).`,
      };
    }
    if (!isNonEmptyString(row.moodId)) {
      return { ok: false, error: `Logged mood for ${row.dayEntryDate} has no mood id.` };
    }
    if (!entryDates.has(row.dayEntryDate)) {
      return {
        ok: false,
        error: `${row.dayEntryDate} has logged moods but no day entry — the backup is incomplete.`,
      };
    }
    if (!moodIds.has(row.moodId)) {
      return {
        ok: false,
        error: `${row.dayEntryDate} refers to a mood that is not in this backup — the backup is incomplete.`,
      };
    }

    const pair = `${row.dayEntryDate}::${row.moodId}`;
    if (seenPairs.has(pair)) {
      return { ok: false, error: `${row.dayEntryDate} lists the same mood twice.` };
    }
    seenPairs.add(pair);

    cleanEntryMoods.push({
      dayEntryDate: row.dayEntryDate,
      moodId: row.moodId,
      loggedOrder: isInt(row.loggedOrder) ? row.loggedOrder : 0,
    });
  }

  return {
    ok: true,
    backup: {
      version: isInt(version) ? version : 1,
      exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : undefined,
      moods: cleanMoods,
      entries: cleanEntries,
      entryMoods: cleanEntryMoods,
    },
    stats: {
      moods: cleanMoods.length,
      entries: cleanEntries.length,
      entryMoods: cleanEntryMoods.length,
    },
  };
}
