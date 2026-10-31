import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  BACKUP_STALE_DAYS,
  MIN_ENTRIES_TO_NUDGE,
  backupNudge,
  daysSinceBackup,
  loadLastBackupAt,
  recordBackup,
} from '../lib/backupReminder';

const DAY = 86_400_000;
const NOW = 1_800_000_000_000;

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('backupNudge', () => {
  it('says nothing to someone with barely any data', () => {
    // Three days in there is nothing to lose, and a prompt reads as noise.
    expect(backupNudge({ lastBackupAt: null, entryCount: 3, now: NOW })).toBe('none');
  });

  it('nudges once there is enough to lose and no backup exists', () => {
    expect(
      backupNudge({ lastBackupAt: null, entryCount: MIN_ENTRIES_TO_NUDGE, now: NOW }),
    ).toBe('never');
  });

  it('stays quiet while a backup is fresh', () => {
    expect(backupNudge({ lastBackupAt: NOW - 5 * DAY, entryCount: 40, now: NOW })).toBe('none');
  });

  it('nudges once the backup goes stale', () => {
    expect(
      backupNudge({ lastBackupAt: NOW - (BACKUP_STALE_DAYS + 1) * DAY, entryCount: 40, now: NOW }),
    ).toBe('stale');
  });

  it('nudges exactly at the threshold', () => {
    expect(
      backupNudge({ lastBackupAt: NOW - BACKUP_STALE_DAYS * DAY, entryCount: 40, now: NOW }),
    ).toBe('stale');
  });

  it('stays quiet if the clock moved backwards', () => {
    // A wrong nag is worse than a late one.
    expect(backupNudge({ lastBackupAt: NOW + 10 * DAY, entryCount: 40, now: NOW })).toBe('none');
  });

  it('honours a custom staleness window', () => {
    expect(
      backupNudge({ lastBackupAt: NOW - 3 * DAY, entryCount: 40, now: NOW, staleDays: 1 }),
    ).toBe('stale');
  });

  it('never nudges an empty journal, however old the backup', () => {
    expect(
      backupNudge({ lastBackupAt: NOW - 400 * DAY, entryCount: 0, now: NOW }),
    ).toBe('none');
  });
});

describe('daysSinceBackup', () => {
  it('counts whole days', () => {
    expect(daysSinceBackup(NOW - 3 * DAY, NOW)).toBe(3);
    expect(daysSinceBackup(NOW - 3.9 * DAY, NOW)).toBe(3);
  });

  it('is 0 for a backup taken today', () => {
    expect(daysSinceBackup(NOW - 1000, NOW)).toBe(0);
  });

  it('never goes negative when the clock moved backwards', () => {
    expect(daysSinceBackup(NOW + 5 * DAY, NOW)).toBe(0);
  });

  it('is null when there has never been a backup', () => {
    expect(daysSinceBackup(null, NOW)).toBeNull();
  });
});

describe('storage', () => {
  it('round-trips a backup timestamp', async () => {
    await recordBackup(NOW);
    expect(await loadLastBackupAt()).toBe(NOW);
  });

  it('is null before any backup', async () => {
    expect(await loadLastBackupAt()).toBeNull();
  });

  it('does not treat an older share-sheet attempt as a confirmed backup', async () => {
    await AsyncStorage.setItem('moodpixels_last_backup_at', String(NOW));
    expect(await loadLastBackupAt()).toBeNull();
  });

  it('treats an unusable stored value as no backup', async () => {
    for (const bad of ['', 'yesterday', '0', '-5', 'NaN']) {
      await AsyncStorage.setItem('moodpixels_last_confirmed_backup_at', bad);
      expect(await loadLastBackupAt()).toBeNull();
    }
  });
});
