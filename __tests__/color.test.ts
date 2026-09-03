import {
  darkenColor,
  getReadableTextColor,
  hexToHSL,
  hexToRgb,
  hslToHex,
  lightenColor,
  mixColors,
  withAlpha,
  withLightness,
} from '../lib/color';

describe('hexToRgb', () => {
  it('parses 6-digit hex', () => {
    expect(hexToRgb('#FFFFFF')).toEqual([255, 255, 255]);
    expect(hexToRgb('#000000')).toEqual([0, 0, 0]);
    expect(hexToRgb('#1A7F72')).toEqual([26, 127, 114]);
  });

  it('expands 3-digit shorthand', () => {
    expect(hexToRgb('#FFF')).toEqual([255, 255, 255]);
    expect(hexToRgb('#08F')).toEqual([0, 136, 255]);
  });

  it('tolerates a missing hash and surrounding space', () => {
    expect(hexToRgb('1A7F72')).toEqual([26, 127, 114]);
    expect(hexToRgb('  #1A7F72  ')).toEqual([26, 127, 114]);
  });

  it('is case insensitive', () => {
    expect(hexToRgb('#1a7f72')).toEqual(hexToRgb('#1A7F72'));
  });

  it('falls back to black on garbage rather than producing NaN channels', () => {
    // NaN would propagate into every derived colour silently.
    for (const bad of ['', '#12', 'not-a-color', '#GGGGGG', '#12345']) {
      expect(hexToRgb(bad)).toEqual([0, 0, 0]);
    }
  });
});

describe('hexToHSL / hslToHex', () => {
  it('round-trips the mood palette within rounding error', () => {
    for (const hex of ['#1A7F72', '#22C55E', '#F87171', '#2DD4A8', '#18181B']) {
      const [h, s, l] = hexToHSL(hex);
      const back = hslToHex(h, s, l);
      const [r1, g1, b1] = hexToRgb(hex);
      const [r2, g2, b2] = hexToRgb(back);
      expect(Math.abs(r1 - r2)).toBeLessThanOrEqual(2);
      expect(Math.abs(g1 - g2)).toBeLessThanOrEqual(2);
      expect(Math.abs(b1 - b2)).toBeLessThanOrEqual(2);
    }
  });

  it('reports greys as having no saturation', () => {
    const [, s] = hexToHSL('#808080');
    expect(s).toBeCloseTo(0);
  });

  it('always emits a 6-digit hex', () => {
    for (const l of [0, 1, 50, 99, 100]) {
      expect(hslToHex(200, 50, l)).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it('clamps rather than overflowing at the extremes', () => {
    expect(hslToHex(0, 0, 0)).toBe('#000000');
    expect(hslToHex(0, 0, 100)).toBe('#ffffff');
  });
});

describe('withLightness', () => {
  it('sets lightness absolutely, whatever the source', () => {
    // The point of this over darken/lighten: a relative shift gives wildly
    // different contrast depending on how light the input happened to be.
    for (const hex of ['#22C55E', '#0B3D1F', '#EAFBEF']) {
      const [, , l] = hexToHSL(withLightness(hex, 40));
      expect(l).toBeCloseTo(40, 0);
    }
  });

  it('keeps the hue', () => {
    const [h] = hexToHSL('#22C55E');
    const [h2] = hexToHSL(withLightness('#22C55E', 30));
    expect(Math.abs(h - h2)).toBeLessThan(2);
  });

  it('floors saturation so a washed-out colour does not read as grey', () => {
    const [, s] = hexToHSL(withLightness('#9E9E9E', 40, 35));
    expect(s).toBeGreaterThanOrEqual(34);
  });

  it('clamps lightness into range', () => {
    expect(withLightness('#22C55E', -50)).toBe('#000000');
    expect(withLightness('#22C55E', 150)).toBe('#ffffff');
  });
});

describe('darkenColor / lightenColor', () => {
  it('moves lightness in the expected direction', () => {
    const base = hexToHSL('#22C55E')[2];
    expect(hexToHSL(darkenColor('#22C55E', 20))[2]).toBeLessThan(base);
    expect(hexToHSL(lightenColor('#22C55E', 20))[2]).toBeGreaterThan(base);
  });

  it('never leaves the 0-100 range', () => {
    expect(hexToHSL(darkenColor('#000000', 50))[2]).toBeGreaterThanOrEqual(0);
    expect(hexToHSL(lightenColor('#FFFFFF', 50))[2]).toBeLessThanOrEqual(100);
  });
});

describe('mixColors', () => {
  it('returns the endpoints at t=0 and t=1', () => {
    expect(mixColors('#000000', '#FFFFFF', 0)).toBe('#000000');
    expect(mixColors('#000000', '#FFFFFF', 1)).toBe('#ffffff');
  });

  it('lands halfway at t=0.5', () => {
    expect(mixColors('#000000', '#FFFFFF', 0.5)).toBe('#808080');
  });

  it('clamps t rather than extrapolating past the endpoints', () => {
    expect(mixColors('#000000', '#FFFFFF', -1)).toBe('#000000');
    expect(mixColors('#000000', '#FFFFFF', 2)).toBe('#ffffff');
  });
});

describe('withAlpha', () => {
  it('builds an rgba string', () => {
    expect(withAlpha('#1A7F72', 0.5)).toBe('rgba(26, 127, 114, 0.5)');
  });

  it('clamps alpha', () => {
    expect(withAlpha('#000000', -1)).toBe('rgba(0, 0, 0, 0)');
    expect(withAlpha('#000000', 9)).toBe('rgba(0, 0, 0, 1)');
  });
});

describe('getReadableTextColor', () => {
  it('picks dark text on light backgrounds and light on dark', () => {
    expect(getReadableTextColor('#FFFFFF')).toBe('#18181B');
    expect(getReadableTextColor('#000000')).toBe('#FFFFFF');
  });

  it('picks dark text on a pale mood colour', () => {
    // The bug it was written for: white labels on yellow or cyan.
    expect(getReadableTextColor('#FDE047')).toBe('#18181B');
    expect(getReadableTextColor('#67E8F9')).toBe('#18181B');
  });

  it('is suboptimal in the mid-tone band — see TODO.md D6', () => {
    /*
     * Documents the known flaw rather than asserting it is correct. This
     * switches at relative luminance 0.5, but the true black/white crossover
     * is ~0.179, so a mid-tone gets white text where black would contrast
     * more. `preferredTextOn` in the same module does it properly; MoodFace
     * still uses this one, so changing it is a visual change.
     */
    expect(getReadableTextColor('#8FA98F')).toBe('#FFFFFF');
  });

  it('only ever returns one of the two tokens', () => {
    for (const hex of ['#22C55E', '#1A7F72', '#F87171', '#2DD4A8', '#808080']) {
      expect(['#18181B', '#FFFFFF']).toContain(getReadableTextColor(hex));
    }
  });
});
