import { readFileSync } from 'fs';
import { join } from 'path';
import { palette, themeCssVars, type ColorScheme } from '../lib/theme';
import { hexToRgb } from '../lib/color';

/*
 * lib/theme.ts and global/global.css declare the same design tokens twice: the
 * stylesheet is the first-paint default, and the JS palette feeds NativeWind's
 * `vars()` at runtime (see ThemeVarsRoot). They used to be kept in step by a
 * comment saying "keep these in sync". This asserts it instead.
 */

const css = readFileSync(join(__dirname, '..', 'global', 'global.css'), 'utf8');

/**
 * The stylesheet with `/* ... *\/` comments removed.
 *
 * Structural assertions run against this: the token declarations carry inline
 * hex comments, and the file header explains in prose why the dark block is
 * NOT a `prefers-color-scheme` media query — which a naive search for that
 * string would flag as the very thing it is documenting.
 */
const cssWithoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '');

/** Pull one selector's `--token: R G B;` declarations out of global.css. */
function cssVarsFor(selector: string): Record<string, string> {
  const start = css.indexOf(selector);
  if (start === -1) throw new Error(`global.css has no ${selector} block`);

  const open = css.indexOf('{', start);
  const close = css.indexOf('}', open);
  const body = css.slice(open + 1, close);

  const out: Record<string, string> = {};
  for (const [, name, value] of body.matchAll(/(--[a-z-]+)\s*:\s*([^;]+);/g)) {
    out[name] = value.trim();
  }
  return out;
}

const LIGHT_SELECTOR = ':root {';

describe('themeCssVars', () => {
  it('emits every palette colour as a kebab-case custom property', () => {
    for (const scheme of ['light', 'dark'] as const) {
      const produced = themeCssVars(scheme);
      expect(Object.keys(produced)).toHaveLength(Object.keys(palette[scheme]).length);
      expect(produced['--background']).toBeDefined();
      expect(produced['--surface-sunken']).toBeDefined();
      expect(produced['--text-muted']).toBeDefined();
      expect(produced['--accent-contrast']).toBeDefined();
    }
  });

  it('emits "R G B" triplets, not hex', () => {
    // tailwind.config.js reads them as `rgb(var(--x) / <alpha-value>)`, which
    // is what keeps the opacity utilities (bg-surface/80) working.
    for (const scheme of ['light', 'dark'] as const) {
      for (const value of Object.values(themeCssVars(scheme))) {
        expect(value).toMatch(/^\d{1,3} \d{1,3} \d{1,3}$/);
        for (const channel of value.split(' ').map(Number)) {
          expect(channel).toBeGreaterThanOrEqual(0);
          expect(channel).toBeLessThanOrEqual(255);
        }
      }
    }
  });

  it('converts each hex faithfully', () => {
    const [r, g, b] = hexToRgb(palette.light.accent);
    expect(themeCssVars('light')['--accent']).toBe(`${r} ${g} ${b}`);
  });

  it('gives light and dark genuinely different tokens', () => {
    const light = themeCssVars('light');
    const dark = themeCssVars('dark');
    expect(light['--background']).not.toBe(dark['--background']);
    expect(light['--text']).not.toBe(dark['--text']);
  });
});

describe('lib/theme.ts agrees with global/global.css', () => {
  it('the stylesheet light tokens match the palette', () => {
    // The stylesheet is only the first-paint default now, but a default that
    // disagrees with the palette would flash the wrong colours before mount.
    const fromCss = cssVarsFor(LIGHT_SELECTOR);
    const fromJs = themeCssVars('light');

    expect(Object.keys(fromJs).sort()).toEqual(Object.keys(fromCss).sort());

    for (const [name, value] of Object.entries(fromJs)) {
      // Normalise whitespace: the CSS is hand-aligned in columns.
      expect(fromCss[name].replace(/\s+/g, ' ')).toBe(value);
    }
  });
});

describe('global/global.css structure', () => {
  it('carries no second theming mechanism', () => {
    /*
     * ThemeVarsRoot is the only thing that themes the app. A stylesheet dark
     * block — whether `.dark:root` or a `prefers-color-scheme` media query —
     * resolves on NativeWind's colour scheme while the injected variables
     * resolve on ours, and when the two disagreed mid-transition the app
     * rendered light cards with near-white dark-mode text on them.
     */
    expect(cssWithoutComments).not.toContain('.dark:root');
    expect(cssWithoutComments).not.toMatch(/@media\s*\(prefers-color-scheme/);
  });

  it('defines every token the palette has, so nothing is missing pre-mount', () => {
    const light = cssVarsFor(LIGHT_SELECTOR);
    for (const name of Object.keys(themeCssVars('dark'))) {
      expect(light[name]).toBeDefined();
    }
  });
});
