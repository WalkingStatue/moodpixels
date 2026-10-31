import { sqliteTable, text, integer, primaryKey } from 'drizzle-orm/sqlite-core';

export const moodDefinitions = sqliteTable('mood_definitions', {
  id: text('id').primaryKey(),
  label: text('label').notNull(),
  colorHex: text('color_hex').notNull(),
  icon: text('icon').notNull(),
  /**
   * MoodFace `EmotionName`. Nullable for rows created before this column
   * existed; `labelToEmotion()` backfills those on first launch. Replaces the
   * old habit of storing an EmotionName in `icon`, which left `icon` meaning
   * either an emoji or an emotion depending on who wrote the row.
   */
  emotion: text('emotion'),
  /**
   * How pleasant the mood is, -2 to +2 (see db/defaultMoods.ts).
   *
   * Moods are otherwise an unordered set, which made "was this month better
   * than last?" unanswerable. Defaults to 0 so a custom mood — or an existing
   * row at migration time — is neutral rather than accidentally weighted.
   */
  valence: integer('valence').notNull().default(0),
  sortOrder: integer('sort_order').notNull(),
  isDefault: integer('is_default', { mode: 'boolean' }).notNull(),
  isArchived: integer('is_archived', { mode: 'boolean' }).notNull().default(false),
  /**
   * Set once the user has touched this BUILT-IN mood — renamed it, recoloured
   * it, changed its face, or archived it.
   *
   * `syncDefaultMoods()` updates default rows in place whenever SEED_VERSION
   * bumps, which silently reverted anyone's edit to one of the 27 built-ins the
   * next time we shipped a palette change. This flag is what makes that update
   * skip them. Irrelevant for user-created moods, which the seed never touches
   * at all.
   */
  isUserModified: integer('is_user_modified', { mode: 'boolean' }).notNull().default(false),
});

export const dayEntries = sqliteTable('day_entries', {
  date: text('date').primaryKey(),           // YYYY-MM-DD
  note: text('note'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const dayEntryMoods = sqliteTable('day_entry_moods', {
  dayEntryDate: text('day_entry_date').notNull().references(() => dayEntries.date),
  moodId: text('mood_id').notNull().references(() => moodDefinitions.id),
  loggedOrder: integer('logged_order').notNull(),
}, (t) => ({
  pk: primaryKey({ columns: [t.dayEntryDate, t.moodId] }),
}));

/** Committed alongside a fresh-install restore, including an empty backup. */
export const restoreState = sqliteTable('restore_state', {
  id: integer('id').primaryKey(),
  seedVersion: integer('seed_version').notNull(),
});
