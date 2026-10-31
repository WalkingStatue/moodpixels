import AsyncStorage from '@react-native-async-storage/async-storage';
import { eq, sql } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';
import { db } from './db';
import { moodDefinitions, restoreState } from './schema';
import { moodColors, labelToEmotion } from '../components/MoodFace';
import type { EmotionName } from '../components/MoodFace';
import { DEFAULT_MOODS } from './defaultMoods';
import {
  canonicalDefaultNames,
  defaultMoodUpdate,
  defaultValenceFor,
  defaultValenceForEmotion,
  looksUserModified,
  needsValenceBackfill,
  shouldArchiveStaleDefault,
} from './seedRules';

export { DEFAULT_MOODS };
export {
  canonicalDefaultNames,
  defaultMoodUpdate,
  defaultValenceFor,
  defaultValenceForEmotion,
  looksUserModified,
  needsValenceBackfill,
  shouldArchiveStaleDefault,
  type SeedRow,
} from './seedRules';

const SEED_VERSION_KEY = 'moodpixels_seed_version';

/**
 * Guards the one-time pass that infers which built-ins were already edited,
 * for installs that predate `is_user_modified`.
 */
// Version the marker so installations processed by the older, narrower
// inference still receive the conservative rename/unknown-emotion pass.
const MODIFIED_BACKFILL_KEY = 'moodpixels_modified_backfill_v2';

/**
 * Bump when DEFAULT_MOODS changes in a way existing installs should pick up.
 *
 *  2 — semantic color palette + the `emotion` column. The original seed used
 *      CSS named colors that contradicted their emotions (cyan "Stressed",
 *      yellow "Annoyed", two red-ish "Amazing"/"Good").
 *  3 — all 27 emotions are seeded as loggable moods, not just 10.
 *  4 — every built-in carries a `valence` (-2..+2), so a month can be compared
 *      with the one before it.
 */
export const SEED_VERSION = 4;

/**
 * Retroactively flag built-ins the user had already customised.
 *
 * `is_user_modified` only exists from migration 0002, so on an existing install
 * every edit made before it is unrecorded — and the next SEED_VERSION bump
 * would revert them, which is the whole problem this flag exists to stop.
 *
 * Protect ambiguous rows as well as rows with clear evidence of edits:
 *
 *  - a colour that is not the one the emotion's palette specifies. The seed
 *    always writes `moodColors[emotion]`, so any difference is the user's.
 *  - a missing or unrecognised emotion, for which no color baseline is reliable.
 *  - an archived row that the seed would otherwise un-archive, i.e. one whose
 *    label still matches a canonical default. Archiving a built-in is a
 *    decision, not a colour, and it was being undone too.
 *
 * Unknown labels are also preserved as possible user renames; recognised
 * aliases (such as `Amazing` for `excited`) remain eligible for seed updates.
 *
 * Runs once, before the version check, so it cannot be skipped by an install
 * that is already at the current SEED_VERSION.
 */
export async function backfillUserModifiedFlags(): Promise<number> {
  if (await AsyncStorage.getItem(MODIFIED_BACKFILL_KEY)) return 0;

  const canonical = canonicalDefaultNames();
  const rows = await db.select().from(moodDefinitions);
  let flagged = 0;

  for (const row of rows) {
    if (!looksUserModified(row, canonical)) continue;
    await db
      .update(moodDefinitions)
      .set({ isUserModified: true })
      .where(eq(moodDefinitions.id, row.id));
    flagged++;
  }

  await AsyncStorage.setItem(MODIFIED_BACKFILL_KEY, '1');
  return flagged;
}

/**
 * Write the built-in valence onto rows that have never had one.
 *
 * Separate from the main sync because it must reach `isUserModified` rows too:
 * valence arrives with migration 0003, so nobody has had the chance to set it,
 * and skipping those rows would leave a user's recoloured "Happy" neutral
 * forever — present in the counts but invisible in every trend.
 *
 * Idempotent: once a row has a non-zero valence it is never touched again.
 */
export async function backfillValence(): Promise<number> {
  const rows = await db.select().from(moodDefinitions);
  let written = 0;

  for (const row of rows) {
    if (!needsValenceBackfill(row)) continue;
    const valence = defaultValenceFor(row.label);
    if (valence === null || valence === 0) continue;
    await db
      .update(moodDefinitions)
      .set({ valence })
      .where(eq(moodDefinitions.id, row.id));
    written++;
  }

  return written;
}

/**
 * Bring the built-in moods up to `SEED_VERSION`.
 *
 * Existing default rows are UPDATED IN PLACE, matched on their label or one of
 * its aliases — never deleted and reinserted. `day_entry_moods.mood_id` is a
 * foreign key to `mood_definitions.id`, so keeping the id is what preserves
 * every logged day.
 *
 * Rules:
 *  - fresh install                        → insert all defaults
 *  - default row matching label or alias  → update color / emotion / order,
 *                                           renaming it to the canonical label
 *  - default row the user MODIFIED        → left alone apart from sort order,
 *                                           so their colour, name, face and
 *                                           archived state survive our updates
 *  - new default label with no row        → insert it
 *  - stale default, not even an alias     → archive it (history keeps its color)
 *  - user-created rows (isDefault = 0)    → never touched, and a default that
 *                                           collides with one is skipped
 *
 * Every step is idempotent and the version is written last, so an interrupted
 * run simply repeats on the next launch.
 */
/** Case- and whitespace-insensitive label comparison. */
const norm = (v: string) => v.toLowerCase().trim();

export async function syncDefaultMoods(): Promise<void> {
  const restored = await db.select().from(restoreState).limit(1);
  if (restored[0] && restored[0].seedVersion >= SEED_VERSION &&
      (await db.select({ id: moodDefinitions.id }).from(moodDefinitions).limit(1)).length > 0) {
    await AsyncStorage.setItem(MODIFIED_BACKFILL_KEY, '1');
    await AsyncStorage.setItem(SEED_VERSION_KEY, String(restored[0].seedVersion));
    return;
  }
  // Before the version check: an install already at the current SEED_VERSION
  // still needs its pre-existing edits recognised, ahead of the NEXT bump.
  await backfillUserModifiedFlags();

  const stored = await AsyncStorage.getItem(SEED_VERSION_KEY);
  const storedVersion = stored ? Number(stored) : 0;
  const existing = await db.select().from(moodDefinitions);

  if (storedVersion >= SEED_VERSION && existing.length > 0) return;

  const defaultRows = existing.filter((row) => row.isDefault);
  const customLabels = new Set(existing.filter((row) => !row.isDefault).map((row) => norm(row.label)));

  /** Default rows this sync accounted for — anything left over is stale. */
  const claimed = new Set<string>();

  db.transaction((tx) => {
    for (let i = 0; i < DEFAULT_MOODS.length; i++) {
      const mood = DEFAULT_MOODS[i];
      const names = [mood.label, ...(mood.aliases ?? [])].map(norm);
      const match = defaultRows.find((row) => names.includes(norm(row.label)) && !claimed.has(row.id));

      if (match) {
        claimed.add(match.id);

        tx
          .update(moodDefinitions)
          .set(defaultMoodUpdate(mood, match, i))
          .where(eq(moodDefinitions.id, match.id)).run();
        continue;
      }

      // Do not shadow a mood the user made themselves with the same name.
      if (customLabels.has(norm(mood.label))) continue;

      tx.insert(moodDefinitions).values({
        id: uuidv4(),
        label: mood.label,
        colorHex: moodColors[mood.emotion],
        emotion: mood.emotion,
        valence: mood.valence,
        icon: '',
        sortOrder: i,
        isDefault: true,
        isArchived: false,
      }).run();
    }

    // Retire built-ins that are no longer part of the default set.
    for (const row of defaultRows) {
      if (!claimed.has(row.id) && shouldArchiveStaleDefault(row)) {
        tx.update(moodDefinitions).set({ isArchived: true }).where(eq(moodDefinitions.id, row.id)).run();
      }
    }

    // Backfill `emotion` for user-created rows, which used to smuggle the
    // emotion into `icon`.
    for (const row of existing) {
      if (row.isDefault || row.emotion) continue;
      const emotion = (row.icon in moodColors ? row.icon : labelToEmotion(row.label)) as
        | EmotionName
        | undefined;
      if (emotion) {
        tx.update(moodDefinitions).set({ emotion }).where(eq(moodDefinitions.id, row.id)).run();
      }
    }
  });

  await AsyncStorage.setItem(SEED_VERSION_KEY, String(SEED_VERSION));

  // After the version write, and outside the transaction: it reaches rows the
  // sync above deliberately skips, and a failure here must not roll back a
  // successful sync.
  await backfillValence();
}

/** Count of logged mood rows — proves the reseed is non-destructive. */
export async function countEntryMoodRows(): Promise<number> {
  const res = await db.get<{ c: number }>(sql`select count(*) as c from day_entry_moods`);
  return res?.c ?? 0;
}

/** Finish a fresh-install handoff without changing imported mood identities.
 * The database, not AsyncStorage, is the recovery source after an import commit.
 */
export async function finishFreshMoodSetup(): Promise<void> {
  const restored = await db.select().from(restoreState).limit(1);
  const existing = await db.select({ id: moodDefinitions.id }).from(moodDefinitions).limit(1);
  if (restored.length > 0 || existing.length === 0) {
    await syncDefaultMoods();
  } else {
    await AsyncStorage.setItem(MODIFIED_BACKFILL_KEY, '1');
    await AsyncStorage.setItem(SEED_VERSION_KEY, String(SEED_VERSION));
  }
}
