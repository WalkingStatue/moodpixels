// Pure, testable date/streak helpers used by the Stats screen.

/**
 * Convert a `YYYY-MM-DD` string to a day number (days since the Unix epoch),
 * using UTC so the result is a pure calendar-day count that is immune to
 * timezone offsets and daylight-saving transitions.
 */
export function toDayNumber(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

/** Local calendar date as a `YYYY-MM-DD` string. */
export function todayStr(now: Date = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export type Streaks = { current: number; longest: number };

/**
 * Compute the current and longest logging streaks.
 *
 * @param dates  Logged dates as `YYYY-MM-DD` strings, ascending. Duplicates are ignored.
 * @param today  Today's date as `YYYY-MM-DD`. The current streak only counts if the
 *               most recent log is today or yesterday.
 */
export function computeStreaks(dates: string[], today: string): Streaks {
  if (dates.length === 0) return { current: 0, longest: 0 };

  let current = 1;
  let longest = 1;

  for (let i = 1; i < dates.length; i++) {
    const diffDays = toDayNumber(dates[i]) - toDayNumber(dates[i - 1]);
    if (diffDays === 1) {
      current++;
      longest = Math.max(longest, current);
    } else if (diffDays > 1) {
      current = 1;
    }
    // diffDays === 0 (duplicate date) leaves the streak unchanged
  }

  const diffToToday = toDayNumber(today) - toDayNumber(dates[dates.length - 1]);
  if (diffToToday > 1) current = 0;

  return { current, longest };
}
