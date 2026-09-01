/**
 * Diagonal slicing for multi-mood day cells.
 *
 * A day can hold several moods. Rather than painting the cell with the first
 * mood and demoting the rest to corner dots, the square is cut by parallel
 * lines running at 45° (`x + y = c`) and each mood paints one band — two moods
 * give the classic half-and-half triangle split.
 *
 * Bands are produced by clipping the square against two half-planes
 * (Sutherland–Hodgman), which keeps the geometry correct for any number of
 * moods instead of hard-coding a case per count.
 */

export type Point = { x: number; y: number };

/** Signed distance-ish value used for the 45° cut: constant along each band edge. */
const key = (p: Point) => p.x + p.y;

/** Clip `poly` to the half-plane `x + y >= c` (or `<= c` when `keepBelow`). */
function clipHalfPlane(poly: Point[], c: number, keepBelow: boolean): Point[] {
  if (poly.length === 0) return poly;

  const inside = (p: Point) => (keepBelow ? key(p) <= c : key(p) >= c);
  const out: Point[] = [];

  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const aIn = inside(a);
    const bIn = inside(b);

    if (aIn) out.push(a);

    if (aIn !== bIn) {
      const ka = key(a);
      const kb = key(b);
      // ka !== kb whenever the edge crosses the cut, so this is safe.
      const t = (c - ka) / (kb - ka);
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }

  return dedupe(out);
}

const EPSILON = 1e-9;

/**
 * Drop consecutive duplicate vertices.
 *
 * A square corner sitting exactly ON a cut is both "inside" and an
 * intersection point, so the clip above emits it twice. The extra vertices are
 * harmless to render but make the polygons degenerate and hard to reason about.
 */
function dedupe(poly: Point[]): Point[] {
  const out: Point[] = [];
  for (const p of poly) {
    const last = out[out.length - 1];
    if (last && Math.abs(last.x - p.x) < EPSILON && Math.abs(last.y - p.y) < EPSILON) continue;
    out.push(p);
  }
  // The first and last vertex can also coincide once the ring is closed.
  const first = out[0];
  const last = out[out.length - 1];
  if (out.length > 1 && Math.abs(first.x - last.x) < EPSILON && Math.abs(first.y - last.y) < EPSILON) {
    out.pop();
  }
  return out;
}

/**
 * Split a `size`×`size` square into `count` diagonal bands.
 *
 * Returns one polygon per band, ordered from the top-left corner to the
 * bottom-right one. `count <= 1` returns the whole square.
 */
export function diagonalBands(size: number, count: number): Point[][] {
  const square: Point[] = [
    { x: 0, y: 0 },
    { x: size, y: 0 },
    { x: size, y: size },
    { x: 0, y: size },
  ];

  if (count <= 1) return [square];

  // `x + y` runs from 0 (top-left corner) to 2 * size (bottom-right corner).
  const span = 2 * size;
  const bands: Point[][] = [];

  for (let i = 0; i < count; i++) {
    let poly = square;
    if (i > 0) poly = clipHalfPlane(poly, (span * i) / count, false);
    if (i < count - 1) poly = clipHalfPlane(poly, (span * (i + 1)) / count, true);
    bands.push(poly);
  }

  return bands;
}

/** Format a polygon for an SVG `points` attribute. */
export function toSvgPoints(poly: Point[]): string {
  return poly.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ');
}
