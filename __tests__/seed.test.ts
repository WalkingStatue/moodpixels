import { DEFAULT_MOODS } from '../db/defaultMoods';
import { emotionMap } from '../components/MoodFace/emotionMap';
import { moodColors } from '../components/MoodFace/moodColors';
import type { EmotionName } from '../components/MoodFace/types';

const ALL_EMOTIONS = Object.keys(emotionMap) as EmotionName[];
const norm = (s: string) => s.toLowerCase().trim();

describe('DEFAULT_MOODS', () => {
  it('seeds every built-in emotion exactly once', () => {
    const emotions = DEFAULT_MOODS.map((m) => m.emotion);
    expect(new Set(emotions).size).toBe(emotions.length);
    expect([...emotions].sort()).toEqual([...ALL_EMOTIONS].sort());
  });

  it('has a color for every seeded mood', () => {
    for (const mood of DEFAULT_MOODS) {
      expect(moodColors[mood.emotion]).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it('has unique labels', () => {
    const labels = DEFAULT_MOODS.map((m) => norm(m.label));
    expect(new Set(labels).size).toBe(labels.length);
  });

  it('never lets two moods claim the same alias', () => {
    // A collision here would let one mood adopt another's existing row and
    // leave that row to be archived — silently hiding logged history.
    const seen = new Map<string, string>();
    const collisions: string[] = [];
    for (const mood of DEFAULT_MOODS) {
      for (const name of [mood.label, ...(mood.aliases ?? [])]) {
        const key = norm(name);
        const owner = seen.get(key);
        if (owner) collisions.push(`"${name}" claimed by both ${owner} and ${mood.label}`);
        seen.set(key, mood.label);
      }
    }
    expect(collisions).toEqual([]);
  });

  it('carries an alias for every label the previous seed shipped', () => {
    // Without these, upgrading would archive the old rows and orphan their
    // history from the mood list.
    const legacy = [
      'Amazing',
      'Good',
      'Productive',
      'Normal',
      'Calm',
      'Stressed',
      'Annoyed',
      'Tired, Lazy',
      'Sick',
      'Horrible',
    ];
    const known = new Set(
      DEFAULT_MOODS.flatMap((m) => [m.label, ...(m.aliases ?? [])]).map(norm),
    );
    for (const label of legacy) {
      expect(known.has(norm(label))).toBe(true);
    }
  });
});
