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
  sortOrder: integer('sort_order').notNull(),
  isDefault: integer('is_default', { mode: 'boolean' }).notNull(),
  isArchived: integer('is_archived', { mode: 'boolean' }).notNull().default(false),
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
