import {
  DEFAULT_WEEK_START,
  addDays,
  dateKey,
  daysInMonth,
  describeDay,
  isRealDate,
  monthStartOffset,
  parseDate,
  shortDate,
  startOfWeek,
  toKey,
  weekDates,
  weekdayInitials,
  type WeekStart,
} from '../lib/grid';

const SUNDAY: WeekStart = 0;
const MONDAY: WeekStart = 1;

describe('addDays', () => {
  it('moves within a month', () => {
    expect(addDays('2026-09-03', 1)).toBe('2026-09-04');
    expect(addDays('2026-09-03', -1)).toBe('2026-09-02');
    expect(addDays('2026-09-03', 0)).toBe('2026-09-03');
  });

  it('rolls over month and year boundaries', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
  });

  it('handles leap years', () => {
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDays('2024-02-29', 1)).toBe('2024-03-01');
    expect(addDays('2023-02-28', 1)).toBe('2023-03-01');
  });

  it('survives a DST transition without losing or gaining a day', () => {
    // Both US and EU spring-forward dates; the helper works in local calendar
    // days, so a 23-hour day must still advance by exactly one.
    for (const date of ['2026-03-07', '2026-03-08', '2026-03-28', '2026-03-29']) {
      const next = addDays(date, 1);
      expect(addDays(next, -1)).toBe(date);
    }
  });

  it('composes over long spans', () => {
    let date = '2026-01-01';
    for (let i = 0; i < 365; i++) date = addDays(date, 1);
    expect(date).toBe('2027-01-01');
  });
});

describe('startOfWeek', () => {
  // 2026-09-03 is a Thursday.
  it('walks back to Sunday in a Sunday-first week', () => {
    expect(startOfWeek('2026-09-03', SUNDAY)).toBe('2026-08-30');
    expect(parseDate(startOfWeek('2026-09-03', SUNDAY)).getDay()).toBe(0);
  });

  it('walks back to Monday in a Monday-first week', () => {
    expect(startOfWeek('2026-09-03', MONDAY)).toBe('2026-08-31');
    expect(parseDate(startOfWeek('2026-09-03', MONDAY)).getDay()).toBe(1);
  });

  it('is a no-op on the first day itself', () => {
    expect(startOfWeek('2026-08-30', SUNDAY)).toBe('2026-08-30');
    expect(startOfWeek('2026-08-31', MONDAY)).toBe('2026-08-31');
  });

  // Q5: the case a naive `getDay()` subtraction gets wrong — Sunday in a
  // Monday-first week is six days back, not one day forward.
  it('sends Sunday BACK six days in a Monday-first week', () => {
    expect(startOfWeek('2026-09-06', MONDAY)).toBe('2026-08-31');
    expect(startOfWeek('2026-09-06', SUNDAY)).toBe('2026-09-06');
  });

  it('defaults to Sunday-first', () => {
    expect(startOfWeek('2026-09-03')).toBe(startOfWeek('2026-09-03', DEFAULT_WEEK_START));
    expect(DEFAULT_WEEK_START).toBe(SUNDAY);
  });

  it('is idempotent', () => {
    for (const weekStart of [SUNDAY, MONDAY]) {
      const first = startOfWeek('2026-09-03', weekStart);
      expect(startOfWeek(first, weekStart)).toBe(first);
    }
  });
});

describe('weekDates', () => {
  it('returns seven consecutive days beginning on the chosen day', () => {
    for (const weekStart of [SUNDAY, MONDAY]) {
      const dates = weekDates('2026-09-03', weekStart);
      expect(dates).toHaveLength(7);
      expect(parseDate(dates[0]).getDay()).toBe(weekStart);
      for (let i = 1; i < 7; i++) {
        expect(dates[i]).toBe(addDays(dates[i - 1], 1));
      }
    }
  });

  it('always contains the given date', () => {
    for (const weekStart of [SUNDAY, MONDAY]) {
      for (const date of ['2026-09-03', '2026-09-06', '2026-08-31', '2026-01-01']) {
        expect(weekDates(date, weekStart)).toContain(date);
      }
    }
  });
});

describe('monthStartOffset', () => {
  it('counts the blanks before the 1st, Sunday-first', () => {
    // 2026-09-01 is a Tuesday: Sun, Mon precede it.
    expect(monthStartOffset(2026, 9, SUNDAY)).toBe(2);
  });

  it('counts the blanks before the 1st, Monday-first', () => {
    // The same Tuesday needs only Monday ahead of it.
    expect(monthStartOffset(2026, 9, MONDAY)).toBe(1);
  });

  it('gives a full leading row a zero offset, never seven', () => {
    // 2026-02-01 is a Sunday.
    expect(monthStartOffset(2026, 2, SUNDAY)).toBe(0);
    // ...and six blanks in a Monday-first week.
    expect(monthStartOffset(2026, 2, MONDAY)).toBe(6);
  });

  it('always lands in 0-6', () => {
    for (const weekStart of [SUNDAY, MONDAY]) {
      for (let year = 2024; year <= 2027; year++) {
        for (let month = 1; month <= 12; month++) {
          const offset = monthStartOffset(year, month, weekStart);
          expect(offset).toBeGreaterThanOrEqual(0);
          expect(offset).toBeLessThanOrEqual(6);
        }
      }
    }
  });

  it('agrees with the first day the calendar actually renders', () => {
    // The offset must place the 1st in the same column the week strip would.
    for (const weekStart of [SUNDAY, MONDAY]) {
      for (let month = 1; month <= 12; month++) {
        const first = dateKey(2026, month, 1);
        const offset = monthStartOffset(2026, month, weekStart);
        expect(addDays(first, -offset)).toBe(startOfWeek(first, weekStart));
      }
    }
  });
});

describe('weekdayInitials', () => {
  it('rotates so the chosen day leads', () => {
    expect(weekdayInitials(SUNDAY)).toEqual(['S', 'M', 'T', 'W', 'T', 'F', 'S']);
    expect(weekdayInitials(MONDAY)).toEqual(['M', 'T', 'W', 'T', 'F', 'S', 'S']);
  });

  it('always returns seven', () => {
    expect(weekdayInitials(SUNDAY)).toHaveLength(7);
    expect(weekdayInitials(MONDAY)).toHaveLength(7);
  });
});

// Q7: the cell's meaning is carried entirely by colour, which is exactly what a
// screen reader cannot convey.
describe('describeDay', () => {
  it('names the moods it can see', () => {
    expect(describeDay('2026-09-03', ['Happy', 'Calm'])).toBe('Thursday 3 Sep: Happy, Calm');
  });

  it('distinguishes a note-only entry from an empty day', () => {
    expect(describeDay('2026-09-03', [], { hasNote: true })).toBe('Thursday 3 Sep, note recorded');
  });

  it('says so when nothing is logged', () => {
    expect(describeDay('2026-09-03', [])).toBe('Thursday 3 Sep, nothing logged');
  });

  it('marks a future day as not yet, rather than as missed', () => {
    expect(describeDay('2026-09-30', [], { isFuture: true })).toBe('Wednesday 30 Sep, not yet');
    // Future wins over any moods that somehow exist.
    expect(describeDay('2026-09-30', ['Happy'], { isFuture: true })).toContain('not yet');
  });

  it('says "Today" instead of the date', () => {
    expect(describeDay('2026-09-03', ['Happy'], { isToday: true })).toBe('Today: Happy');
    expect(describeDay('2026-09-03', [], { isToday: true })).toBe('Today, nothing logged');
  });

  it('spells the weekday out, since initials are read as nonsense', () => {
    expect(describeDay('2026-09-03', ['Happy'])).toContain('Thursday');
    expect(describeDay('2026-09-03', ['Happy'])).not.toMatch(/\bThu\b/);
  });
});

describe('date helpers', () => {
  it('round-trips a key through parseDate and toKey', () => {
    for (const date of ['2026-01-01', '2026-09-03', '2024-02-29', '2026-12-31']) {
      expect(toKey(parseDate(date))).toBe(date);
    }
  });

  it('zero-pads dateKey', () => {
    expect(dateKey(2026, 1, 5)).toBe('2026-01-05');
    expect(dateKey(2026, 12, 25)).toBe('2026-12-25');
  });

  it('counts days in a month, leap years included', () => {
    expect(daysInMonth(2026, 2)).toBe(28);
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(daysInMonth(2026, 9)).toBe(30);
    expect(daysInMonth(2026, 12)).toBe(31);
  });

  it('rejects impossible dates', () => {
    expect(isRealDate(2026, 2, 30)).toBe(false);
    expect(isRealDate(2023, 2, 29)).toBe(false);
    expect(isRealDate(2024, 2, 29)).toBe(true);
    expect(isRealDate(2026, 9, 31)).toBe(false);
    expect(isRealDate(2026, 9, 30)).toBe(true);
  });

  it('formats a short date', () => {
    expect(shortDate('2026-09-03')).toBe('3 Sep');
    expect(shortDate('2026-01-15')).toBe('15 Jan');
  });
});
