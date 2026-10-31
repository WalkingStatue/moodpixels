import { db } from './db';
import { moodDefinitions, dayEntries, dayEntryMoods, restoreState } from './schema';
import type { BackupMood, BackupEntry, BackupEntryMood } from '../lib/backup';
import { sql } from 'drizzle-orm';

/** Insert an additive restore as one atomic SQLite transaction. */
export function restoreBackupRows(moods: BackupMood[], entries: BackupEntry[], entryMoods: BackupEntryMood[], freshSeedVersion?: number, replaceDates: ReadonlySet<string> = new Set()): { addedMoods: number; addedEntries: number } {
  let added = 0;
  const insertedDates = new Set<string>();
  db.transaction((tx) => {
    tx.run(sql`CREATE TABLE IF NOT EXISTS orphaned_entry_moods (day_entry_date TEXT NOT NULL, mood_id TEXT NOT NULL, logged_order INTEGER NOT NULL, PRIMARY KEY (day_entry_date, mood_id))`);
    if (freshSeedVersion !== undefined) {
      tx.insert(restoreState).values({ id: 1, seedVersion: freshSeedVersion })
        .onConflictDoUpdate({ target: restoreState.id, set: { seedVersion: freshSeedVersion } }).run();
    }
    for (const mood of moods) {
      added += tx.insert(moodDefinitions).values(mood).onConflictDoNothing().run().changes;
    }
    for (const entry of entries) {
      if (replaceDates.has(entry.date)) {
        tx.delete(dayEntryMoods).where(sql`${dayEntryMoods.dayEntryDate} = ${entry.date}`).run();
        tx.run(sql`DELETE FROM orphaned_entry_moods WHERE day_entry_date = ${entry.date}`);
        tx.insert(dayEntries).values(entry).onConflictDoUpdate({ target: dayEntries.date, set: { note: entry.note, createdAt: entry.createdAt, updatedAt: entry.updatedAt } }).run();
        insertedDates.add(entry.date);
      } else if (tx.insert(dayEntries).values(entry).onConflictDoNothing().run().changes > 0) insertedDates.add(entry.date);
    }
    for (const entryMood of entryMoods) {
      if (insertedDates.has(entryMood.dayEntryDate)) tx.insert(dayEntryMoods).values(entryMood).onConflictDoNothing().run();
      // Only recover a quarantined link if this backup also contains it.
      tx.run(sql`INSERT OR IGNORE INTO day_entry_moods (day_entry_date, mood_id, logged_order)
        SELECT q.day_entry_date, q.mood_id, q.logged_order FROM orphaned_entry_moods q
        WHERE q.day_entry_date = ${entryMood.dayEntryDate} AND q.mood_id = ${entryMood.moodId}
        AND EXISTS (SELECT 1 FROM day_entries d WHERE d.date = q.day_entry_date)
        AND EXISTS (SELECT 1 FROM mood_definitions m WHERE m.id = q.mood_id)`);
      tx.run(sql`DELETE FROM orphaned_entry_moods WHERE day_entry_date = ${entryMood.dayEntryDate} AND mood_id = ${entryMood.moodId}
        AND EXISTS (SELECT 1 FROM day_entry_moods l WHERE l.day_entry_date = ${entryMood.dayEntryDate} AND l.mood_id = ${entryMood.moodId})`);
    }
  });
  return { addedMoods: added, addedEntries: insertedDates.size };
}
