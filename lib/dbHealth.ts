/**
 * One-off health checks that clean up data integrity issues from before
 * foreign keys were enforced (see db/db.ts and TODO.md B2).
 *
 * These are pure SQLite operations that run against the raw connection,
 * not through Drizzle, because `PRAGMA foreign_key_check` is a pragma
 * and Drizzle does not surface pragma results.
 */
import { expoDb } from '../db/db';

/**
 * Find and remove orphan rows in `day_entry_moods` whose `mood_id` does
 * not point at a real `mood_definitions` row.
 *
 * Foreign keys are enforced on WRITE (see db/db.ts), but installs that
 * ran a broken import before B2 may still hold orphan rows. Those orphans
 * are invisible — the grid's `leftJoin` skips the day entirely — so they
 * are silent data loss. Deleting them is safe: restoring a backup that
 * contains the missing mood will re-insert the logged-mood rows it carried.
 *
 * @returns The number of orphan rows deleted.
 */
export function sweepOrphanRows(): number {
  // PRAGMA foreign_key_check(day_entry_moods) returns one row per FK
  // violation: (table, rowid, parent, fkid). We only need the rowids.
  const violations = expoDb.getAllSync<{ rowid: number }>(
    `PRAGMA foreign_key_check(day_entry_moods)`,
  );

  if (violations.length === 0) return 0;

  const rowids = violations.map((v) => v.rowid);

  // Delete in batches to stay well under SQLite's variable limit.
  const BATCH = 500;
  for (let i = 0; i < rowids.length; i += BATCH) {
    const batch = rowids.slice(i, i + BATCH);
    const placeholders = batch.map(() => '?').join(',');
    expoDb.runSync(
      `DELETE FROM day_entry_moods WHERE rowid IN (${placeholders})`,
      batch,
    );
  }

  return rowids.length;
}
