/**
 * The "first day of week" preference.
 *
 * `startOfWeek` used to subtract `getDay()` outright, which hardcoded a
 * Sunday-first week — the minority convention worldwide. The calendar geometry
 * now takes a `WeekStart`, and this module remembers which one the user picked.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_WEEK_START, type WeekStart } from './grid';

export const WEEK_START_KEY = 'moodpixels_week_start';

export type { WeekStart };
export { DEFAULT_WEEK_START };

/** Only Sunday (0) and Monday (1) are offered. */
export function isWeekStart(value: unknown): value is WeekStart {
  return value === 0 || value === 1;
}

/**
 * Read back a stored value, falling back to the default for anything
 * unrecognised rather than producing a calendar off by some arbitrary number
 * of days.
 */
export function parseWeekStart(value: string | null | undefined): WeekStart {
  if (value === null || value === undefined || value === '') return DEFAULT_WEEK_START;
  const parsed = Number(value);
  return isWeekStart(parsed) ? parsed : DEFAULT_WEEK_START;
}

export function weekStartLabel(weekStart: WeekStart): string {
  return weekStart === 1 ? 'Monday' : 'Sunday';
}

export async function loadWeekStart(): Promise<WeekStart> {
  try {
    return parseWeekStart(await AsyncStorage.getItem(WEEK_START_KEY));
  } catch {
    return DEFAULT_WEEK_START;
  }
}

export async function saveWeekStart(weekStart: WeekStart): Promise<void> {
  await AsyncStorage.setItem(WEEK_START_KEY, String(weekStart));
}
