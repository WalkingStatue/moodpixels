/**
 * Saving and sharing the grid image.
 *
 * `captureRef` produced a bare screenshot with no indication of whose year it
 * was or which one — fine on your own phone, meaningless once sent to someone.
 *
 * Pure, with no native import, so the captions are testable: importing
 * `expo-media-library` here would take the whole module down under jest. The
 * gallery write lives in lib/gallery.ts for that reason.
 */

import { MONTH_NAMES, parseDate } from './grid';

export type SharePeriod = 'day' | 'week' | 'month' | 'year';

/**
 * Caption for the shared image.
 *
 * Says which period it covers, because a grid of colours is unreadable without
 * it, and how many days are logged, because that is the thing people are
 * actually pleased about.
 */
export function shareCaption(
  scope: SharePeriod,
  reference: string,
  loggedCount: number,
): { title: string; subtitle: string } {
  const date = parseDate(reference);
  const days = `${loggedCount} ${loggedCount === 1 ? 'day' : 'days'} logged`;

  switch (scope) {
    case 'day':
      return {
        title: `${date.getDate()} ${MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}`,
        subtitle: 'MoodPixels',
      };
    case 'week':
      return { title: 'A week in pixels', subtitle: `MoodPixels · ${days}` };
    case 'month':
      return {
        title: `${MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}`,
        subtitle: `MoodPixels · ${days}`,
      };
    default:
      return { title: `${date.getFullYear()} in pixels`, subtitle: `MoodPixels · ${days}` };
  }
}
