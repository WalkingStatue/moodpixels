import { completedReviewMonths, monthlyReview } from '../lib/monthlyReview';

describe('monthly review', () => {
  it('selects two completed local months across a year boundary', () => {
    expect(completedReviewMonths(new Date(2027, 0, 1))).toEqual(['2026-12', '2026-11']);
  });

  it('counts days independently of mood count and leaves other months out', () => {
    const entries = [
      { date: '2028-02-01', note: 'A slow morning' },
      { date: '2028-02-03', note: '  ' },
      { date: '2028-02-04', note: 'A note without a mood' },
      { date: '2028-03-01', note: 'Next month' },
    ];
    const moods = ['2028-02-01', '2028-02-03', '2028-03-01'].flatMap((date) =>
      ['Calm', 'Happy'].map((label, loggedOrder) => ({
        date, label, loggedOrder, valence: 1, colorHex: '#328768',
      })),
    );

    const review = monthlyReview('2028-02', entries, moods);

    expect(review.daysInMonth).toBe(29);
    expect(review.daysLogged).toBe(3);
    expect(review.pairs).toEqual([{ a: 'Calm', b: 'Happy', count: 2 }]);
    expect(review.notes.map(({ date }) => date)).toEqual(['2028-02-04', '2028-02-01']);
  });
});
