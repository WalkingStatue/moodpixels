import {
  highlightPieces,
  matchRanges,
  normalizeQuery,
  searchNotes,
  type NoteRow,
} from '../lib/noteSearch';

const note = (date: string, text: string, moods: string[] = []): NoteRow => ({
  date,
  note: text,
  moods,
});

const ROWS: NoteRow[] = [
  note('2026-09-01', 'The interview went better than I expected', ['Anxious', 'Happy']),
  note('2026-09-03', 'Quiet day. Read on the balcony.', ['Calm']),
  note('2026-09-02', 'Interview prep all evening', ['Anxious']),
];

describe('normalizeQuery', () => {
  it('lowercases, trims and collapses whitespace', () => {
    expect(normalizeQuery('  The   Interview ')).toBe('the interview');
  });

  it('reduces a blank query to empty', () => {
    for (const q of ['', '   ', '\n\t']) expect(normalizeQuery(q)).toBe('');
  });
});

describe('matchRanges', () => {
  it('finds a case-insensitive match', () => {
    expect(matchRanges('The Interview', 'interview')).toEqual([{ start: 4, end: 13 }]);
  });

  it('finds every occurrence', () => {
    expect(matchRanges('aXaXa', 'a')).toEqual([
      { start: 0, end: 1 },
      { start: 2, end: 3 },
      { start: 4, end: 5 },
    ]);
  });

  it('does not overlap matches', () => {
    // "aa" in "aaaa" is found twice, not three times.
    expect(matchRanges('aaaa', 'aa')).toEqual([
      { start: 0, end: 2 },
      { start: 2, end: 4 },
    ]);
  });

  it('returns offsets into the ORIGINAL text, so a slice highlights correctly', () => {
    const text = 'Read on the BALCONY today';
    const [range] = matchRanges(text, 'balcony');
    expect(text.slice(range.start, range.end)).toBe('BALCONY');
  });

  it('is empty for no match or an empty query', () => {
    expect(matchRanges('hello', 'zzz')).toEqual([]);
    expect(matchRanges('hello', '')).toEqual([]);
  });

  it('bails out rather than mis-highlighting when lowercasing changes length', () => {
    // A wrong highlight is worse than none. 'İ' lowercases to two code units
    // in JS, which would shift every subsequent offset.
    expect(matchRanges('İstanbul trip', 'trip')).toEqual([]);
  });
});

describe('searchNotes', () => {
  it('returns everything, most recent first, for an empty query', () => {
    // This is what the screen shows before you type.
    expect(searchNotes(ROWS, '').map((r) => r.date)).toEqual([
      '2026-09-03',
      '2026-09-02',
      '2026-09-01',
    ]);
  });

  it('matches note text', () => {
    expect(searchNotes(ROWS, 'interview').map((r) => r.date)).toEqual([
      '2026-09-02',
      '2026-09-01',
    ]);
  });

  it('matches a mood logged that day', () => {
    // "anxious" should find the days you FELT it, not only wrote it.
    const dates = searchNotes(ROWS, 'anxious').map((r) => r.date);
    expect(dates).toEqual(['2026-09-02', '2026-09-01']);
  });

  it('is case and whitespace insensitive', () => {
    expect(searchNotes(ROWS, '  INTERVIEW  ')).toHaveLength(2);
  });

  it('returns ranges for a text match and none for a mood-only match', () => {
    const [first] = searchNotes(ROWS, 'calm');
    expect(first.date).toBe('2026-09-03');
    // Matched via its mood, so there is nothing in the note text to highlight.
    expect(first.ranges).toEqual([]);
  });

  it('is empty when nothing matches', () => {
    expect(searchNotes(ROWS, 'zebra')).toEqual([]);
  });

  it('does not mutate its input', () => {
    const rows = [...ROWS];
    searchNotes(rows, 'interview');
    expect(rows.map((r) => r.date)).toEqual(ROWS.map((r) => r.date));
  });
});

describe('highlightPieces', () => {
  it('returns the whole string as one unmatched piece when there are no ranges', () => {
    expect(highlightPieces('hello', [])).toEqual([{ text: 'hello', match: false }]);
  });

  it('splits around a match', () => {
    expect(highlightPieces('The interview today', [{ start: 4, end: 13 }])).toEqual([
      { text: 'The ', match: false },
      { text: 'interview', match: true },
      { text: ' today', match: false },
    ]);
  });

  it('handles a match at the very start and end', () => {
    expect(highlightPieces('abc', [{ start: 0, end: 3 }])).toEqual([
      { text: 'abc', match: true },
    ]);
  });

  it('handles several matches', () => {
    const pieces = highlightPieces('a-a-a', matchRanges('a-a-a', 'a'));
    expect(pieces.map((p) => p.text).join('')).toBe('a-a-a');
    expect(pieces.filter((p) => p.match)).toHaveLength(3);
  });

  it('always reassembles into the original text', () => {
    const text = 'Interview prep, then more interview prep';
    for (const query of ['interview', 'prep', 'e', 'nothing']) {
      const pieces = highlightPieces(text, matchRanges(text, query));
      expect(pieces.map((p) => p.text).join('')).toBe(text);
    }
  });
});
