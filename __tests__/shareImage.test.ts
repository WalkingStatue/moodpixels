import { shareCaption } from '../lib/shareImage';

describe('shareCaption', () => {
  it('names the day for the day scope', () => {
    // A single day needs the date, not a day count.
    expect(shareCaption('day', '2026-09-03', 1)).toEqual({
      title: '3 Sep 2026',
      subtitle: 'MoodPixels',
    });
  });

  it('names the month and year for the month scope', () => {
    expect(shareCaption('month', '2026-09-01', 12)).toEqual({
      title: 'September 2026'.replace('September', 'Sep'),
      subtitle: 'MoodPixels · 12 days logged',
    });
  });

  it('names the year for the year scope', () => {
    expect(shareCaption('year', '2026-01-01', 200)).toEqual({
      title: '2026 in pixels',
      subtitle: 'MoodPixels · 200 days logged',
    });
  });

  it('describes a week without a misleading date', () => {
    const caption = shareCaption('week', '2026-08-30', 5);
    expect(caption.title).toBe('A week in pixels');
    expect(caption.subtitle).toContain('5 days logged');
  });

  it('singularises one day', () => {
    expect(shareCaption('year', '2026-01-01', 1).subtitle).toContain('1 day logged');
    expect(shareCaption('year', '2026-01-01', 2).subtitle).toContain('2 days logged');
  });

  it('handles zero logged days without reading as broken', () => {
    expect(shareCaption('month', '2026-09-01', 0).subtitle).toBe('MoodPixels · 0 days logged');
  });

  it('always credits the app, so a shared image is identifiable', () => {
    for (const scope of ['day', 'week', 'month', 'year'] as const) {
      expect(shareCaption(scope, '2026-09-03', 3).subtitle).toContain('MoodPixels');
    }
  });

  it('never returns an empty title', () => {
    for (const scope of ['day', 'week', 'month', 'year'] as const) {
      expect(shareCaption(scope, '2026-09-03', 0).title.length).toBeGreaterThan(0);
    }
  });
});
