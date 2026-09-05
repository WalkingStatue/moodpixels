import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { DEFAULT_WEEK_START, loadWeekStart, type WeekStart } from '../lib/weekStart';

/**
 * The current "first day of week" preference.
 *
 * A hook rather than a context: the grid is the only screen whose layout
 * depends on it, and it is changed on a pushed settings screen that this
 * screen stays mounted underneath. Re-reading on focus is enough, and it keeps
 * one more provider off the tree.
 */
export function useWeekStart(): WeekStart {
  const [weekStart, setWeekStart] = useState<WeekStart>(DEFAULT_WEEK_START);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      loadWeekStart().then((stored) => {
        if (!cancelled) setWeekStart(stored);
      });
      return () => {
        cancelled = true;
      };
    }, []),
  );

  return weekStart;
}
