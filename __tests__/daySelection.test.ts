import { promoteToPrimary, selectionOrder, toggleSelection } from '../lib/daySelection';

describe('toggleSelection', () => {
  it('appends a new mood to the end', () => {
    // Appending, not prepending: the first mood picked stays the primary one,
    // which is the entire point of the ordering.
    expect(toggleSelection([], 'a')).toEqual(['a']);
    expect(toggleSelection(['a'], 'b')).toEqual(['a', 'b']);
    expect(toggleSelection(['a', 'b'], 'c')).toEqual(['a', 'b', 'c']);
  });

  it('removes a mood that is already selected', () => {
    expect(toggleSelection(['a', 'b', 'c'], 'b')).toEqual(['a', 'c']);
    expect(toggleSelection(['a'], 'a')).toEqual([]);
  });

  it('keeps the order of the moods it does not touch', () => {
    expect(toggleSelection(['c', 'a', 'b'], 'a')).toEqual(['c', 'b']);
  });

  it('does not mutate its input', () => {
    const original = ['a', 'b'];
    toggleSelection(original, 'c');
    toggleSelection(original, 'a');
    expect(original).toEqual(['a', 'b']);
  });

  it('round-trips: adding then removing restores the original', () => {
    const original = ['a', 'b'];
    expect(toggleSelection(toggleSelection(original, 'c'), 'c')).toEqual(original);
  });
});

describe('promoteToPrimary', () => {
  it('moves a mood to the front', () => {
    expect(promoteToPrimary(['a', 'b', 'c'], 'c')).toEqual(['c', 'a', 'b']);
    expect(promoteToPrimary(['a', 'b'], 'b')).toEqual(['b', 'a']);
  });

  it('keeps the others in their relative order', () => {
    expect(promoteToPrimary(['a', 'b', 'c', 'd'], 'c')).toEqual(['c', 'a', 'b', 'd']);
  });

  // Returning the SAME array is load-bearing: the caller promotes inside
  // setState and only shows a toast when something actually moved.
  it('returns the original array when the mood is already first', () => {
    const original = ['a', 'b'];
    expect(promoteToPrimary(original, 'a')).toBe(original);
  });

  it('returns the original array when the mood is not selected', () => {
    const original = ['a', 'b'];
    expect(promoteToPrimary(original, 'z')).toBe(original);
  });

  it('is a no-op on an empty selection', () => {
    const original: string[] = [];
    expect(promoteToPrimary(original, 'a')).toBe(original);
  });

  it('does not mutate its input', () => {
    const original = ['a', 'b', 'c'];
    promoteToPrimary(original, 'c');
    expect(original).toEqual(['a', 'b', 'c']);
  });

  it('is idempotent', () => {
    const once = promoteToPrimary(['a', 'b', 'c'], 'b');
    expect(promoteToPrimary(once, 'b')).toBe(once);
  });

  it('never loses or duplicates a mood', () => {
    const selection = ['a', 'b', 'c', 'd'];
    for (const id of selection) {
      const promoted = promoteToPrimary(selection, id);
      expect(promoted).toHaveLength(selection.length);
      expect([...promoted].sort()).toEqual([...selection].sort());
    }
  });
});

describe('selectionOrder', () => {
  it('is 1-based, matching the badge on the pill', () => {
    expect(selectionOrder(['a', 'b', 'c'], 'a')).toBe(1);
    expect(selectionOrder(['a', 'b', 'c'], 'c')).toBe(3);
  });

  it('is undefined for an unselected mood', () => {
    expect(selectionOrder(['a', 'b'], 'z')).toBeUndefined();
    expect(selectionOrder([], 'a')).toBeUndefined();
  });

  it('tracks a promotion', () => {
    const selection = promoteToPrimary(['a', 'b', 'c'], 'c');
    expect(selectionOrder(selection, 'c')).toBe(1);
    expect(selectionOrder(selection, 'a')).toBe(2);
  });
});
