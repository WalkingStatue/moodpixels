import {
  byDate,
  coOccurrences,
  dayScores,
  loggingConsistency,
  moodFrequencies,
  weekdayAverages,
  type LoggedMood,
} from '../lib/insights';

let order = 0;
const mood = (date: string, label: string, valence: number, loggedOrder = order++): LoggedMood => ({
  date,
  label,
  colorHex: '#22C55E',
  valence,
  loggedOrder,
});

beforeEach(() => {
  order = 0;
});

describe('byDate', () => {
  it('groups by date and restores the user’s order', () => {
    const rows = [mood('2026-09-01', 'Calm', 1, 1), mood('2026-09-01', 'Happy', 2, 0)];
    expect(byDate(rows).get('2026-09-01')!.map((m) => m.label)).toEqual(['Happy', 'Calm']);
  });

  it('keeps days separate', () => {
    const rows = [mood('2026-09-01', 'Happy', 2), mood('2026-09-02', 'Sad', -2)];
    expect([...byDate(rows).keys()]).toEqual(['2026-09-01', '2026-09-02']);
  });
});

describe('dayScores', () => {
  it('averages each day and sorts ascending', () => {
    const rows = [
      mood('2026-09-02', 'Sad', -2),
      mood('2026-09-01', 'Happy', 2),
      mood('2026-09-01', 'Anxious', -1),
    ];
    expect(dayScores(rows)).toEqual([
      { date: '2026-09-01', valence: 0.5 },
      { date: '2026-09-02', valence: -2 },
    ]);
  });

  it('is empty when nothing was logged', () => {
    expect(dayScores([])).toEqual([]);
  });
});

// F2: on the 3rd of the month, 2 of 2 days is 100% — not 6%.
describe('loggingConsistency', () => {
  it('counts only elapsed days in the current month', () => {
    const result = loggingConsistency(['2026-09-01', '2026-09-02'], 2026, 9, '2026-09-03');
    expect(result).toEqual({ logged: 2, elapsed: 3, ratio: 2 / 3 });
  });

  it('counts the whole month once it is past', () => {
    const result = loggingConsistency(['2026-08-01'], 2026, 8, '2026-09-03');
    expect(result.elapsed).toBe(31);
    expect(result.logged).toBe(1);
  });

  it('reports nothing elapsed for a future month rather than dividing by zero', () => {
    const result = loggingConsistency([], 2026, 12, '2026-09-03');
    expect(result).toEqual({ logged: 0, elapsed: 0, ratio: 0 });
  });

  it('ignores dates from other months', () => {
    const result = loggingConsistency(['2026-08-31', '2026-09-01'], 2026, 9, '2026-09-02');
    expect(result.logged).toBe(1);
  });

  it('ignores a future date inside the current month', () => {
    // Should not be possible now that future days are inert, but a restored
    // backup could still carry one.
    const result = loggingConsistency(['2026-09-01', '2026-09-28'], 2026, 9, '2026-09-02');
    expect(result).toEqual({ logged: 1, elapsed: 2, ratio: 0.5 });
  });

  it('does not double-count a duplicated date', () => {
    const result = loggingConsistency(['2026-09-01', '2026-09-01'], 2026, 9, '2026-09-02');
    expect(result.logged).toBe(1);
  });

  it('reaches 1 for a fully logged month', () => {
    const dates = Array.from(
      { length: 30 },
      (_, i) => `2026-09-${String(i + 1).padStart(2, '0')}`,
    );
    expect(loggingConsistency(dates, 2026, 9, '2026-10-01').ratio).toBe(1);
  });
});

describe('weekdayAverages', () => {
  // 2026-09-07 is a Monday.
  const days = [
    { date: '2026-09-07', valence: -2 }, // Mon
    { date: '2026-09-14', valence: 0 }, // Mon
    { date: '2026-09-12', valence: 2 }, // Sat
  ];

  it('averages per weekday', () => {
    const stats = weekdayAverages(days);
    const monday = stats.find((s) => s.name === 'Mon')!;
    const saturday = stats.find((s) => s.name === 'Sat')!;
    expect(monday).toMatchObject({ average: -1, count: 2 });
    expect(saturday).toMatchObject({ average: 2, count: 1 });
  });

  it('returns null, not 0, for a weekday never logged', () => {
    const wednesday = weekdayAverages(days).find((s) => s.name === 'Wed')!;
    expect(wednesday.average).toBeNull();
    expect(wednesday.count).toBe(0);
  });

  it('always returns seven, ordered from the chosen first day', () => {
    expect(weekdayAverages(days, 0).map((s) => s.name)).toEqual([
      'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat',
    ]);
    expect(weekdayAverages(days, 1).map((s) => s.name)).toEqual([
      'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun',
    ]);
  });
});

describe('coOccurrences', () => {
  it('counts unordered pairs that share a day', () => {
    const rows = [
      mood('2026-09-01', 'Anxious', -1),
      mood('2026-09-01', 'Exhausted', -1),
      mood('2026-09-02', 'Exhausted', -1),
      mood('2026-09-02', 'Anxious', -1),
    ];
    expect(coOccurrences(rows)).toEqual([{ a: 'Anxious', b: 'Exhausted', count: 2 }]);
  });

  it('ignores a pair that happened only once', () => {
    // One coincidence is not a pattern.
    const rows = [mood('2026-09-01', 'Happy', 2), mood('2026-09-01', 'Calm', 1)];
    expect(coOccurrences(rows)).toEqual([]);
  });

  it('ignores a day with a single mood', () => {
    expect(coOccurrences([mood('2026-09-01', 'Happy', 2)])).toEqual([]);
  });

  it('counts a pair once per day even if a mood repeats', () => {
    const rows = [
      mood('2026-09-01', 'Happy', 2),
      mood('2026-09-01', 'Happy', 2),
      mood('2026-09-01', 'Calm', 1),
      mood('2026-09-02', 'Happy', 2),
      mood('2026-09-02', 'Calm', 1),
    ];
    expect(coOccurrences(rows)).toEqual([{ a: 'Calm', b: 'Happy', count: 2 }]);
  });

  it('handles three moods on a day as three pairs', () => {
    const day = (d: string) => [
      mood(d, 'A', 1),
      mood(d, 'B', 1),
      mood(d, 'C', 1),
    ];
    const pairs = coOccurrences([...day('2026-09-01'), ...day('2026-09-02')]);
    expect(pairs).toHaveLength(3);
    expect(pairs.every((p) => p.count === 2)).toBe(true);
  });

  it('respects the limit', () => {
    const rows: LoggedMood[] = [];
    for (const d of ['2026-09-01', '2026-09-02']) {
      for (const label of ['A', 'B', 'C', 'D']) rows.push(mood(d, label, 1));
    }
    // 4 labels => 6 pairs, all with count 2.
    expect(coOccurrences(rows, 2)).toHaveLength(2);
  });
});

describe('moodFrequencies', () => {
  it('counts each mood, most-used first', () => {
    const rows = [
      mood('2026-09-01', 'Happy', 2),
      mood('2026-09-02', 'Happy', 2),
      mood('2026-09-02', 'Sad', -2),
    ];
    expect(moodFrequencies(rows)).toEqual([
      { label: 'Happy', colorHex: '#22C55E', valence: 2, count: 2 },
      { label: 'Sad', colorHex: '#22C55E', valence: -2, count: 1 },
    ]);
  });

  it('breaks count ties alphabetically, so the order is stable', () => {
    const rows = [mood('2026-09-01', 'Zeta', 1), mood('2026-09-02', 'Alpha', 1)];
    expect(moodFrequencies(rows).map((f) => f.label)).toEqual(['Alpha', 'Zeta']);
  });

  it('is empty for no rows', () => {
    expect(moodFrequencies([])).toEqual([]);
  });
});
