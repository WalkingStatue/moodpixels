/**
 * The seed's decision rules, as pure functions.
 *
 * Separate from db/seed.ts so they can be unit-tested without pulling in a
 * SQLite connection or `uuid` — same reasoning as lib/backup.ts. Nothing here
 * touches the database; db/seed.ts applies what these decide.
 */

import { moodColors } from '../components/MoodFace';
import type { EmotionName } from '../components/MoodFace';
import { DEFAULT_MOODS } from './defaultMoods';

/** The subset of a mood row the seed rules need. Keeps them DB-free. */
export type SeedRow = {
  label: string;
  colorHex: string;
  emotion: string | null;
  isDefault: boolean;
  isArchived: boolean;
  isUserModified: boolean;
};

const norm = (v: string) => v.toLowerCase().trim();

/** Every label and alias the current DEFAULT_MOODS claim, normalised. */
export function canonicalDefaultNames(): Set<string> {
  return new Set(
    DEFAULT_MOODS.flatMap((mood) => [mood.label, ...(mood.aliases ?? [])].map(norm)),
  );
}

/**
 * Whether a built-in row looks like one the user already customised, for
 * installs predating `is_user_modified`.
 *
 * Labels are deliberately NOT a signal: a default row may legitimately still
 * carry an old alias (`Amazing` for `excited`) that the seed is entitled to
 * rename.
 */
export function looksUserModified(row: SeedRow, canonical: Set<string>): boolean {
  if (!row.isDefault || row.isUserModified) return false;

  // The seed always writes moodColors[emotion], so any difference is the user's.
  const expected = row.emotion && row.emotion in moodColors
    ? moodColors[row.emotion as EmotionName]
    : null;
  if (expected && norm(row.colorHex) !== norm(expected)) return true;

  // An archived built-in the seed would otherwise un-archive. Archiving is a
  // decision, not a colour, and it was being undone too.
  return row.isArchived && canonical.has(norm(row.label));
}

/**
 * What the seed may change on a matched built-in row.
 *
 * For a row the user has made their own, only its position in the list is
 * ours: overwriting the rest is precisely the bug `isUserModified` prevents.
 */
export function defaultMoodUpdate(
  mood: (typeof DEFAULT_MOODS)[number],
  row: Pick<SeedRow, 'isUserModified'>,
  sortOrder: number,
) {
  if (row.isUserModified) return { sortOrder };
  return {
    label: mood.label,
    colorHex: moodColors[mood.emotion],
    emotion: mood.emotion,
    sortOrder,
    isArchived: false,
  };
}

/**
 * Whether a built-in that is no longer in DEFAULT_MOODS should be retired.
 *
 * A row the user renamed is left visible: it is theirs now, and archiving it
 * would look like the app deleted their mood.
 */
export function shouldArchiveStaleDefault(row: Pick<SeedRow, 'isUserModified'>): boolean {
  return !row.isUserModified;
}
