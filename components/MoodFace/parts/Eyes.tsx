import React from 'react';
import { Circle, Path, Line, G } from 'react-native-svg';
import type { EyeVariant } from '../types';

interface EyesProps {
  variant: EyeVariant;
  color: string;
  /** Stroke width relative to 100×100 viewBox. */
  sw?: number;
}

/**
 * Renders two eyes inside a 100×100 SVG coordinate space.
 * Eyes are centred at x=35 (left) and x=65 (right), around y=42.
 */
export const Eyes = React.memo(function Eyes({ variant, color, sw = 3.5 }: EyesProps) {
  const lx = 36; // left eye centre
  const rx = 64; // right eye centre
  const y = 42;

  switch (variant) {
    // ── Simple dot eyes ───────────────────────────────────────────────
    case 'normal':
      return (
        <G>
          <Circle cx={lx} cy={y} r={4} fill={color} />
          <Circle cx={rx} cy={y} r={4} fill={color} />
        </G>
      );

    // ── Happy arcs (upside-down U) ────────────────────────────────────
    case 'happy':
      return (
        <G>
          <Path
            d={`M${lx - 5},${y + 1} Q${lx},${y - 7} ${lx + 5},${y + 1}`}
            stroke={color} strokeWidth={sw} strokeLinecap="round" fill="none"
          />
          <Path
            d={`M${rx - 5},${y + 1} Q${rx},${y - 7} ${rx + 5},${y + 1}`}
            stroke={color} strokeWidth={sw} strokeLinecap="round" fill="none"
          />
        </G>
      );

    // ── Sad (downturned arcs) ─────────────────────────────────────────
    case 'sad':
      return (
        <G>
          <Path
            d={`M${lx - 5},${y - 2} Q${lx},${y + 5} ${lx + 5},${y - 2}`}
            stroke={color} strokeWidth={sw} strokeLinecap="round" fill="none"
          />
          <Path
            d={`M${rx - 5},${y - 2} Q${rx},${y + 5} ${rx + 5},${y - 2}`}
            stroke={color} strokeWidth={sw} strokeLinecap="round" fill="none"
          />
        </G>
      );

    // ── Worried (small dots, shifted up slightly) ─────────────────────
    case 'worried':
      return (
        <G>
          <Circle cx={lx} cy={y - 1} r={3.5} fill={color} />
          <Circle cx={rx} cy={y - 1} r={3.5} fill={color} />
        </G>
      );

    // ── Closed (horizontal lines) ─────────────────────────────────────
    case 'closed':
      return (
        <G>
          <Line x1={lx - 5} y1={y} x2={lx + 5} y2={y}
            stroke={color} strokeWidth={sw} strokeLinecap="round" />
          <Line x1={rx - 5} y1={y} x2={rx + 5} y2={y}
            stroke={color} strokeWidth={sw} strokeLinecap="round" />
        </G>
      );

    // ── Sleepy (droopy half-closed) ───────────────────────────────────
    case 'sleepy':
      return (
        <G>
          <Path
            d={`M${lx - 5},${y} Q${lx},${y + 3} ${lx + 5},${y}`}
            stroke={color} strokeWidth={sw} strokeLinecap="round" fill="none"
          />
          <Path
            d={`M${rx - 5},${y} Q${rx},${y + 3} ${rx + 5},${y}`}
            stroke={color} strokeWidth={sw} strokeLinecap="round" fill="none"
          />
        </G>
      );

    // ── Excited (wide open circles) ───────────────────────────────────
    case 'excited':
      return (
        <G>
          <Circle cx={lx} cy={y} r={5} fill={color} />
          <Circle cx={rx} cy={y} r={5} fill={color} />
        </G>
      );

    // ── Star eyes ─────────────────────────────────────────────────────
    case 'star': {
      const starPath = (cx: number, cy: number) => {
        const r = 6;
        const ri = 2.5;
        const pts = 5;
        let d = '';
        for (let i = 0; i < pts * 2; i++) {
          const rad = i % 2 === 0 ? r : ri;
          const angle = (Math.PI / pts) * i - Math.PI / 2;
          const px = cx + rad * Math.cos(angle);
          const py = cy + rad * Math.sin(angle);
          d += i === 0 ? `M${px},${py}` : `L${px},${py}`;
        }
        return d + 'Z';
      };
      return (
        <G>
          <Path d={starPath(lx, y)} fill={color} />
          <Path d={starPath(rx, y)} fill={color} />
        </G>
      );
    }

    // ── Dizzy (X eyes) ────────────────────────────────────────────────
    case 'dizzy':
      return (
        <G>
          <Line x1={lx - 4} y1={y - 4} x2={lx + 4} y2={y + 4}
            stroke={color} strokeWidth={sw} strokeLinecap="round" />
          <Line x1={lx + 4} y1={y - 4} x2={lx - 4} y2={y + 4}
            stroke={color} strokeWidth={sw} strokeLinecap="round" />
          <Line x1={rx - 4} y1={y - 4} x2={rx + 4} y2={y + 4}
            stroke={color} strokeWidth={sw} strokeLinecap="round" />
          <Line x1={rx + 4} y1={y - 4} x2={rx - 4} y2={y + 4}
            stroke={color} strokeWidth={sw} strokeLinecap="round" />
        </G>
      );

    // ── Crying (dots with tear tracks below) ──────────────────────────
    case 'crying':
      return (
        <G>
          <Circle cx={lx} cy={y} r={3.5} fill={color} />
          <Circle cx={rx} cy={y} r={3.5} fill={color} />
          {/* Tear drops */}
          <Path
            d={`M${lx},${y + 6} Q${lx - 2},${y + 12} ${lx},${y + 15}`}
            stroke={color} strokeWidth={2} strokeLinecap="round" fill="none" opacity={0.6}
          />
          <Path
            d={`M${rx},${y + 6} Q${rx + 2},${y + 12} ${rx},${y + 15}`}
            stroke={color} strokeWidth={2} strokeLinecap="round" fill="none" opacity={0.6}
          />
        </G>
      );

    // ── Angry (sharp V-shaped) ────────────────────────────────────────
    case 'angry':
      return (
        <G>
          <Circle cx={lx} cy={y + 1} r={4} fill={color} />
          <Circle cx={rx} cy={y + 1} r={4} fill={color} />
        </G>
      );

    // ── Confused (one dot, one raised) ────────────────────────────────
    case 'confused':
      return (
        <G>
          <Circle cx={lx} cy={y + 1} r={3.5} fill={color} />
          <Circle cx={rx} cy={y - 2} r={3.5} fill={color} />
        </G>
      );

    // ── Surprised (wide open ovals) ───────────────────────────────────
    case 'surprised':
      return (
        <G>
          <Circle cx={lx} cy={y} r={5.5} fill="none" stroke={color} strokeWidth={sw} />
          <Circle cx={lx} cy={y} r={2} fill={color} />
          <Circle cx={rx} cy={y} r={5.5} fill="none" stroke={color} strokeWidth={sw} />
          <Circle cx={rx} cy={y} r={2} fill={color} />
        </G>
      );

    default:
      return null;
  }
});
