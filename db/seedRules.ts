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
  valence: number;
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
 * Known labels and aliases remain seed-owned; an unknown label is ambiguous
 * and may be a user rename, so preserve it.
 */
export function looksUserModified(row: SeedRow, canonical: Set<string>): boolean {
  if (!row.isDefault || row.isUserModified) return false;
  if (!canonical.has(norm(row.label))) return true;

  // The seed always writes moodColors[emotion], so any difference is the user's.
  const expected = row.emotion && Object.prototype.hasOwnProperty.call(moodColors, row.emotion)
    ? moodColors[row.emotion as EmotionName]
    : null;
  // Without a known emotion there is no reliable baseline; preserve the row
  // rather than infer ownership from its label (which itself may be edited).
  if (!expected || norm(row.colorHex) !== norm(expected)) return true;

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
    valence: mood.valence,
    sortOrder,
    isArchived: false,
  };
}

/**
 * Whether a row still needs its built-in valence written.
 *
 * Valence arrives with migration 0003, so EVERY pre-existing row reads 0 — and
 * `isUserModified` rows are otherwise skipped entirely, which would leave a
 * user's recoloured "Happy" permanently neutral and silently absent from every
 * trend.
 *
 * So valence is backfilled independently of that flag, but only while the row
 * is still at the default 0, i.e. has never been set. A user who has chosen a
 * valence keeps it. The one casualty is someone who deliberately set a
 * built-in to 0, which is also the value the seed would give `normal` anyway.
 */
export function needsValenceBackfill(row: Pick<SeedRow, 'isDefault' | 'valence'>): boolean {
  return row.isDefault && row.valence === 0;
}

/**
 * The built-in valence for an EmotionName, or `null` if unrecognised.
 *
 * Keyed on the emotion rather than the label, for the mood editor: picking a
 * face should propose that feeling's valence, and a label lookup would miss
 * (`lowEnergy` is labelled "Low Energy").
 */
export function defaultValenceForEmotion(emotion: string): number | null {
  const mood = DEFAULT_MOODS.find((m) => m.emotion === emotion);
  return mood ? mood.valence : null;
}

/** The built-in valence for a label or alias, or `null` if it is not a default. */
export function defaultValenceFor(label: string): number | null {
  const target = norm(label);
  const mood = DEFAULT_MOODS.find((m) =>
    [m.label, ...(m.aliases ?? [])].map(norm).includes(target),
  );
  return mood ? mood.valence : null;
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
