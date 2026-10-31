import { sweepOrphanRows } from '../lib/dbHealth';
import { expoDb } from '../db/db';

jest.mock('../db/db', () => ({
  expoDb: {
    getAllSync: jest.fn(),
    runSync: jest.fn(),
    execSync: jest.fn(),
    withTransactionSync: jest.fn((fn: () => void) => fn()),
  },
  db: {},
}));

describe('dbHealth · sweepOrphanRows', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns 0 and does not delete when there are no orphan rows', () => {
    (expoDb.getAllSync as jest.Mock).mockReturnValue([]);

    const count = sweepOrphanRows();

    expect(count).toBe(0);
    expect(expoDb.getAllSync).toHaveBeenCalledWith(
      'PRAGMA foreign_key_check(day_entry_moods)',
    );
    expect(expoDb.runSync).not.toHaveBeenCalled();
  });

  it('quarantines orphan rows before deleting them and returns count', () => {
    (expoDb.getAllSync as jest.Mock).mockReturnValue([
      { rowid: 12 },
      { rowid: 45 },
      { rowid: 99 },
    ]);

    const count = sweepOrphanRows();

    expect(count).toBe(3);
    expect(expoDb.runSync).toHaveBeenCalledTimes(2);
    expect(expoDb.runSync).toHaveBeenNthCalledWith(1,
      expect.stringContaining('INSERT OR IGNORE INTO orphaned_entry_moods'), [12, 45, 99]);
    expect(expoDb.runSync).toHaveBeenCalledWith(
      'DELETE FROM day_entry_moods WHERE rowid IN (?,?,?)',
      [12, 45, 99],
    );
  });

  it('batches deletes when there are more than 500 orphan rows', () => {
    const mockViolations = Array.from({ length: 650 }, (_, i) => ({ rowid: i + 1 }));
    (expoDb.getAllSync as jest.Mock).mockReturnValue(mockViolations);

    const count = sweepOrphanRows();

    expect(count).toBe(650);
    expect(expoDb.runSync).toHaveBeenCalledTimes(4);

    // First batch: 500 items
    expect((expoDb.runSync as jest.Mock).mock.calls[0][1]).toHaveLength(500);
    // Second batch: 150 items
    expect((expoDb.runSync as jest.Mock).mock.calls[2][1]).toHaveLength(150);
  });
});
