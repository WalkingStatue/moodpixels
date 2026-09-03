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

const SELECTORS: Record<ColorScheme, string> = {
  light: ':root {',
  dark: '.dark:root {',
};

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
  it.each(['light', 'dark'] as const)('%s tokens match', (scheme) => {
    const fromCss = cssVarsFor(SELECTORS[scheme]);
    const fromJs = themeCssVars(scheme);

    // Same set of tokens on both sides — neither may drift ahead.
    expect(Object.keys(fromJs).sort()).toEqual(Object.keys(fromCss).sort());

    for (const [name, value] of Object.entries(fromJs)) {
      // Normalise whitespace: the CSS is hand-aligned in columns.
      expect(fromCss[name].replace(/\s+/g, ' ')).toBe(value);
    }
  });
});

describe('global/global.css structure', () => {
  it('declares the dark tokens under .dark:root, not a media query', () => {
    // `darkMode: 'class'` means NativeWind drives the variant from its own
    // colour-scheme state. A `prefers-color-scheme` block here would override
    // a user who pinned light or dark, which is the whole point of the setting.
    expect(cssWithoutComments).toContain('.dark:root');
    expect(cssWithoutComments).not.toMatch(/@media\s*\(prefers-color-scheme/);
  });

  it('gives every token a light value at bare :root', () => {
    // The light block is the pre-mount default, so no token may exist only
    // inside the dark block.
    const light = cssVarsFor(SELECTORS.light);
    for (const name of Object.keys(cssVarsFor(SELECTORS.dark))) {
      expect(light[name]).toBeDefined();
    }
  });
});
