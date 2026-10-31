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
 * are silent data loss. Preserve their identities in a quarantine table so
 * a later backup can repair the original links without replacing the day.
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

  expoDb.withTransactionSync(() => {
    expoDb.execSync(`CREATE TABLE IF NOT EXISTS orphaned_entry_moods (
      day_entry_date TEXT NOT NULL, mood_id TEXT NOT NULL, logged_order INTEGER NOT NULL,
      PRIMARY KEY (day_entry_date, mood_id)
    )`);
    const BATCH = 500;
    for (let i = 0; i < rowids.length; i += BATCH) {
      const batch = rowids.slice(i, i + BATCH);
      const placeholders = batch.map(() => '?').join(',');
      expoDb.runSync(`INSERT OR IGNORE INTO orphaned_entry_moods SELECT day_entry_date, mood_id, logged_order FROM day_entry_moods WHERE rowid IN (${placeholders})`, batch);
      expoDb.runSync(`DELETE FROM day_entry_moods WHERE rowid IN (${placeholders})`, batch);
    }
  });

  return rowids.length;
}
