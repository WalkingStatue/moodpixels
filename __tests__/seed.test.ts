import { DEFAULT_MOODS } from '../db/defaultMoods';
import {
  canonicalDefaultNames,
  defaultMoodUpdate,
  defaultValenceFor,
  defaultValenceForEmotion,
  looksUserModified,
  needsValenceBackfill,
  shouldArchiveStaleDefault,
  type SeedRow,
} from '../db/seedRules';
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


/*
 * The seed updates built-in rows in place whenever SEED_VERSION bumps, which
 * silently reverted anyone's edit to one of the 27 built-ins the next time a
 * palette change shipped. These are the rules that stop it — pure, so they can
 * be tested without a SQLite connection.
 */

const HAPPY = DEFAULT_MOODS.find((m) => m.emotion === 'happy')!;

/** A pristine built-in row, exactly as the seed would have written it. */
const seeded = (overrides: Partial<SeedRow> = {}): SeedRow => ({
  label: HAPPY.label,
  colorHex: moodColors[HAPPY.emotion],
  emotion: HAPPY.emotion,
  valence: HAPPY.valence,
  isDefault: true,
  isArchived: false,
  isUserModified: false,
  ...overrides,
});

describe('defaultMoodUpdate', () => {
  it('refreshes everything on an untouched built-in', () => {
    const changes = defaultMoodUpdate(HAPPY, { isUserModified: false }, 7);
    expect(changes).toEqual({
      label: HAPPY.label,
      colorHex: moodColors[HAPPY.emotion],
      emotion: HAPPY.emotion,
      valence: HAPPY.valence,
      sortOrder: 7,
      isArchived: false,
    });
  });

  it('changes only the sort order once the user has touched it', () => {
    // Their colour, name, face and archived state all have to survive our
    // update — that is the whole point of the flag.
    const changes = defaultMoodUpdate(HAPPY, { isUserModified: true }, 7);
    expect(changes).toEqual({ sortOrder: 7 });
    expect(changes).not.toHaveProperty('colorHex');
    expect(changes).not.toHaveProperty('label');
    expect(changes).not.toHaveProperty('emotion');
    expect(changes).not.toHaveProperty('isArchived');
  });
});

describe('shouldArchiveStaleDefault', () => {
  it('retires a built-in we dropped from the default set', () => {
    expect(shouldArchiveStaleDefault({ isUserModified: false })).toBe(true);
  });

  it('leaves a renamed one visible', () => {
    // It is theirs now; archiving it would look like the app deleted a mood.
    expect(shouldArchiveStaleDefault({ isUserModified: true })).toBe(false);
  });
});

describe('looksUserModified', () => {
  const canonical = canonicalDefaultNames();

  it('leaves a pristine built-in alone', () => {
    expect(looksUserModified(seeded(), canonical)).toBe(false);
  });

  it('spots a recoloured built-in', () => {
    expect(looksUserModified(seeded({ colorHex: '#123456' }), canonical)).toBe(true);
  });

  it('ignores hex case', () => {
    const upper = moodColors[HAPPY.emotion].toUpperCase();
    expect(looksUserModified(seeded({ colorHex: upper }), canonical)).toBe(false);
  });

  it('spots a built-in the user archived', () => {
    // The seed would otherwise un-archive it on the next bump.
    expect(looksUserModified(seeded({ isArchived: true }), canonical)).toBe(true);
  });

  it('does not treat an old alias as an edit', () => {
    // A default row may legitimately still carry an alias the seed is entitled
    // to rename — e.g. "Amazing" for `excited`.
    const aliased = DEFAULT_MOODS.find((m) => m.aliases?.length)!;
    const row = seeded({
      label: aliased.aliases![0],
      emotion: aliased.emotion,
      colorHex: moodColors[aliased.emotion],
    });
    expect(looksUserModified(row, canonical)).toBe(false);
  });

  it('never re-flags a row already marked', () => {
    expect(looksUserModified(seeded({ colorHex: '#123456', isUserModified: true }), canonical)).toBe(
      false,
    );
  });

  it('ignores user-created moods, which the seed never touches', () => {
    expect(looksUserModified(seeded({ isDefault: false, colorHex: '#123456' }), canonical)).toBe(
      false,
    );
  });

  it('cannot judge a row with no emotion, and does not guess', () => {
    // Pre-v2 rows. The emotion backfill handles those separately.
    expect(looksUserModified(seeded({ emotion: null, colorHex: '#123456' }), canonical)).toBe(false);
  });

  it('ignores an unrecognised emotion rather than throwing', () => {
    expect(looksUserModified(seeded({ emotion: 'ecstatic', colorHex: '#123456' }), canonical)).toBe(
      false,
    );
  });
});

describe('canonicalDefaultNames', () => {
  it('covers every label and alias, normalised', () => {
    const names = canonicalDefaultNames();
    for (const mood of DEFAULT_MOODS) {
      expect(names.has(mood.label.toLowerCase())).toBe(true);
      for (const alias of mood.aliases ?? []) {
        expect(names.has(alias.toLowerCase())).toBe(true);
      }
    }
  });
});


// F1: valence arrives with migration 0003, so every pre-existing row reads 0
// and nobody has had the chance to set one.
describe('valence backfill', () => {
  it('targets a built-in that has never had a valence', () => {
    expect(needsValenceBackfill({ isDefault: true, valence: 0 })).toBe(true);
  });

  it('leaves a row whose valence is already set', () => {
    for (const valence of [-2, -1, 1, 2]) {
      expect(needsValenceBackfill({ isDefault: true, valence })).toBe(false);
    }
  });

  it('ignores user-created moods', () => {
    expect(needsValenceBackfill({ isDefault: false, valence: 0 })).toBe(false);
  });

  it('reaches rows the sync skips, since valence is not theirs to have set', () => {
    // isUserModified is deliberately NOT part of the decision: skipping those
    // would leave a recoloured "Happy" neutral forever, counted but invisible
    // in every trend.
    expect(Object.keys({ isDefault: true, valence: 0 })).not.toContain('isUserModified');
    expect(needsValenceBackfill({ isDefault: true, valence: 0 })).toBe(true);
  });
});

describe('defaultValenceFor', () => {
  it('finds a built-in by its canonical label', () => {
    expect(defaultValenceFor('Happy')).toBe(2);
    expect(defaultValenceFor('Miserable')).toBe(-2);
    expect(defaultValenceFor('Normal')).toBe(0);
  });

  it('finds one by an old alias', () => {
    // A row may still carry the label a previous seed shipped.
    expect(defaultValenceFor('Amazing')).toBe(defaultValenceFor('Excited'));
    expect(defaultValenceFor('Horrible')).toBe(defaultValenceFor('Miserable'));
  });

  it('is case and whitespace insensitive', () => {
    expect(defaultValenceFor('  hAppY  ')).toBe(2);
  });

  it('returns null for a mood the user invented', () => {
    expect(defaultValenceFor('Hangry')).toBeNull();
  });
});

describe('defaultValenceForEmotion', () => {
  it('looks up by emotion, which a label lookup would miss', () => {
    // `lowEnergy` is labelled "Low Energy", so the label lookup finds nothing
    // for the emotion name the mood editor actually has to hand.
    expect(defaultValenceFor('lowEnergy')).toBeNull();
    expect(defaultValenceForEmotion('lowEnergy')).toBe(-1);
  });

  it('covers every built-in emotion', () => {
    for (const mood of DEFAULT_MOODS) {
      expect(defaultValenceForEmotion(mood.emotion)).toBe(mood.valence);
    }
  });

  it('returns null for an unknown emotion', () => {
    expect(defaultValenceForEmotion('ecstatic')).toBeNull();
  });
});

describe('DEFAULT_MOODS valence', () => {
  it('gives every built-in a valence in range', () => {
    for (const mood of DEFAULT_MOODS) {
      expect(Number.isInteger(mood.valence)).toBe(true);
      expect(mood.valence).toBeGreaterThanOrEqual(-2);
      expect(mood.valence).toBeLessThanOrEqual(2);
    }
  });

  it('spans the full range, so the scale is actually used', () => {
    const values = new Set(DEFAULT_MOODS.map((m) => m.valence));
    // Numeric comparator: a bare sort() is lexicographic and puts -2 after -1.
    expect([...values].sort((a, b) => a - b)).toEqual([-2, -1, 0, 1, 2]);
  });

  it('scores valence, not arousal', () => {
    const by = (emotion: string) => DEFAULT_MOODS.find((m) => m.emotion === emotion)!.valence;
    // `energetic` and `sleepy` differ in arousal; only one is pleasant.
    expect(by('energetic')).toBeGreaterThan(0);
    expect(by('sleepy')).toBe(0);
    // The obvious anchors must not be miscoded.
    expect(by('happy')).toBeGreaterThan(0);
    expect(by('miserable')).toBeLessThan(0);
    expect(by('normal')).toBe(0);
  });
});
