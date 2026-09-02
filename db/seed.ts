import AsyncStorage from '@react-native-async-storage/async-storage';
import { eq, sql } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';
import { db } from './db';
import { moodDefinitions } from './schema';
import { moodColors, labelToEmotion } from '../components/MoodFace';
import type { EmotionName } from '../components/MoodFace';
import { DEFAULT_MOODS } from './defaultMoods';

export { DEFAULT_MOODS };

const SEED_VERSION_KEY = 'moodpixels_seed_version';

/**
 * Bump when DEFAULT_MOODS changes in a way existing installs should pick up.
 *
 *  2 — semantic color palette + the `emotion` column. The original seed used
 *      CSS named colors that contradicted their emotions (cyan "Stressed",
 *      yellow "Annoyed", two red-ish "Amazing"/"Good").
 *  3 — all 27 emotions are seeded as loggable moods, not just 10.
 */
export const SEED_VERSION = 3;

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
 *  - new default label with no row        → insert it
 *  - stale default, not even an alias     → archive it (history keeps its color)
 *  - user-created rows (isDefault = 0)    → never touched, and a default that
 *                                           collides with one is skipped
 *
 * Every step is idempotent and the version is written last, so an interrupted
 * run simply repeats on the next launch.
 */
export async function syncDefaultMoods(): Promise<void> {
  const stored = await AsyncStorage.getItem(SEED_VERSION_KEY);
  const storedVersion = stored ? Number(stored) : 0;
  const existing = await db.select().from(moodDefinitions);

  if (storedVersion >= SEED_VERSION && existing.length > 0) return;

  const norm = (s: string) => s.toLowerCase().trim();
  const defaultRows = existing.filter((row) => row.isDefault);
  const customLabels = new Set(existing.filter((row) => !row.isDefault).map((row) => norm(row.label)));

  /** Default rows this sync accounted for — anything left over is stale. */
  const claimed = new Set<string>();

  await db.transaction(async (tx) => {
    for (let i = 0; i < DEFAULT_MOODS.length; i++) {
      const mood = DEFAULT_MOODS[i];
      const names = [mood.label, ...(mood.aliases ?? [])].map(norm);
      const match = defaultRows.find((row) => names.includes(norm(row.label)) && !claimed.has(row.id));

      if (match) {
        claimed.add(match.id);
        await tx
          .update(moodDefinitions)
          .set({
            label: mood.label,
            colorHex: moodColors[mood.emotion],
            emotion: mood.emotion,
            sortOrder: i,
            isArchived: false,
          })
          .where(eq(moodDefinitions.id, match.id));
        continue;
      }

      // Do not shadow a mood the user made themselves with the same name.
      if (customLabels.has(norm(mood.label))) continue;

      await tx.insert(moodDefinitions).values({
        id: uuidv4(),
        label: mood.label,
        colorHex: moodColors[mood.emotion],
        emotion: mood.emotion,
        icon: '',
        sortOrder: i,
        isDefault: true,
        isArchived: false,
      });
    }

    // Retire built-ins that are no longer part of the default set.
    for (const row of defaultRows) {
      if (!claimed.has(row.id)) {
        await tx.update(moodDefinitions).set({ isArchived: true }).where(eq(moodDefinitions.id, row.id));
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
        await tx.update(moodDefinitions).set({ emotion }).where(eq(moodDefinitions.id, row.id));
      }
    }
  });

  await AsyncStorage.setItem(SEED_VERSION_KEY, String(SEED_VERSION));
}

/** Count of logged mood rows — proves the reseed is non-destructive. */
export async function countEntryMoodRows(): Promise<number> {
  const res = await db.get<{ c: number }>(sql`select count(*) as c from day_entry_moods`);
  return res?.c ?? 0;
}
