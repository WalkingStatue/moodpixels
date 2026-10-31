import AsyncStorage from '@react-native-async-storage/async-storage';
import { DatabaseSync } from 'node:sqlite';
import { drizzle } from 'drizzle-orm/expo-sqlite';
import type { SQLiteDatabase } from 'expo-sqlite';
import { syncDefaultMoods, finishFreshMoodSetup, SEED_VERSION } from '../db/seed';
import { restoreBackupRows } from '../db/restore';
import { parseBackup } from '../lib/backup';
import { moodColors } from '../components/MoodFace';

jest.mock('../db/db', () => ({ get db() { return mockDb; } }));
jest.mock('uuid', () => ({ v4: () => `generated-${mockId++}` }));

let mockId = 0;
let mockDb: ReturnType<typeof drizzle>;
let sqlite: DatabaseSync;

// Exercise Drizzle's real Expo transaction/session against SQLite; only its
// native prepareSync transport is replaced with Node's synchronous SQLite.
function makeDb(database: DatabaseSync) {
  const client = {
    prepareSync(query: string) {
      return {
        executeSync(params: (string | number | null)[]) {
          const stmt = database.prepare(query);
          if (/^\s*select\b/i.test(query)) {
            const rows = stmt.all(...params);
            return { getAllSync: () => rows, getFirstSync: () => rows[0] };
          }
          const result = stmt.run(...params);
          return { changes: Number(result.changes), lastInsertRowId: Number(result.lastInsertRowid) };
        },
        executeForRawResultSync(params: (string | number | null)[]) {
          const stmt = database.prepare(query);
          return { getAllSync: () => stmt.all(...params).map((row) => Object.values(row)) };
        },
      };
    },
  };
  return drizzle(client as unknown as SQLiteDatabase);
}

beforeEach(async () => {
  mockId = 0;
  await AsyncStorage.clear();
  await AsyncStorage.setItem('moodpixels_modified_backfill', '1');
  await AsyncStorage.setItem('moodpixels_modified_backfill_v2', '1');
  sqlite = new DatabaseSync(':memory:');
  sqlite.exec(`CREATE TABLE restore_state (id INTEGER PRIMARY KEY, seed_version INTEGER NOT NULL);
  CREATE TABLE mood_definitions (
    id TEXT PRIMARY KEY NOT NULL, label TEXT NOT NULL, color_hex TEXT NOT NULL,
    icon TEXT NOT NULL, emotion TEXT, valence INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL, is_default INTEGER NOT NULL,
    is_archived INTEGER NOT NULL DEFAULT 0, is_user_modified INTEGER NOT NULL DEFAULT 0
  );
  INSERT INTO mood_definitions VALUES ('existing', 'Normal', '#000000', '', 'normal', 0, 99, 1, 0, 0);
  INSERT INTO mood_definitions VALUES ('stale', 'Obsolete', '#000000', '', 'normal', 0, 98, 1, 0, 0);
  INSERT INTO mood_definitions VALUES ('custom', 'My mood', '#000000', 'happy', NULL, 0, 97, 0, 0, 0);`);
  mockDb = makeDb(sqlite);
});

afterEach(() => sqlite.close());

it('rolls back prior updates when a later insert fails and leaves the seed version unset', async () => {
  const before = sqlite.prepare('SELECT * FROM mood_definitions ORDER BY id').all();
  sqlite.exec(`CREATE TRIGGER fail_insert BEFORE INSERT ON mood_definitions
    BEGIN SELECT RAISE(ABORT, 'injected insert failure'); END;`);
  await expect(syncDefaultMoods()).rejects.toThrow();
  expect(sqlite.prepare('SELECT * FROM mood_definitions ORDER BY id').all()).toEqual(before);
  expect(await AsyncStorage.getItem('moodpixels_seed_version')).toBeNull();
});


it.each([
  ['stale archive', "NEW.id = 'stale' AND NEW.is_archived = 1"],
  ['custom emotion backfill', "NEW.id = 'custom' AND NEW.emotion IS NOT NULL"],
])('rolls back all earlier writes when %s fails, then succeeds on retry', async (_phase, condition) => {
  const before = sqlite.prepare('SELECT * FROM mood_definitions ORDER BY id').all();
  sqlite.exec(`CREATE TRIGGER fail_phase BEFORE UPDATE ON mood_definitions WHEN ${condition}
    BEGIN SELECT RAISE(ABORT, 'injected phase failure'); END;`);
  await expect(syncDefaultMoods()).rejects.toThrow();
  expect(sqlite.prepare('SELECT * FROM mood_definitions ORDER BY id').all()).toEqual(before);
  expect(await AsyncStorage.getItem('moodpixels_seed_version')).toBeNull();

  sqlite.exec('DROP TRIGGER fail_phase');
  await syncDefaultMoods();
  expect(await AsyncStorage.getItem('moodpixels_seed_version')).toBe(String(SEED_VERSION));
  expect(sqlite.prepare("SELECT is_archived FROM mood_definitions WHERE id = 'stale'").get()?.is_archived).toBe(1);
  expect(sqlite.prepare("SELECT emotion FROM mood_definitions WHERE id = 'custom'").get()?.emotion).toBe('happy');
  expect(sqlite.prepare('SELECT count(*) AS count FROM mood_definitions WHERE is_default = 1 AND is_archived = 0').get()?.count).toBe(27);
});


it('recovers after a restore commit without changing or adding mood rows', async () => {
  const before = sqlite.prepare('SELECT * FROM mood_definitions ORDER BY id').all();
  await finishFreshMoodSetup();
  expect(sqlite.prepare('SELECT * FROM mood_definitions ORDER BY id').all()).toEqual(before);
  expect(await AsyncStorage.getItem('moodpixels_seed_version')).toBe(String(SEED_VERSION));
  await syncDefaultMoods();
  expect(sqlite.prepare('SELECT * FROM mood_definitions ORDER BY id').all()).toEqual(before);
});

it('seeds an empty database when the restore flow is left without importing', async () => {
  sqlite.exec('DELETE FROM mood_definitions');
  await finishFreshMoodSetup();
  expect(sqlite.prepare('SELECT count(*) AS count FROM mood_definitions').get()?.count).toBe(27);
});

const restoredMood = { id: 'backup-id', label: 'Restored', colorHex: '#123456', icon: '', emotion: null, valence: 0, sortOrder: 1, isDefault: false, isArchived: false, isUserModified: false };
const restoredEntry = { date: '2026-01-01', note: 'saved', createdAt: 'now', updatedAt: 'now' };
const restoredLink = { dayEntryDate: restoredEntry.date, moodId: restoredMood.id, loggedOrder: 0 };

it('recovers quarantined links from a backup without replacing an existing day', () => {
  sqlite.exec(`CREATE TABLE day_entries (date TEXT PRIMARY KEY, note TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE day_entry_moods (day_entry_date TEXT NOT NULL, mood_id TEXT NOT NULL, logged_order INTEGER NOT NULL, PRIMARY KEY(day_entry_date, mood_id));
    CREATE TABLE orphaned_entry_moods (day_entry_date TEXT NOT NULL, mood_id TEXT NOT NULL, logged_order INTEGER NOT NULL, PRIMARY KEY(day_entry_date, mood_id));
    INSERT INTO day_entries VALUES ('2026-01-01', 'current note', 'now', 'now');
    INSERT INTO orphaned_entry_moods VALUES ('2026-01-01', 'backup-id', 3);`);
  restoreBackupRows([restoredMood], [], [restoredLink]);
  expect(sqlite.prepare('SELECT note FROM day_entries').get()?.note).toBe('current note');
  expect(sqlite.prepare('SELECT mood_id, logged_order FROM day_entry_moods').all()).toEqual([{ mood_id: 'backup-id', logged_order: 3 }]);
  expect(sqlite.prepare('SELECT * FROM orphaned_entry_moods').all()).toHaveLength(0);
});

it('does not add restored mood links to a day created after preview', () => {
  sqlite.exec(`CREATE TABLE day_entries (date TEXT PRIMARY KEY, note TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE day_entry_moods (day_entry_date TEXT NOT NULL, mood_id TEXT NOT NULL, logged_order INTEGER NOT NULL, PRIMARY KEY(day_entry_date, mood_id));
    INSERT INTO day_entries VALUES ('2026-01-01', 'existing', 'now', 'now');
    INSERT INTO day_entry_moods VALUES ('2026-01-01', 'existing', 0);`);
  restoreBackupRows([restoredMood], [restoredEntry], [restoredLink]);
  expect(sqlite.prepare('SELECT note FROM day_entries').get()?.note).toBe('existing');
  expect(sqlite.prepare('SELECT mood_id FROM day_entry_moods').all()).toEqual([{ mood_id: 'existing' }]);
});

it('replaces an existing day only when explicitly requested', () => {
  sqlite.exec(`CREATE TABLE day_entries (date TEXT PRIMARY KEY, note TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE day_entry_moods (day_entry_date TEXT NOT NULL, mood_id TEXT NOT NULL, logged_order INTEGER NOT NULL, PRIMARY KEY(day_entry_date, mood_id));
    INSERT INTO day_entries VALUES ('2026-01-01', 'current', 'now', 'now');
    INSERT INTO day_entry_moods VALUES ('2026-01-01', 'existing', 0);`);
  restoreBackupRows([restoredMood], [restoredEntry], [restoredLink], undefined, new Set(['2026-01-01']));
  expect(sqlite.prepare('SELECT note FROM day_entries').get()?.note).toBe('saved');
  expect(sqlite.prepare('SELECT mood_id FROM day_entry_moods').all()).toEqual([{ mood_id: 'backup-id' }]);
});

it('rolls back replacement if restoring a mood link fails', () => {
  sqlite.exec(`CREATE TABLE day_entries (date TEXT PRIMARY KEY, note TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE day_entry_moods (day_entry_date TEXT NOT NULL, mood_id TEXT NOT NULL, logged_order INTEGER NOT NULL, PRIMARY KEY(day_entry_date, mood_id));
    INSERT INTO day_entries VALUES ('2026-01-01', 'current', 'now', 'now');
    INSERT INTO day_entry_moods VALUES ('2026-01-01', 'existing', 0);
    CREATE TRIGGER fail_link BEFORE INSERT ON day_entry_moods BEGIN SELECT RAISE(ABORT, 'injected'); END;`);
  expect(() => restoreBackupRows([restoredMood], [restoredEntry], [restoredLink], undefined, new Set(['2026-01-01']))).toThrow();
  expect(sqlite.prepare('SELECT note FROM day_entries').get()?.note).toBe('current');
  expect(sqlite.prepare('SELECT mood_id FROM day_entry_moods').all()).toEqual([{ mood_id: 'existing' }]);
});

it('preserves a legacy renamed default with its original emotion and color across a seed upgrade', async () => {
  sqlite.exec(`CREATE TABLE day_entries (date TEXT PRIMARY KEY, note TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE day_entry_moods (day_entry_date TEXT NOT NULL, mood_id TEXT NOT NULL, logged_order INTEGER NOT NULL, PRIMARY KEY(day_entry_date, mood_id));
    DELETE FROM mood_definitions;`);
  const parsed = parseBackup({ moods: [{ id: 'renamed', label: 'My happy', colorHex: moodColors.happy, icon: '', emotion: 'happy', sortOrder: 1, isDefault: true, isArchived: false }], entries: [], entryMoods: [] });
  if (!parsed.ok) throw new Error(parsed.error);
  restoreBackupRows(parsed.backup.moods, [], [], SEED_VERSION);
  await AsyncStorage.clear();
  sqlite.prepare('UPDATE restore_state SET seed_version = ?').run(SEED_VERSION - 1);
  await syncDefaultMoods();
  expect(sqlite.prepare("SELECT label, is_archived, is_user_modified FROM mood_definitions WHERE id = 'renamed'").get()).toEqual({ label: 'My happy', is_archived: 0, is_user_modified: 1 });
});

it.each([false, true])('restore transaction preserves IDs and rolls back on failure: %s', (fail) => {
  sqlite.exec(`PRAGMA foreign_keys = ON;
    CREATE TABLE day_entries (date TEXT PRIMARY KEY, note TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE day_entry_moods (day_entry_date TEXT NOT NULL REFERENCES day_entries(date), mood_id TEXT NOT NULL REFERENCES mood_definitions(id), logged_order INTEGER NOT NULL, PRIMARY KEY(day_entry_date, mood_id));`);
  const before = sqlite.prepare('SELECT * FROM mood_definitions ORDER BY id').all();
  if (fail) sqlite.exec("CREATE TRIGGER fail_link BEFORE INSERT ON day_entry_moods BEGIN SELECT RAISE(ABORT, 'injected'); END");
  if (fail) {
    expect(() => restoreBackupRows([restoredMood], [restoredEntry], [restoredLink])).toThrow();
    expect(sqlite.prepare('SELECT * FROM mood_definitions ORDER BY id').all()).toEqual(before);
    expect(sqlite.prepare('SELECT * FROM day_entries').all()).toHaveLength(0);
  } else {
    expect(restoreBackupRows([restoredMood], [restoredEntry], [restoredLink])).toEqual({ addedMoods: 1, addedEntries: 1 });
    expect(sqlite.prepare('SELECT mood_id, day_entry_date FROM day_entry_moods').get()).toEqual({ mood_id: 'backup-id', day_entry_date: '2026-01-01' });
  }
});


it.each([false, true])('committed fresh restore survives restart including empty=%s', async (empty) => {
  sqlite.exec(`CREATE TABLE day_entries (date TEXT PRIMARY KEY, note TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE day_entry_moods (day_entry_date TEXT NOT NULL, mood_id TEXT NOT NULL, logged_order INTEGER NOT NULL, PRIMARY KEY(day_entry_date, mood_id));
    DELETE FROM mood_definitions;`);
  restoreBackupRows(empty ? [] : [restoredMood], empty ? [] : [restoredEntry], empty ? [] : [restoredLink], SEED_VERSION);
  const before = sqlite.prepare('SELECT * FROM mood_definitions').all();
  await AsyncStorage.clear(); // crash before AsyncStorage handoff completion
  await syncDefaultMoods();
  if (empty) {
    expect(sqlite.prepare('SELECT count(*) AS c FROM mood_definitions').get()?.c).toBe(27);
  } else {
    expect(sqlite.prepare('SELECT * FROM mood_definitions').all()).toEqual(before);
  }
  expect(sqlite.prepare('SELECT count(*) AS c FROM day_entry_moods').get()?.c).toBe(empty ? 0 : 1);
  await finishFreshMoodSetup();
  expect(sqlite.prepare('SELECT count(*) AS c FROM mood_definitions').get()?.c).toBe(empty ? 27 : 1);
});

it('retries empty-restore seeding after an interrupted transaction', async () => {
  sqlite.exec(`CREATE TABLE day_entries (date TEXT PRIMARY KEY, note TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE day_entry_moods (day_entry_date TEXT NOT NULL, mood_id TEXT NOT NULL, logged_order INTEGER NOT NULL, PRIMARY KEY(day_entry_date, mood_id));
    DELETE FROM mood_definitions;`);
  restoreBackupRows([], [], [], SEED_VERSION);
  sqlite.exec("CREATE TRIGGER fail_seed BEFORE INSERT ON mood_definitions BEGIN SELECT RAISE(ABORT, 'injected'); END");
  await expect(finishFreshMoodSetup()).rejects.toThrow();
  expect(sqlite.prepare('SELECT count(*) AS c FROM mood_definitions').get()?.c).toBe(0);
  sqlite.exec('DROP TRIGGER fail_seed');
  await AsyncStorage.clear();
  await syncDefaultMoods();
  expect(sqlite.prepare('SELECT count(*) AS c FROM mood_definitions').get()?.c).toBe(27);
});

it.each([1, 3])('restores legacy format %s fields before an interrupted handoff', async (version) => {
  sqlite.exec(`CREATE TABLE day_entries (date TEXT PRIMARY KEY, note TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE day_entry_moods (day_entry_date TEXT NOT NULL, mood_id TEXT NOT NULL, logged_order INTEGER NOT NULL, PRIMARY KEY(day_entry_date, mood_id));
    DELETE FROM mood_definitions;`);
  const parsed = parseBackup({ version, moods: [{ id: 'happy-id', label: 'Happy', colorHex: '#123456', icon: '', emotion: 'happy', sortOrder: 1, isDefault: true, isArchived: true, ...(version >= 3 ? { isUserModified: true } : {}) }, { ...restoredMood }], entries: [restoredEntry], entryMoods: [{ ...restoredLink, moodId: 'happy-id' }] });
  if (!parsed.ok) throw new Error(parsed.error);
  restoreBackupRows(parsed.backup.moods, parsed.backup.entries, parsed.backup.entryMoods, SEED_VERSION);
  await AsyncStorage.clear();
  await syncDefaultMoods();
  expect(sqlite.prepare("SELECT id, color_hex, valence, is_archived, is_user_modified FROM mood_definitions WHERE id = 'happy-id'").get()).toEqual({ id: 'happy-id', color_hex: '#123456', valence: 2, is_archived: 1, is_user_modified: 1 });
  expect(sqlite.prepare("SELECT valence FROM mood_definitions WHERE id = 'backup-id'").get()?.valence).toBe(0);
  expect(sqlite.prepare('SELECT mood_id FROM day_entry_moods').get()?.mood_id).toBe('happy-id');
  await finishFreshMoodSetup();
  expect(sqlite.prepare('SELECT count(*) AS c FROM mood_definitions').get()?.c).toBe(2);
});

it('rolls back the restore marker with failed rows and succeeds on retry', async () => {
  sqlite.exec(`CREATE TABLE day_entries (date TEXT PRIMARY KEY, note TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE day_entry_moods (day_entry_date TEXT NOT NULL, mood_id TEXT NOT NULL, logged_order INTEGER NOT NULL, PRIMARY KEY(day_entry_date, mood_id));
    CREATE TRIGGER fail_link BEFORE INSERT ON day_entry_moods BEGIN SELECT RAISE(ABORT, 'injected'); END;`);
  expect(() => restoreBackupRows([restoredMood], [restoredEntry], [restoredLink], SEED_VERSION)).toThrow();
  expect(sqlite.prepare('SELECT * FROM restore_state').all()).toHaveLength(0);
  expect(sqlite.prepare("SELECT * FROM mood_definitions WHERE id = 'backup-id'").all()).toHaveLength(0);
  sqlite.exec('DROP TRIGGER fail_link');
  restoreBackupRows([restoredMood], [restoredEntry], [restoredLink], SEED_VERSION);
  expect(sqlite.prepare('SELECT seed_version FROM restore_state').get()?.seed_version).toBe(SEED_VERSION);
  expect(sqlite.prepare('SELECT mood_id FROM day_entry_moods').get()?.mood_id).toBe('backup-id');
});


it('preserves ambiguous pre-emotion backup choices through a later seed upgrade', async () => {
  sqlite.exec(`CREATE TABLE day_entries (date TEXT PRIMARY KEY, note TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE day_entry_moods (day_entry_date TEXT NOT NULL, mood_id TEXT NOT NULL, logged_order INTEGER NOT NULL, PRIMARY KEY(day_entry_date, mood_id));
    DELETE FROM mood_definitions;`);
  const parsed = parseBackup({ moods: [
    { id: 'old-happy', label: 'Happy', colorHex: '#123456', icon: '', sortOrder: 1, isDefault: true, isArchived: false },
    { id: 'old-renamed', label: 'My renamed mood', colorHex: '#abcdef', icon: '', sortOrder: 2, isDefault: true, isArchived: false },
  ], entries: [restoredEntry], entryMoods: [{ ...restoredLink, moodId: 'old-happy' }] });
  if (!parsed.ok) throw new Error(parsed.error);
  restoreBackupRows(parsed.backup.moods, parsed.backup.entries, parsed.backup.entryMoods, SEED_VERSION);
  await AsyncStorage.clear();
  await syncDefaultMoods();
  sqlite.prepare('UPDATE restore_state SET seed_version = ?').run(SEED_VERSION - 1);
  await AsyncStorage.setItem('moodpixels_seed_version', String(SEED_VERSION - 1));
  await syncDefaultMoods();
  expect(sqlite.prepare("SELECT label, color_hex, emotion, is_archived, is_user_modified FROM mood_definitions WHERE id = 'old-happy'").get()).toEqual({ label: 'Happy', color_hex: '#123456', emotion: null, is_archived: 0, is_user_modified: 1 });
  expect(sqlite.prepare("SELECT label, color_hex, is_archived, is_user_modified FROM mood_definitions WHERE id = 'old-renamed'").get()).toEqual({ label: 'My renamed mood', color_hex: '#abcdef', is_archived: 0, is_user_modified: 1 });
  expect(sqlite.prepare('SELECT mood_id FROM day_entry_moods').get()?.mood_id).toBe('old-happy');
});


it('restores legacy custom faces without losing IDs or explicit emotions', async () => {
  sqlite.exec(`CREATE TABLE day_entries (date TEXT PRIMARY KEY, note TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE day_entry_moods (day_entry_date TEXT NOT NULL, mood_id TEXT NOT NULL, logged_order INTEGER NOT NULL, PRIMARY KEY(day_entry_date, mood_id));
    DELETE FROM mood_definitions;`);
  const base = { colorHex: '#123456', sortOrder: 1, isDefault: false, isArchived: false };
  const parsed = parseBackup({ moods: [
    { ...base, id: 'renamed', label: 'My renamed mood', icon: 'happy' },
    { ...base, id: 'explicit', label: 'Explicit', icon: 'happy', emotion: 'sad' },
    { ...base, id: 'unknown', label: 'Unrecognised', icon: 'unknown-face' },
  ], entries: [restoredEntry], entryMoods: [{ ...restoredLink, moodId: 'renamed' }] });
  if (!parsed.ok) throw new Error(parsed.error);
  restoreBackupRows(parsed.backup.moods, parsed.backup.entries, parsed.backup.entryMoods, SEED_VERSION);
  await AsyncStorage.clear();
  await syncDefaultMoods();
  expect(sqlite.prepare('SELECT id, icon, emotion FROM mood_definitions ORDER BY id').all()).toEqual([
    { id: 'explicit', icon: 'happy', emotion: 'sad' },
    { id: 'renamed', icon: 'happy', emotion: 'happy' },
    { id: 'unknown', icon: 'unknown-face', emotion: null },
  ]);
  expect(sqlite.prepare('SELECT mood_id FROM day_entry_moods').get()?.mood_id).toBe('renamed');
});


it('protects ambiguous legacy defaults even when the old backfill already ran', async () => {
  await AsyncStorage.removeItem('moodpixels_modified_backfill_v2');
  sqlite.exec(`DELETE FROM mood_definitions;
    CREATE TABLE day_entry_moods (day_entry_date TEXT NOT NULL, mood_id TEXT NOT NULL, logged_order INTEGER NOT NULL);
    INSERT INTO mood_definitions VALUES ('renamed', 'My happy', '${moodColors.happy}', '', 'happy', 2, 1, 1, 0, 0);
    INSERT INTO mood_definitions VALUES ('unknown', 'Happy', '#123456', '', 'unknown-face', 2, 2, 1, 0, 0);
    INSERT INTO day_entry_moods VALUES ('2026-01-01', 'renamed', 0);`);
  await AsyncStorage.setItem('moodpixels_seed_version', String(SEED_VERSION - 1));
  await syncDefaultMoods();
  expect(sqlite.prepare("SELECT label, color_hex, emotion, is_archived, is_user_modified FROM mood_definitions WHERE id = 'renamed'").get()).toEqual({ label: 'My happy', color_hex: moodColors.happy, emotion: 'happy', is_archived: 0, is_user_modified: 1 });
  expect(sqlite.prepare("SELECT label, color_hex, emotion, is_archived, is_user_modified FROM mood_definitions WHERE id = 'unknown'").get()).toEqual({ label: 'Happy', color_hex: '#123456', emotion: 'unknown-face', is_archived: 0, is_user_modified: 1 });
  expect(sqlite.prepare('SELECT mood_id FROM day_entry_moods').get()?.mood_id).toBe('renamed');
  expect(await AsyncStorage.getItem('moodpixels_modified_backfill_v2')).toBe('1');
  const afterUpgrade = sqlite.prepare('SELECT * FROM mood_definitions ORDER BY id').all();
  await syncDefaultMoods();
  expect(sqlite.prepare('SELECT * FROM mood_definitions ORDER BY id').all()).toEqual(afterUpgrade);
});
