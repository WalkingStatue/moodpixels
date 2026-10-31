import { db } from './db';
import { moodDefinitions, dayEntries, dayEntryMoods, restoreState } from './schema';
import type { BackupMood, BackupEntry, BackupEntryMood } from '../lib/backup';

/** Insert an additive restore as one atomic SQLite transaction. */
export function restoreBackupRows(moods: BackupMood[], entries: BackupEntry[], entryMoods: BackupEntryMood[], freshSeedVersion?: number): { addedMoods: number; addedEntries: number } {
  let added = 0;
  const insertedDates = new Set<string>();
  db.transaction((tx) => {
    if (freshSeedVersion !== undefined) {
      tx.insert(restoreState).values({ id: 1, seedVersion: freshSeedVersion })
        .onConflictDoUpdate({ target: restoreState.id, set: { seedVersion: freshSeedVersion } }).run();
    }
    for (const mood of moods) {
      added += tx.insert(moodDefinitions).values(mood).onConflictDoNothing().run().changes;
    }
    for (const entry of entries) {
      if (tx.insert(dayEntries).values(entry).onConflictDoNothing().run().changes > 0) insertedDates.add(entry.date);
    }
    for (const entryMood of entryMoods) {
      if (insertedDates.has(entryMood.dayEntryDate)) tx.insert(dayEntryMoods).values(entryMood).onConflictDoNothing().run();
    }
  });
  return { addedMoods: added, addedEntries: insertedDates.size };
}
