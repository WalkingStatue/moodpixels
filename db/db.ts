import { drizzle } from 'drizzle-orm/expo-sqlite';
import * as SQLite from 'expo-sqlite';

export const DATABASE_NAME = 'moodpixels.db';

// enableChangeListener is required so Drizzle's useLiveQuery receives change
// events and re-renders (grid/stats) live on writes — without it the UI only
// updates on a full reload.
export const expoDb = SQLite.openDatabaseSync(DATABASE_NAME, { enableChangeListener: true });

/**
 * Connection pragmas, applied once at module load.
 *
 * `foreign_keys` is OFF by default in SQLite — and therefore in expo-sqlite —
 * which is not a harmless default here. `day_entry_moods.mood_id` references
 * `mood_definitions.id`, and the grid reads the two through a `leftJoin` that
 * skips rows with no matching mood. An unenforced reference is not an error, it
 * is a day that silently vanishes from the grid. Enforcing the constraint turns
 * that class of bug into a failed write.
 *
 * `journal_mode = WAL` lets the live-query reads proceed while a write is in
 * flight, instead of the reader and writer blocking each other. It is a
 * persistent property of the database file, so re-applying it is a no-op after
 * the first run.
 */
expoDb.execSync('PRAGMA journal_mode = WAL');
expoDb.execSync('PRAGMA foreign_keys = ON');

export const db = drizzle(expoDb);
