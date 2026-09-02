/** Geometry + date helpers shared by the year grid and the stats mini-strips. */

export const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);
export const DAYS_IN_LONGEST_MONTH = 31;

/**
 * Cell size for a strip of `cells` columns inside `available` pixels.
 * `gap` is the horizontal margin applied to EACH side of every cell.
 */
export function cellSizeFor(available: number, cells: number, gap = 1): number {
  return Math.max(2, (available - cells * gap * 2) / cells);
}

/**
 * Cell size for the 12-month year grid, which needs one extra column for the
 * day-number gutter.
 */
export function yearGridCellSize(screenWidth: number, horizontalPadding = 40): number {
  return (screenWidth - horizontalPadding) / (MONTHS.length + 2);
}

/** `YYYY-MM-DD` for a year/month/day triple. */
export function dateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** Whether day/month/year is a real calendar date (e.g. Feb 30 is not). */
export function isRealDate(year: number, month: number, day: number): boolean {
  return new Date(year, month - 1, day).getMonth() === month - 1;
}

/** Number of days in a given month. */
export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

/** Month label from a `YYYY-MM` key. */
export function monthLabel(yyyyMm: string): string {
  const [year, month] = yyyyMm.split('-');
  return `${MONTH_NAMES[parseInt(month, 10) - 1]} ${year}`;
}

export const WEEKDAY_INITIALS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const;
export const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

/** Parse `YYYY-MM-DD` into a LOCAL Date at midnight (no timezone shift). */
export function parseDate(date: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** `YYYY-MM-DD` for a Date, using its local calendar day. */
export function toKey(d: Date): string {
  return dateKey(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

/** Same day shifted by `days` (handles month/year rollover and DST). */
export function addDays(date: string, days: number): string {
  const d = parseDate(date);
  d.setDate(d.getDate() + days);
  return toKey(d);
}

/** Sunday of the week containing `date`. */
export function startOfWeek(date: string): string {
  const d = parseDate(date);
  d.setDate(d.getDate() - d.getDay());
  return toKey(d);
}

/** The seven `YYYY-MM-DD` keys of the Sunday–Saturday week containing `date`. */
export function weekDates(date: string): string[] {
  const sunday = startOfWeek(date);
  return Array.from({ length: 7 }, (_, i) => addDays(sunday, i));
}

/**
 * Weekday index of the 1st of a month, Sunday-first (0-6).
 * Used to offset the first row of a month calendar.
 */
export function monthStartOffset(year: number, month: number): number {
  return new Date(year, month - 1, 1).getDay();
}

/** "3 Nov" style short label. */
export function shortDate(date: string): string {
  const d = parseDate(date);
  return `${d.getDate()} ${MONTH_NAMES[d.getMonth()]}`;
}

/** "Sun, 3 Nov 2026" style long label. */
export function longDate(date: string): string {
  const d = parseDate(date);
  return `${WEEKDAY_NAMES[d.getDay()]}, ${d.getDate()} ${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`;
}
