import React from 'react';
import { Path, G } from 'react-native-svg';
import type { EyebrowVariant } from '../types';

interface EyebrowsProps {
  variant: EyebrowVariant;
  color: string;
  sw?: number;
}

/**
 * Renders two eyebrows above the eyes in a 100×100 SVG coordinate space.
 * Positioned around y=30, above the eye centres at x=36 / x=64.
 */
export const Eyebrows = React.memo(function Eyebrows({ variant, color, sw = 3 }: EyebrowsProps) {
  const lx = 36;
  const rx = 64;
  const y = 30;

  if (variant === 'none') return null;

  switch (variant) {
    // ── Flat, neutral brows ───────────────────────────────────────────
    case 'normal':
      return (
        <G>
          <Path
            d={`M${lx - 6},${y} L${lx + 6},${y}`}
            stroke={color} strokeWidth={sw} strokeLinecap="round" fill="none"
          />
          <Path
            d={`M${rx - 6},${y} L${rx + 6},${y}`}
            stroke={color} strokeWidth={sw} strokeLinecap="round" fill="none"
          />
        </G>
      );

    // ── Raised (arched upward) ────────────────────────────────────────
    case 'raised':
      return (
        <G>
          <Path
            d={`M${lx - 7},${y + 2} Q${lx},${y - 5} ${lx + 7},${y + 2}`}
            stroke={color} strokeWidth={sw} strokeLinecap="round" fill="none"
          />
          <Path
            d={`M${rx - 7},${y + 2} Q${rx},${y - 5} ${rx + 7},${y + 2}`}
            stroke={color} strokeWidth={sw} strokeLinecap="round" fill="none"
          />
        </G>
      );

    // ── Worried (inner corners tilted up) ─────────────────────────────
    case 'worried':
      return (
        <G>
          <Path
            d={`M${lx - 6},${y - 2} L${lx + 6},${y + 3}`}
            stroke={color} strokeWidth={sw} strokeLinecap="round" fill="none"
          />
          <Path
            d={`M${rx + 6},${y - 2} L${rx - 6},${y + 3}`}
            stroke={color} strokeWidth={sw} strokeLinecap="round" fill="none"
          />
        </G>
      );

    // ── Sad (outer corners drooping) ──────────────────────────────────
    case 'sad':
      return (
        <G>
          <Path
            d={`M${lx - 6},${y - 1} Q${lx},${y - 3} ${lx + 6},${y + 2}`}
            stroke={color} strokeWidth={sw} strokeLinecap="round" fill="none"
          />
          <Path
            d={`M${rx - 6},${y + 2} Q${rx},${y - 3} ${rx + 6},${y - 1}`}
            stroke={color} strokeWidth={sw} strokeLinecap="round" fill="none"
          />
        </G>
      );

    // ── Angry (inner corners angled down sharply) ─────────────────────
    case 'angry':
      return (
        <G>
          <Path
            d={`M${lx - 6},${y + 2} L${lx + 6},${y - 3}`}
            stroke={color} strokeWidth={sw} strokeLinecap="round" fill="none"
          />
          <Path
            d={`M${rx - 6},${y - 3} L${rx + 6},${y + 2}`}
            stroke={color} strokeWidth={sw} strokeLinecap="round" fill="none"
          />
        </G>
      );

    // ── Surprised (high arches) ───────────────────────────────────────
    case 'surprised':
      return (
        <G>
          <Path
            d={`M${lx - 7},${y + 1} Q${lx},${y - 8} ${lx + 7},${y + 1}`}
            stroke={color} strokeWidth={sw} strokeLinecap="round" fill="none"
          />
          <Path
            d={`M${rx - 7},${y + 1} Q${rx},${y - 8} ${rx + 7},${y + 1}`}
            stroke={color} strokeWidth={sw} strokeLinecap="round" fill="none"
          />
        </G>
      );

    // ── Relaxed (gentle downward curves) ──────────────────────────────
    case 'relaxed':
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

    default:
      return null;
  }
});
