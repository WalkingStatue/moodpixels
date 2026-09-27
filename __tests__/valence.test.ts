import {
  VALENCE_MAX,
  VALENCE_MIN,
  averageValence,
  clampValence,
  dayValence,
  extremes,
  valenceFraction,
  valenceLabel,
  valenceTrend,
  type DayValence,
} from '../lib/valence';

const day = (date: string, valence: number): DayValence => ({ date, valence });

describe('clampValence', () => {
  it('passes values already in range', () => {
    for (const v of [-2, -1, 0, 1, 2]) expect(clampValence(v)).toBe(v);
  });

  it('clamps out-of-range values', () => {
    expect(clampValence(-9)).toBe(VALENCE_MIN);
    expect(clampValence(9)).toBe(VALENCE_MAX);
  });

  it('rounds fractions', () => {
    expect(clampValence(1.4)).toBe(1);
    expect(clampValence(1.6)).toBe(2);
  });

  it('treats anything non-finite as neutral rather than poisoning an average', () => {
    for (const v of [NaN, Infinity, -Infinity]) expect(clampValence(v)).toBe(0);
  });
});

describe('valenceLabel', () => {
  it('names each step', () => {
    expect(valenceLabel(-2)).toBe('Rough');
    expect(valenceLabel(-1)).toBe('Low');
    expect(valenceLabel(0)).toBe('Neutral');
    expect(valenceLabel(1)).toBe('Good');
    expect(valenceLabel(2)).toBe('Great');
  });

  it('labels an out-of-range value rather than returning nothing', () => {
    expect(valenceLabel(-5)).toBe('Rough');
    expect(valenceLabel(5)).toBe('Great');
  });
});

describe('valenceFraction', () => {
  it('maps the range onto 0-1', () => {
    expect(valenceFraction(-2)).toBe(0);
    expect(valenceFraction(0)).toBe(0.5);
    expect(valenceFraction(2)).toBe(1);
  });

  it('never leaves 0-1', () => {
    for (const v of [-99, 99]) {
      expect(valenceFraction(v)).toBeGreaterThanOrEqual(0);
      expect(valenceFraction(v)).toBeLessThanOrEqual(1);
    }
  });
});

describe('dayValence', () => {
  it('averages the moods logged that day', () => {
    expect(dayValence([2])).toBe(2);
    // "Happy, Anxious" is a genuinely mixed day, not a happy one.
    expect(dayValence([2, -1])).toBeCloseTo(0.5);
    expect(dayValence([2, 2, 2])).toBe(2);
  });

  it('does not reward logging more moods', () => {
    // A sum would make three good moods beat one, which says nothing about
    // how the day actually went.
    expect(dayValence([1, 1, 1])).toBe(dayValence([1]));
  });

  it('is null for a day with no moods', () => {
    // A note-only day is not a statement about how the day went, and callers
    // must skip it rather than count it as neutral.
    expect(dayValence([])).toBeNull();
  });

  it('clamps its inputs', () => {
    expect(dayValence([99, -99])).toBe(0);
  });
});

describe('averageValence', () => {
  it('averages day scores', () => {
    expect(averageValence([day('2026-09-01', 2), day('2026-09-02', 0)])).toBe(1);
  });

  it('is null for an empty period', () => {
    expect(averageValence([])).toBeNull();
  });
});

describe('valenceTrend', () => {
  it('reports the change between two periods', () => {
    const trend = valenceTrend(
      [day('2026-09-01', 2), day('2026-09-02', 2)],
      [day('2026-08-01', 0), day('2026-08-02', 0)],
    );
    expect(trend).toEqual({ average: 2, previous: 0, delta: 2 });
  });

  it('reports a decline as a negative delta', () => {
    expect(valenceTrend([day('2026-09-01', -1)], [day('2026-08-01', 1)]).delta).toBe(-2);
  });

  // "No change" and "we cannot say" must not render the same way.
  it('has a null delta when the previous period is empty', () => {
    const trend = valenceTrend([day('2026-09-01', 1)], []);
    expect(trend.average).toBe(1);
    expect(trend.previous).toBeNull();
    expect(trend.delta).toBeNull();
  });

  it('has a null delta when the current period is empty', () => {
    expect(valenceTrend([], [day('2026-08-01', 1)]).delta).toBeNull();
  });

  it('distinguishes no change from no data', () => {
    expect(valenceTrend([day('2026-09-01', 1)], [day('2026-08-01', 1)]).delta).toBe(0);
    expect(valenceTrend([], []).delta).toBeNull();
  });
});

describe('extremes', () => {
  it('finds the best and worst day', () => {
    const days = [day('2026-09-01', 0), day('2026-09-02', 2), day('2026-09-03', -2)];
    expect(extremes(days)).toEqual({
      best: day('2026-09-02', 2),
      worst: day('2026-09-03', -2),
    });
  });

  it('breaks ties towards the earlier date, so repeated views agree', () => {
    const days = [day('2026-09-05', 2), day('2026-09-02', 2), day('2026-09-09', 2)];
    expect(extremes(days).best?.date).toBe('2026-09-02');
  });

  it('does not depend on input order', () => {
    const days = [day('2026-09-03', -2), day('2026-09-01', 2), day('2026-09-02', 0)];
    const reversed = [...days].reverse();
    expect(extremes(days)).toEqual(extremes(reversed));
  });

  it('returns the same day for both when only one was logged', () => {
    const only = [day('2026-09-01', 1)];
    expect(extremes(only)).toEqual({ best: only[0], worst: only[0] });
  });

  it('is null for an empty period', () => {
    expect(extremes([])).toEqual({ best: null, worst: null });
  });

  it('does not mutate its input', () => {
    const days = [day('2026-09-03', -2), day('2026-09-01', 2)];
    extremes(days);
    expect(days[0].date).toBe('2026-09-03');
  });
});
