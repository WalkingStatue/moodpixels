/**
 * Turning a set of logged moods into something orderable.
 *
 * Each mood carries a `valence` from -2 (miserable) to +2 (happy) — how
 * PLEASANT it is, not how energetic. Without it the app can count moods but
 * cannot say whether a month went better than the last one, because a set of
 * labels has no order.
 *
 * Pure and free of `db`/React imports so the arithmetic is testable.
 */

export const VALENCE_MIN = -2;
export const VALENCE_MAX = 2;

/** Clamp to the supported range and drop anything non-integral. */
export function clampValence(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(VALENCE_MIN, Math.min(VALENCE_MAX, Math.round(value)));
}

/** Short word for a valence, for a legend or a summary line. */
export function valenceLabel(value: number): string {
  const v = clampValence(value);
  if (v <= -2) return 'Rough';
  if (v === -1) return 'Low';
  if (v === 0) return 'Neutral';
  if (v === 1) return 'Good';
  return 'Great';
}

/** Where a value sits in the range, 0-1. Useful for bar heights and gradients. */
export function valenceFraction(value: number): number {
  return (clampValence(value) - VALENCE_MIN) / (VALENCE_MAX - VALENCE_MIN);
}

export type DayValence = { date: string; valence: number };

/**
 * A day's score: the MEAN of the moods logged that day.
 *
 * Not the primary mood alone — a day logged as "Happy, Anxious" is genuinely
 * mixed, and taking only the first would throw away the qualification the user
 * deliberately added. Not a sum either, or logging more moods would look like
 * a better day.
 *
 * Returns `null` for a day with no moods (a note-only day), which callers must
 * skip rather than treat as neutral: a day someone only wrote about is not a
 * statement about how it went.
 */
export function dayValence(valences: readonly number[]): number | null {
  if (valences.length === 0) return null;
  const total = valences.reduce((sum, v) => sum + clampValence(v), 0);
  return total / valences.length;
}

/** Mean of a set of day scores, or `null` when there is nothing to average. */
export function averageValence(days: readonly DayValence[]): number | null {
  if (days.length === 0) return null;
  return days.reduce((sum, d) => sum + d.valence, 0) / days.length;
}

export type ValenceTrend = {
  /** Mean for the period, or `null` if nothing was logged. */
  average: number | null;
  /** Mean for the preceding period. */
  previous: number | null;
  /**
   * `average - previous`, or `null` when either side is missing.
   *
   * Deliberately null rather than 0 for a missing side: "no change" and "we
   * cannot say" must not render the same way.
   */
  delta: number | null;
};

export function valenceTrend(
  current: readonly DayValence[],
  previous: readonly DayValence[],
): ValenceTrend {
  const a = averageValence(current);
  const b = averageValence(previous);
  return { average: a, previous: b, delta: a === null || b === null ? null : a - b };
}

/**
 * Best and worst days in a period.
 *
 * Ties break towards the EARLIER date, so repeated views of the same data name
 * the same day rather than shuffling.
 */
export function extremes(days: readonly DayValence[]): {
  best: DayValence | null;
  worst: DayValence | null;
} {
  if (days.length === 0) return { best: null, worst: null };
  const sorted = [...days].sort((x, y) => x.date.localeCompare(y.date));
  let best = sorted[0];
  let worst = sorted[0];
  for (const day of sorted) {
    if (day.valence > best.valence) best = day;
    if (day.valence < worst.valence) worst = day;
  }
  return { best, worst };
}
