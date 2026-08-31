import { computeStreaks, toDayNumber, todayStr } from '../lib/streaks';

describe('toDayNumber', () => {
  it('returns consecutive integers for consecutive calendar days', () => {
    expect(toDayNumber('2026-03-09') - toDayNumber('2026-03-08')).toBe(1);
  });

  it('is immune to a spring-forward DST boundary (US, 2026-03-08)', () => {
    // In America/New_York this local span is only 23 hours; a ms/86400000 diff
    // with Math.ceil would wrongly report 1, but crossing it is still 1 calendar day.
    expect(toDayNumber('2026-03-09') - toDayNumber('2026-03-08')).toBe(1);
  });

  it('counts a real multi-day gap correctly', () => {
    expect(toDayNumber('2026-03-15') - toDayNumber('2026-03-10')).toBe(5);
  });
});

describe('computeStreaks', () => {
  it('returns zero streaks for no data', () => {
    expect(computeStreaks([], '2026-08-31')).toEqual({ current: 0, longest: 0 });
  });

  it('counts a single log as a streak of 1 when it is today', () => {
    expect(computeStreaks(['2026-08-31'], '2026-08-31')).toEqual({ current: 1, longest: 1 });
  });

  it('keeps the current streak alive when the last log was yesterday', () => {
    const dates = ['2026-08-29', '2026-08-30'];
    expect(computeStreaks(dates, '2026-08-31')).toEqual({ current: 2, longest: 2 });
  });

  it('resets the current streak to 0 when the last log is older than yesterday', () => {
    const dates = ['2026-08-01', '2026-08-02', '2026-08-03'];
    const { current, longest } = computeStreaks(dates, '2026-08-31');
    expect(current).toBe(0);
    expect(longest).toBe(3);
  });

  it('tracks the longest streak across a gap', () => {
    // 3-day run, gap, then a 2-day run ending today.
    const dates = ['2026-08-10', '2026-08-11', '2026-08-12', '2026-08-30', '2026-08-31'];
    expect(computeStreaks(dates, '2026-08-31')).toEqual({ current: 2, longest: 3 });
  });

  it('ignores duplicate dates without inflating the streak', () => {
    const dates = ['2026-08-30', '2026-08-30', '2026-08-31'];
    expect(computeStreaks(dates, '2026-08-31')).toEqual({ current: 2, longest: 2 });
  });

  it('does not break a streak across a month boundary', () => {
    const dates = ['2026-07-31', '2026-08-01'];
    expect(computeStreaks(dates, '2026-08-01')).toEqual({ current: 2, longest: 2 });
  });
});

describe('todayStr', () => {
  it('formats a date as zero-padded YYYY-MM-DD', () => {
    // Month is 0-indexed in Date: 0 = January, 11 = December.
    expect(todayStr(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(todayStr(new Date(2026, 11, 25))).toBe('2026-12-25');
  });
});
