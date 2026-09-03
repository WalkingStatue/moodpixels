import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  DEFAULT_THEME_PREFERENCE,
  THEME_PREFERENCES,
  isThemePreference,
  parseThemePreference,
  resolveScheme,
  themePreferenceDescription,
  themePreferenceLabel,
} from '../lib/appearance';
import {
  DEFAULT_WEEK_START,
  isWeekStart,
  loadWeekStart,
  parseWeekStart,
  saveWeekStart,
  weekStartLabel,
} from '../lib/weekStart';
import {
  DEFAULT_AVATAR_EMOTION,
  DEFAULT_DISPLAY_NAME,
  MAX_DISPLAY_NAME_LENGTH,
  avatarOrDefault,
  displayNameOrDefault,
  isEmotionName,
  loadAvatarEmotion,
  loadDisplayName,
  normalizeDisplayName,
  saveAvatarEmotion,
  saveDisplayName,
} from '../lib/profile';
import { emotionMap } from '../components/MoodFace';
import type { EmotionName } from '../components/MoodFace';

beforeEach(async () => {
  await AsyncStorage.clear();
});

// ─── Q10 · appearance ──────────────────────────────────────────────────────

describe('theme preference', () => {
  it('recognises the three options and nothing else', () => {
    for (const value of THEME_PREFERENCES) expect(isThemePreference(value)).toBe(true);
    for (const value of ['Dark', 'auto', '', null, undefined, 0, {}]) {
      expect(isThemePreference(value)).toBe(false);
    }
  });

  it('falls back to following the system for an unreadable value', () => {
    // A key written by a future version, or a corrupted write, must not leave
    // the app with no theme at all.
    for (const value of [null, undefined, '', 'sepia', 'DARK']) {
      expect(parseThemePreference(value)).toBe(DEFAULT_THEME_PREFERENCE);
    }
    expect(DEFAULT_THEME_PREFERENCE).toBe('system');
  });

  it('round-trips each valid preference', () => {
    for (const value of THEME_PREFERENCES) expect(parseThemePreference(value)).toBe(value);
  });

  it('pins light and dark regardless of the system scheme', () => {
    for (const systemScheme of ['light', 'dark', null, undefined] as const) {
      expect(resolveScheme('light', systemScheme)).toBe('light');
      expect(resolveScheme('dark', systemScheme)).toBe('dark');
    }
  });

  it('follows the system when asked to', () => {
    expect(resolveScheme('system', 'dark')).toBe('dark');
    expect(resolveScheme('system', 'light')).toBe('light');
  });

  it('assumes light when the OS has not reported yet', () => {
    // Matches the CSS: `:root` carries the light tokens and `.dark:root`
    // overrides them, so light is the state before anything is applied.
    expect(resolveScheme('system', null)).toBe('light');
    expect(resolveScheme('system', undefined)).toBe('light');
  });

  it('labels and describes every option', () => {
    for (const value of THEME_PREFERENCES) {
      expect(themePreferenceLabel(value)).toBeTruthy();
      expect(themePreferenceDescription(value)).toBeTruthy();
    }
    expect(themePreferenceLabel('system')).toBe('Follow system');
  });
});

// ─── Q5 · week start ───────────────────────────────────────────────────────

describe('week start preference', () => {
  it('accepts only Sunday and Monday', () => {
    expect(isWeekStart(0)).toBe(true);
    expect(isWeekStart(1)).toBe(true);
    for (const value of [2, 6, -1, '0', null, undefined]) expect(isWeekStart(value)).toBe(false);
  });

  it('parses a stored value', () => {
    expect(parseWeekStart('0')).toBe(0);
    expect(parseWeekStart('1')).toBe(1);
  });

  it('falls back rather than producing a calendar off by a random offset', () => {
    for (const value of [null, undefined, '', '5', 'monday', 'NaN']) {
      expect(parseWeekStart(value)).toBe(DEFAULT_WEEK_START);
    }
  });

  it('round-trips through storage', async () => {
    await saveWeekStart(1);
    expect(await loadWeekStart()).toBe(1);
    await saveWeekStart(0);
    expect(await loadWeekStart()).toBe(0);
  });

  it('loads the default when nothing was stored', async () => {
    expect(await loadWeekStart()).toBe(DEFAULT_WEEK_START);
  });

  it('names both days', () => {
    expect(weekStartLabel(0)).toBe('Sunday');
    expect(weekStartLabel(1)).toBe('Monday');
  });
});

// ─── Q8 · display name ─────────────────────────────────────────────────────

describe('display name', () => {
  it('trims and collapses whitespace', () => {
    expect(normalizeDisplayName('  Dhruv  ')).toBe('Dhruv');
    // A name pasted from elsewhere can carry newlines, which would reflow the
    // settings card.
    expect(normalizeDisplayName('Dhruv\n\nSaija')).toBe('Dhruv Saija');
    expect(normalizeDisplayName('A   B\tC')).toBe('A B C');
  });

  it('caps the length', () => {
    const long = 'x'.repeat(MAX_DISPLAY_NAME_LENGTH + 20);
    expect(normalizeDisplayName(long)).toHaveLength(MAX_DISPLAY_NAME_LENGTH);
  });

  it('treats a blank name as no name', () => {
    for (const value of ['', '   ', '\n', '\t']) expect(normalizeDisplayName(value)).toBe('');
  });

  it('falls back to the placeholder for anything empty', () => {
    for (const value of [null, undefined, '', '   ']) {
      expect(displayNameOrDefault(value)).toBe(DEFAULT_DISPLAY_NAME);
    }
    expect(displayNameOrDefault('Dhruv')).toBe('Dhruv');
  });

  it('round-trips through storage', async () => {
    expect(await saveDisplayName('  Dhruv  ')).toBe('Dhruv');
    expect(await loadDisplayName()).toBe('Dhruv');
  });

  it('clears the stored name when saved blank, rather than storing whitespace', async () => {
    await saveDisplayName('Dhruv');
    expect(await saveDisplayName('   ')).toBe(DEFAULT_DISPLAY_NAME);
    expect(await loadDisplayName()).toBe(DEFAULT_DISPLAY_NAME);
  });

  it('loads the placeholder when nothing was ever set', async () => {
    expect(await loadDisplayName()).toBe(DEFAULT_DISPLAY_NAME);
  });
});

// ─── D3 · avatar face ──────────────────────────────────────────────────────

describe('avatar emotion', () => {
  const ALL = Object.keys(emotionMap) as EmotionName[];

  it('accepts every real emotion', () => {
    for (const emotion of ALL) expect(isEmotionName(emotion)).toBe(true);
    expect(ALL.length).toBeGreaterThan(20);
  });

  it('rejects anything that is not one', () => {
    for (const value of ['Calm', 'ecstatic', '', null, undefined, 0, {}]) {
      expect(isEmotionName(value)).toBe(false);
    }
  });

  it('falls back rather than rendering a face with no configuration', () => {
    // An emotion removed in a later version, or a corrupted write.
    for (const value of [null, undefined, '', 'ecstatic']) {
      expect(avatarOrDefault(value)).toBe(DEFAULT_AVATAR_EMOTION);
    }
  });

  it('keeps a stored emotion', () => {
    expect(avatarOrDefault('happy')).toBe('happy');
  });

  it('round-trips through storage', async () => {
    await saveAvatarEmotion('excited');
    expect(await loadAvatarEmotion()).toBe('excited');
  });

  it('loads the default when nothing was ever set', async () => {
    expect(await loadAvatarEmotion()).toBe(DEFAULT_AVATAR_EMOTION);
  });

  it('has a default that is a real emotion', () => {
    expect(isEmotionName(DEFAULT_AVATAR_EMOTION)).toBe(true);
  });
});
