import {
  contrastRatio,
  deriveAccent,
  palette,
  resolveTheme,
  themeCssVars,
  type ColorScheme,
} from '../lib/theme';
import { NEAR_BLACK, NEAR_WHITE, hexToHSL, preferredTextOn, relativeLuminance } from '../lib/color';
import {
  __resetThemeStore,
  getAccentBase,
  getThemeState,
  setAccentBase,
  setScheme,
} from '../lib/themeStore';
import { moodColors } from '../components/MoodFace';
import type { EmotionName } from '../components/MoodFace';

const SCHEMES: ColorScheme[] = ['light', 'dark'];
const MOODS = Object.entries(moodColors) as [EmotionName, string][];

/** WCAG AA for body text. */
const AA = 4.5;

/**
 * Assert a ratio for every mood, reporting ALL the failures at once.
 *
 * A bare `expect(ratio).toBeGreaterThanOrEqual(AA)` inside the loop stops at
 * the first bad mood and never says which it was — useless when the fix is to
 * retune a lightness constant against the worst case.
 */
function expectAllMoodsClear(
  ratioFor: (hex: string) => number,
  threshold = AA,
): void {
  const failures = MOODS.filter(([, hex]) => ratioFor(hex) < threshold).map(
    ([name, hex]) => `${name} (${hex}): ${ratioFor(hex).toFixed(2)}`,
  );
  expect(failures).toEqual([]);
}

afterEach(() => {
  __resetThemeStore();
});

describe('preferredTextOn', () => {
  it('picks whichever of near-black / white actually contrasts more', () => {
    for (const [, hex] of MOODS) {
      const chosen = preferredTextOn(hex);
      const other = chosen === NEAR_BLACK ? NEAR_WHITE : NEAR_BLACK;
      expect(contrastRatio(hex, chosen)).toBeGreaterThanOrEqual(contrastRatio(hex, other));
    }
  });

  it('switches at the true crossover, not at luminance 0.5', () => {
    // Contrast against white is 1.05/(L+0.05) and against black (L+0.05)/0.05,
    // equal at L ~ 0.179. A mid-tone colour above that must take BLACK text —
    // this is exactly the band the old 0.5 threshold got wrong.
    const midTone = '#8FA98F';
    expect(relativeLuminance(midTone)).toBeGreaterThan(0.179);
    expect(relativeLuminance(midTone)).toBeLessThan(0.5);
    expect(preferredTextOn(midTone)).toBe(NEAR_BLACK);
  });

  it('takes white on very dark colours and black on very light ones', () => {
    expect(preferredTextOn('#000000')).toBe(NEAR_WHITE);
    expect(preferredTextOn('#FFFFFF')).toBe(NEAR_BLACK);
  });
});

// The point of the whole feature: any of the 27 mood colours can become the
// app's accent, and a mood's raw hex is chosen to look good as a filled grid
// cell — not behind a label.
describe('deriveAccent is readable for every mood, in both schemes', () => {
  it.each(SCHEMES)('%s: label on the accent clears AA', (scheme) => {
    expectAllMoodsClear((hex) => {
      const { accent, accentContrast } = deriveAccent(hex, scheme);
      return contrastRatio(accent, accentContrast);
    });
  });

  it.each(SCHEMES)('%s: the accent itself is legible on the surface', (scheme) => {
    // The accent is not only a fill — it is the tab bar's active tint, link
    // text and icon colour, drawn straight onto surface.
    expectAllMoodsClear((hex) =>
      contrastRatio(deriveAccent(hex, scheme).accent, palette[scheme].surface),
    );
  });

  it.each(SCHEMES)('%s: the badge label is legible on its own tint', (scheme) => {
    expectAllMoodsClear((hex) => {
      const { badgeBg, badgeText } = deriveAccent(hex, scheme);
      return contrastRatio(badgeText, badgeBg);
    });
  });

  it.each(SCHEMES)('%s: the soft tint carries real saturation, not grey (D10)', (scheme) => {
    // The old approach mixed a darkened accent into the background, which
    // desaturated the tint into a warm grey. The fix derives from the original
    // hex at high lightness, preserving the hue.
    const failures = MOODS.filter(([, hex]) => {
      const { accentSoft } = deriveAccent(hex, scheme);
      const [, s] = hexToHSL(accentSoft);
      return s < 10; // anything below 10 is visually grey
    }).map(([name, hex]) => {
      const [, s] = hexToHSL(deriveAccent(hex, scheme).accentSoft);
      return `${name} (${hex}): saturation=${s.toFixed(1)}`;
    });
    expect(failures).toEqual([]);
  });

  it('produces valid 6-digit hex for every token', () => {
    for (const scheme of SCHEMES) {
      for (const [, hex] of MOODS) {
        for (const value of Object.values(deriveAccent(hex, scheme))) {
          expect(value).toMatch(/^#[0-9a-f]{6}$/i);
        }
      }
    }
  });

  it('keeps the hue, so the accent reads as the mood it came from', () => {
    // Two moods with different hues must not collapse to the same accent.
    const accents = new Set(MOODS.map(([, hex]) => deriveAccent(hex, 'light').accent));
    expect(accents.size).toBeGreaterThan(MOODS.length / 2);
  });
});

describe('resolveTheme', () => {
  it('keeps the built-in palette when no accent is chosen', () => {
    for (const scheme of SCHEMES) {
      expect(resolveTheme(scheme, null)).toEqual(palette[scheme]);
    }
  });

  it('replaces only the accent tokens, leaving the neutrals alone', () => {
    const resolved = resolveTheme('light', moodColors.happy);
    const base = palette.light;

    expect(resolved.accent).not.toBe(base.accent);
    // Neutrals, danger and success are not the user's to tint: a red that is
    // not red stops reading as a warning.
    for (const key of ['background', 'surface', 'border', 'text', 'danger', 'success'] as const) {
      expect(resolved[key]).toBe(base[key]);
    }
  });
});

describe('themeCssVars with an accent', () => {
  it('emits the derived accent rather than the palette default', () => {
    const withAccent = themeCssVars('light', moodColors.happy);
    const plain = themeCssVars('light');

    expect(withAccent['--accent']).not.toBe(plain['--accent']);
    expect(withAccent['--background']).toBe(plain['--background']);
    expect(withAccent['--accent']).toMatch(/^\d{1,3} \d{1,3} \d{1,3}$/);
  });

  it('still emits every token', () => {
    expect(Object.keys(themeCssVars('dark', moodColors.sad)).sort()).toEqual(
      Object.keys(themeCssVars('dark')).sort(),
    );
  });
});

describe('theme store', () => {
  it('starts empty, so anything outside the provider falls back', () => {
    expect(getAccentBase()).toBeNull();
    expect(getThemeState().scheme).toBeNull();
  });

  it('holds and clears the chosen accent', () => {
    setAccentBase('#112233');
    expect(getAccentBase()).toBe('#112233');

    setAccentBase(null);
    expect(getAccentBase()).toBeNull();
  });

  it('holds the scheme AppearanceProvider derived', () => {
    setScheme('dark');
    expect(getThemeState().scheme).toBe('dark');
    setScheme('light');
    expect(getThemeState().scheme).toBe('light');
  });

  it('keeps a stable snapshot identity between writes', () => {
    // useSyncExternalStore compares snapshots by reference; a fresh object on
    // every read loops forever.
    setScheme('dark');
    expect(getThemeState()).toBe(getThemeState());
  });

  it('does not churn the snapshot on a no-op write', () => {
    setScheme('dark');
    const before = getThemeState();
    setScheme('dark');
    expect(getThemeState()).toBe(before);
  });

  it('keeps scheme and accent independent', () => {
    setScheme('dark');
    setAccentBase('#112233');
    expect(getThemeState()).toEqual({ scheme: 'dark', accentBase: '#112233' });
  });
});
