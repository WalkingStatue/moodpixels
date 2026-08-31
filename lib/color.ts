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
