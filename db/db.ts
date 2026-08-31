import { drizzle } from 'drizzle-orm/expo-sqlite';
import * as SQLite from 'expo-sqlite';

export const DATABASE_NAME = 'moodpixels.db';

// enableChangeListener is required so Drizzle's useLiveQuery receives change
// events and re-renders (grid/stats) live on writes — without it the UI only
// updates on a full reload.
export const expoDb = SQLite.openDatabaseSync(DATABASE_NAME, { enableChangeListener: true });
export const db = drizzle(expoDb);
