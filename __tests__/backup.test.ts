import {
  BACKUP_VERSION,
  backupFileName,
  buildBackup,
  isValidDateKey,
  isEditableDateKey,
  parseBackup,
  previewRestore,
  type BackupEntry,
  type BackupEntryMood,
  type BackupMood,
} from '../lib/backup';

describe('editable day routes', () => {
  it.each(['2026-02-30', '2026-10-04', '', undefined, ['2026-10-03']])('rejects invalid or future route %p', (value) => {
    expect(isEditableDateKey(value, '2026-10-03')).toBe(false);
  });
  it.each(['2026-10-03', '2024-02-29'])('allows today and real past dates %s', (value) => {
    expect(isEditableDateKey(value, '2026-10-03')).toBe(true);
  });
});

const MOOD: BackupMood = {
  id: 'mood-happy',
  label: 'Happy',
  colorHex: '#22C55E',
  icon: '',
  emotion: 'happy',
  valence: 2,
  sortOrder: 1,
  isDefault: true,
  isArchived: false,
  isUserModified: false,
};

const ENTRY: BackupEntry = {
  date: '2026-09-01',
  note: 'A good day',
  createdAt: '2026-09-01T20:00:00.000Z',
  updatedAt: '2026-09-01T20:00:00.000Z',
};

const ENTRY_MOOD: BackupEntryMood = {
  dayEntryDate: '2026-09-01',
  moodId: 'mood-happy',
  loggedOrder: 0,
};

const valid = () => ({
  version: BACKUP_VERSION,
  exportedAt: '2026-09-03T10:00:00.000Z',
  moods: [{ ...MOOD }],
  entries: [{ ...ENTRY }],
  entryMoods: [{ ...ENTRY_MOOD }],
});

/** Narrow to the success branch, failing loudly with the parser's message. */
function expectOk(result: ReturnType<typeof parseBackup>) {
  if (!result.ok) throw new Error(`expected a valid backup, got: ${result.error}`);
  return result;
}

function expectError(result: ReturnType<typeof parseBackup>) {
  if (result.ok) throw new Error('expected the backup to be rejected');
  return result.error;
}

describe('isValidDateKey', () => {
  it('accepts real calendar days', () => {
    expect(isValidDateKey('2026-09-03')).toBe(true);
    expect(isValidDateKey('2024-02-29')).toBe(true); // leap year
  });

  it('rejects malformed and impossible dates', () => {
    for (const bad of [
      '2026-9-3',
      '26-09-03',
      '2026-09-03T00:00:00Z',
      '2026-13-01',
      '2026-00-10',
      '2026-02-30',
      '2023-02-29', // not a leap year
      '',
      null,
      20260903,
    ]) {
      expect(isValidDateKey(bad)).toBe(false);
    }
  });
});

describe('restore mood identity constraints', () => {
  it('preserves distinct same-label built-ins and their separate logged references', () => {
    const first = { ...MOOD, id: 'first' };
    const second = { ...MOOD, id: 'second', colorHex: '#112233', isUserModified: true };
    const raw = valid();
    raw.moods = [first, second];
    raw.entryMoods = [
      { ...ENTRY_MOOD, moodId: first.id, loggedOrder: 0 },
      { ...ENTRY_MOOD, moodId: second.id, loggedOrder: 1 },
    ];

    const { backup } = expectOk(parseBackup(raw));
    expect(backup.moods).toEqual([first, second]);
    expect(backup.entryMoods.map((entry) => entry.moodId)).toEqual(['first', 'second']);
  });

  it('preserves a custom mood even when its label matches a default', () => {
    const custom = { ...MOOD, id: 'custom', isDefault: false };
    const raw = valid();
    raw.moods.push(custom);
    raw.entryMoods.push({ ...ENTRY_MOOD, moodId: custom.id, loggedOrder: 1 });

    const { backup } = expectOk(parseBackup(raw));
    expect(backup.moods).toEqual([MOOD, custom]);
    expect(backup.entryMoods.map((entry) => entry.moodId)).toEqual([MOOD.id, custom.id]);
  });
});

describe('parseBackup — round trip', () => {
  it('accepts what buildBackup writes', () => {
    const written = buildBackup({ moods: [MOOD], entries: [ENTRY], entryMoods: [ENTRY_MOOD] });
    const reread = JSON.parse(JSON.stringify(written));
    const { backup, stats } = expectOk(parseBackup(reread));

    expect(stats).toEqual({ moods: 1, entries: 1, entryMoods: 1 });
    expect(backup.moods[0]).toEqual(MOOD);
    expect(backup.entries[0]).toEqual(ENTRY);
    expect(backup.entryMoods[0]).toEqual(ENTRY_MOOD);
  });

  it('stamps the current format version on export', () => {
    const written = buildBackup({ moods: [], entries: [], entryMoods: [] });
    expect(written.version).toBe(BACKUP_VERSION);
    expect(() => new Date(written.exportedAt!).toISOString()).not.toThrow();
  });

  it('accepts an empty but well-formed backup', () => {
    const { stats } = expectOk(parseBackup({ moods: [], entries: [], entryMoods: [] }));
    expect(stats).toEqual({ moods: 0, entries: 0, entryMoods: 0 });
  });
});

describe('parseBackup — backwards compatibility', () => {
  it('recognises a customised v2 mood with no isUserModified', () => {
    // Legacy rows need the same customised-default inference as seed backfill.
    const { isUserModified, ...withoutFlag } = MOOD;
    const { backup } = expectOk(
      parseBackup({ ...valid(), version: 2, moods: [withoutFlag] }),
    );
    expect(backup.moods[0].isUserModified).toBe(true);
  });

  it('preserves a customised built-in through a round trip', () => {
    // Otherwise restoring hands a recoloured built-in back unprotected and the
    // next palette change reverts it.
    const customised = { ...MOOD, colorHex: '#123456', isUserModified: true };
    const written = JSON.parse(
      JSON.stringify(buildBackup({ moods: [customised], entries: [ENTRY], entryMoods: [ENTRY_MOOD] })),
    );
    const { backup } = expectOk(parseBackup(written));
    expect(backup.moods[0]).toEqual(customised);
  });

  it('backfills a v3 built-in with no valence', () => {
    const { valence, ...withoutValence } = MOOD;
    const { backup } = expectOk(
      parseBackup({ ...valid(), version: 3, moods: [withoutValence] }),
    );
    expect(backup.moods[0].valence).toBe(2);
  });

  it('preserves valence through a round trip', () => {
    // Without it, restoring resets every mood to neutral and empties the
    // trends.
    const written = JSON.parse(
      JSON.stringify(buildBackup({ moods: [MOOD], entries: [ENTRY], entryMoods: [ENTRY_MOOD] })),
    );
    expect(expectOk(parseBackup(written)).backup.moods[0].valence).toBe(2);
  });

  it('rejects a valence outside the scale rather than clamping it', () => {
    // A backup claiming 40 is not one this app wrote; reinterpreting it hides
    // that.
    for (const valence of [40, -40, 1.5, 'two']) {
      expect(expectError(parseBackup({ ...valid(), moods: [{ ...MOOD, valence }] }))).toMatch(
        /invalid feeling score/i,
      );
    }
  });

  it('accepts every value on the scale', () => {
    for (const valence of [-2, -1, 0, 1, 2]) {
      const { backup } = expectOk(parseBackup({ ...valid(), moods: [{ ...MOOD, valence }] }));
      expect(backup.moods[0].valence).toBe(valence);
    }
  });

  it('accepts a v1 file with no version field', () => {
    const { backup } = expectOk(
      parseBackup({ moods: [MOOD], entries: [ENTRY], entryMoods: [ENTRY_MOOD] }),
    );
    expect(backup.version).toBe(1);
  });

  it('accepts 0/1 in place of booleans, as older exports wrote them', () => {
    const legacy = valid();
    const { backup } = expectOk(
      parseBackup({
        ...legacy,
        moods: [{ ...MOOD, isDefault: 1, isArchived: 0 }],
      }),
    );
    expect(backup.moods[0].isDefault).toBe(true);
    expect(backup.moods[0].isArchived).toBe(false);
  });

  it('refuses a backup from a newer app version', () => {
    expect(expectError(parseBackup({ ...valid(), version: BACKUP_VERSION + 1 }))).toMatch(
      /newer version/i,
    );
  });
});

// B2: the case that used to be inserted happily and then silently disappear
// from the grid, because its leftJoin drops rows with no matching mood.
describe('parseBackup — referential integrity', () => {
  it('rejects a logged mood whose mood is absent', () => {
    const broken = { ...valid(), moods: [] };
    expect(expectError(parseBackup(broken))).toMatch(/not in this backup/i);
  });

  it('rejects a logged mood whose day entry is absent', () => {
    const broken = { ...valid(), entries: [] };
    expect(expectError(parseBackup(broken))).toMatch(/no day entry/i);
  });

  it('rejects the same mood logged twice on one day', () => {
    const broken = { ...valid(), entryMoods: [ENTRY_MOOD, { ...ENTRY_MOOD, loggedOrder: 1 }] };
    expect(expectError(parseBackup(broken))).toMatch(/same mood twice/i);
  });

  it('rejects duplicate day entries', () => {
    const broken = { ...valid(), entries: [ENTRY, { ...ENTRY, note: 'other' }] };
    expect(expectError(parseBackup(broken))).toMatch(/appears twice/i);
  });

  it('rejects duplicate mood ids', () => {
    const broken = { ...valid(), moods: [MOOD, { ...MOOD, label: 'Cheerful' }] };
    expect(expectError(parseBackup(broken))).toMatch(/appears twice/i);
  });
});

describe('parseBackup — malformed input', () => {
  it('rejects anything that is not an object', () => {
    for (const bad of [null, undefined, 42, 'nope', []]) {
      expect(expectError(parseBackup(bad))).toMatch(/not a MoodPixels backup/i);
    }
  });

  it('rejects missing top-level arrays', () => {
    expect(expectError(parseBackup({ moods: [], entries: [] }))).toMatch(/missing its moods/i);
    expect(expectError(parseBackup({ moods: {}, entries: [], entryMoods: [] }))).toMatch(
      /missing its moods/i,
    );
  });

  it('rejects a mood with no id or no label', () => {
    expect(expectError(parseBackup({ ...valid(), moods: [{ ...MOOD, id: '' }] }))).toMatch(/no id/i);
    expect(expectError(parseBackup({ ...valid(), moods: [{ ...MOOD, label: '  ' }] }))).toMatch(
      /no name/i,
    );
  });

  it('rejects a mood colour that is not a 6-digit hex', () => {
    for (const colorHex of ['green', '#GGG', '#22c55', 'rgb(0,0,0)', '#22C55E80']) {
      expect(expectError(parseBackup({ ...valid(), moods: [{ ...MOOD, colorHex }] }))).toMatch(
        /invalid color/i,
      );
    }
  });

  it('rejects an entry with an invalid date', () => {
    const broken = {
      ...valid(),
      entries: [{ ...ENTRY, date: '2026-02-30' }],
      entryMoods: [],
    };
    expect(expectError(parseBackup(broken))).toMatch(/invalid date/i);
  });

  it('fills in missing timestamps rather than dropping the day', () => {
    const { backup } = expectOk(
      parseBackup({
        ...valid(),
        entries: [{ date: '2026-09-01', note: 'kept' }],
      }),
    );
    expect(backup.entries[0].note).toBe('kept');
    expect(backup.entries[0].createdAt).toBeTruthy();
    expect(backup.entries[0].updatedAt).toBeTruthy();
  });
});

describe('backupFileName', () => {
  it('dates the file so successive exports do not collide', () => {
    expect(backupFileName(new Date(2026, 8, 3, 9, 8, 7, 6))).toBe('moodpixels-backup-2026-09-03-090807-006.json');
    expect(backupFileName(new Date(2026, 11, 25, 1, 2, 3, 4))).toBe('moodpixels-backup-2026-12-25-010203-004.json');
  });
});

describe('previewRestore', () => {
  it('separates new and conflicting dates without changing the backup', () => {
    const { backup } = expectOk(parseBackup(valid()));
    expect(previewRestore(backup, ['2026-09-01', '2026-09-04'])).toEqual({
      newDates: [],
      conflictingDates: ['2026-09-01'],
      incomingMoodCount: 1,
    });
  });
});
