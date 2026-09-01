/** Parse a #RGB or #RRGGBB string into [r, g, b] channels (0-255). */
export function hexToRgb(hex: string): [number, number, number] {
  let h = hex.replace('#', '').trim();
  if (h.length === 3) {
    h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  }
  const num = parseInt(h, 16);
  if (Number.isNaN(num) || h.length !== 6) return [0, 0, 0];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

/**
 * Pick a readable text color (#18181B near-black or #FFFFFF white) to render
 * ON TOP of an arbitrary background color, using WCAG relative luminance.
 * Fixes unreadable white labels on light mood colors (e.g. yellow, cyan).
 */
export function getReadableTextColor(backgroundHex: string): '#18181B' | '#FFFFFF' {
  const [r, g, b] = hexToRgb(backgroundHex).map((c) => c / 255);
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const luminance = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return luminance > 0.5 ? '#18181B' : '#FFFFFF';
}

// ─── HSL helpers (used by MoodFace) ─────────────────────────────────────────

/** Convert a hex color to [h, s, l] where h is 0-360, s/l are 0-100. */
export function hexToHSL(hex: string): [number, number, number] {
  const [rr, gg, bb] = hexToRgb(hex);
  const r = rr / 255;
  const g = gg / 255;
  const b = bb / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l * 100];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
  else if (max === g) h = ((b - r) / d + 2) / 6;
  else h = ((r - g) / d + 4) / 6;
  return [h * 360, s * 100, l * 100];
}

/** Convert [h, s, l] back to a hex string. */
export function hslToHex(h: number, s: number, l: number): string {
  const s1 = s / 100;
  const l1 = l / 100;
  const a = s1 * Math.min(l1, 1 - l1);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const color = l1 - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * Math.max(0, Math.min(1, color)))
      .toString(16)
      .padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

/**
 * Darken a hex color by reducing lightness.
 * Used by MoodFace to derive feature stroke colors from the face fill.
 * @param hex   — base color
 * @param amount — lightness reduction (0-100, default 30)
 * @param saturate — optional saturation boost (default 10)
 */
export function darkenColor(hex: string, amount = 30, saturate = 10): string {
  const [h, s, l] = hexToHSL(hex);
  return hslToHex(h, Math.min(100, s + saturate), Math.max(0, l - amount));
}
