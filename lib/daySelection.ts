/**
 * Mood selection for one day.
 *
 * Order is meaningful, not incidental: it is written to
 * `day_entry_moods.logged_order`, drives the diagonal split of the grid cell
 * (see lib/diagonal.ts), and `loggedOrder === 0` is what Insights counts as the
 * day's primary mood. Extracted as pure functions so those rules have tests
 * rather than living inside a `setState` callback.
 */

/**
 * Add a mood to the end of the selection, or remove it.
 *
 * Appending — rather than inserting at the front — means the first mood a
 * person picks stays their primary one, which is what the ordering is for.
 */
export function toggleSelection(selected: readonly string[], id: string): string[] {
  return selected.includes(id) ? selected.filter((m) => m !== id) : [...selected, id];
}

/**
 * Move a mood to the front, keeping the others in their relative order.
 *
 * Returns the ORIGINAL array when nothing would change — the mood is absent, or
 * already first — so a caller in `setState` does not trigger a pointless
 * re-render, and the "promoted" toast does not fire on a no-op.
 */
export function promoteToPrimary(selected: readonly string[], id: string): string[] {
  const index = selected.indexOf(id);
  if (index <= 0) return selected as string[];
  return [id, ...selected.filter((m) => m !== id)];
}

/** 1-based position of a mood in the selection, or `undefined` if unselected. */
export function selectionOrder(selected: readonly string[], id: string): number | undefined {
  const index = selected.indexOf(id);
  return index === -1 ? undefined : index + 1;
}
