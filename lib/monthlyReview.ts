import { dateKey, daysInMonth } from './grid';
import { coOccurrences, moodFrequencies, type LoggedMood } from './insights';

export function completedReviewMonths(today: Date): [string, string] {
  const months = [-1, -2].map((offset) => {
    const month = new Date(today.getFullYear(), today.getMonth() + offset, 1);
    return dateKey(month.getFullYear(), month.getMonth() + 1, 1).slice(0, 7);
  });
  return [months[0], months[1]];
}

type Entry = { date: string; note: string | null };

export function monthlyReview(month: string, entries: readonly Entry[], moods: readonly LoggedMood[]) {
  const [year, monthNumber] = month.split('-').map(Number);
  const monthEntries = entries.filter((entry) => entry.date.startsWith(month));
  const monthMoods = moods.filter((mood) => mood.date.startsWith(month));
  return {
    month,
    daysLogged: monthEntries.length,
    daysInMonth: daysInMonth(year, monthNumber),
    topMoods: moodFrequencies(monthMoods).slice(0, 3),
    pairs: coOccurrences(monthMoods, 3),
    notes: monthEntries
      .flatMap(({ date, note }) => note?.trim() ? [{ date, note }] : [])
      .sort((a, b) => b.date.localeCompare(a.date)),
  };
}
