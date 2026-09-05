/**
 * Searching the notes.
 *
 * Notes were stored and at most ten per period surfaced, so there was no way
 * to find the day you wrote about a specific thing. Pure and free of `db` so
 * the matching and highlighting rules are testable.
 */

export type NoteRow = {
  date: string;
  note: string;
  /** Mood labels logged that day, in the user's order. */
  moods: string[];
};

export type NoteMatch = NoteRow & {
  /** Start/end offsets of each match within `note`, for highlighting. */
  ranges: { start: number; end: number }[];
};

/** Normalise for comparison: case-insensitive and whitespace-tolerant. */
export function normalizeQuery(query: string): string {
  return query.replace(/\s+/g, ' ').trim().toLowerCase();
}

/**
 * Every occurrence of `query` in `text`, as offsets into the ORIGINAL string.
 *
 * Offsets are into the original rather than a lowercased copy so a caller can
 * slice the real text to highlight it. `toLowerCase()` can change string
 * length for some scripts, so both sides are lowercased without any other
 * transformation and the comparison stays index-aligned for the Latin text
 * this app writes.
 */
export function matchRanges(text: string, query: string): { start: number; end: number }[] {
  const needle = query.toLowerCase();
  if (!needle) return [];

  const haystack = text.toLowerCase();
  // Bail out if lowercasing changed the length; offsets would no longer line
  // up with the original and a wrong highlight is worse than none.
  if (haystack.length !== text.length) return [];

  const ranges: { start: number; end: number }[] = [];
  let from = 0;
  while (from <= haystack.length - needle.length) {
    const at = haystack.indexOf(needle, from);
    if (at === -1) break;
    ranges.push({ start: at, end: at + needle.length });
    from = at + needle.length;
  }
  return ranges;
}

/**
 * Notes matching `query`, most recent first.
 *
 * A note matches on its text OR on any mood logged that day, so "anxious"
 * finds the days you felt it as well as the days you wrote it. An empty query
 * returns everything, which is what the screen shows before you type.
 */
export function searchNotes(rows: readonly NoteRow[], query: string): NoteMatch[] {
  const needle = normalizeQuery(query);
  const byRecency = [...rows].sort((a, b) => b.date.localeCompare(a.date));

  if (!needle) return byRecency.map((row) => ({ ...row, ranges: [] }));

  const out: NoteMatch[] = [];
  for (const row of byRecency) {
    const ranges = matchRanges(row.note, needle);
    const moodMatch = row.moods.some((label) => label.toLowerCase().includes(needle));
    if (ranges.length > 0 || moodMatch) out.push({ ...row, ranges });
  }
  return out;
}

/**
 * Split a note into alternating plain and matched pieces, for rendering.
 *
 * Returns one piece per span so the caller can map straight to <Text> runs
 * without any index arithmetic of its own.
 */
export function highlightPieces(
  text: string,
  ranges: readonly { start: number; end: number }[],
): { text: string; match: boolean }[] {
  if (ranges.length === 0) return [{ text, match: false }];

  const pieces: { text: string; match: boolean }[] = [];
  let at = 0;
  for (const range of ranges) {
    if (range.start > at) pieces.push({ text: text.slice(at, range.start), match: false });
    pieces.push({ text: text.slice(range.start, range.end), match: true });
    at = range.end;
  }
  if (at < text.length) pieces.push({ text: text.slice(at), match: false });
  return pieces;
}
