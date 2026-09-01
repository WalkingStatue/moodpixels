import { diagonalBands, toSvgPoints } from '../lib/diagonal';

/** Shoelace area of a polygon. */
function area(points: { x: number; y: number }[]): number {
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) / 2;
}

const SIZE = 20;

describe('diagonalBands', () => {
  it('returns the whole square for a single mood', () => {
    const bands = diagonalBands(SIZE, 1);
    expect(bands).toHaveLength(1);
    expect(area(bands[0])).toBeCloseTo(SIZE * SIZE, 5);
  });

  it('splits two moods into equal diagonal halves', () => {
    const [first, second] = diagonalBands(SIZE, 2);
    expect(area(first)).toBeCloseTo((SIZE * SIZE) / 2, 5);
    expect(area(second)).toBeCloseTo((SIZE * SIZE) / 2, 5);
    // Two triangles, so three corners each.
    expect(first).toHaveLength(3);
    expect(second).toHaveLength(3);
  });

  it('tiles the square exactly, for any mood count', () => {
    for (const count of [1, 2, 3, 4, 5]) {
      const bands = diagonalBands(SIZE, count);
      expect(bands).toHaveLength(count);
      const total = bands.reduce((sum, band) => sum + area(band), 0);
      expect(total).toBeCloseTo(SIZE * SIZE, 5);
      for (const band of bands) expect(band.length).toBeGreaterThanOrEqual(3);
    }
  });

  it('orders bands from the top-left corner to the bottom-right one', () => {
    const bands = diagonalBands(SIZE, 3);
    const centroidKey = (band: { x: number; y: number }[]) =>
      band.reduce((sum, p) => sum + p.x + p.y, 0) / band.length;
    expect(centroidKey(bands[0])).toBeLessThan(centroidKey(bands[1]));
    expect(centroidKey(bands[1])).toBeLessThan(centroidKey(bands[2]));
  });

  it('stays inside the square', () => {
    for (const band of diagonalBands(SIZE, 4)) {
      for (const p of band) {
        expect(p.x).toBeGreaterThanOrEqual(-1e-9);
        expect(p.y).toBeGreaterThanOrEqual(-1e-9);
        expect(p.x).toBeLessThanOrEqual(SIZE + 1e-9);
        expect(p.y).toBeLessThanOrEqual(SIZE + 1e-9);
      }
    }
  });
});

describe('toSvgPoints', () => {
  it('formats as space-separated x,y pairs', () => {
    expect(toSvgPoints([{ x: 0, y: 0 }, { x: 1.5, y: 2 }])).toBe('0.00,0.00 1.50,2.00');
  });
});
