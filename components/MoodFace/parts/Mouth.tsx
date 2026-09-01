import React from 'react';
import { Path, Circle, G } from 'react-native-svg';
import type { MouthVariant } from '../types';

interface MouthProps {
  variant: MouthVariant;
  color: string;
  sw?: number;
}

/**
 * Renders a mouth centred at x=50, around y=62 in a 100×100 SVG space.
 */
export const Mouth = React.memo(function Mouth({ variant, color, sw = 3.5 }: MouthProps) {
  const cx = 50;
  const y = 62;

  switch (variant) {
    // ── Gentle upward curve ───────────────────────────────────────────
    case 'smile':
      return (
        <Path
          d={`M${cx - 10},${y} Q${cx},${y + 10} ${cx + 10},${y}`}
          stroke={color} strokeWidth={sw} strokeLinecap="round" fill="none"
        />
      );

    // ── Wide smile with teeth hint ────────────────────────────────────
    case 'grin':
      return (
        <Path
          d={`M${cx - 13},${y - 1} Q${cx},${y + 14} ${cx + 13},${y - 1}`}
          stroke={color} strokeWidth={sw} strokeLinecap="round" fill="none"
        />
      );

    // ── Open mouth smile (filled arc) ─────────────────────────────────
    case 'openSmile':
      return (
        <G>
          <Path
            d={`M${cx - 11},${y} Q${cx},${y + 16} ${cx + 11},${y} Z`}
            fill={color} opacity={0.25}
          />
          <Path
            d={`M${cx - 11},${y} Q${cx},${y + 16} ${cx + 11},${y}`}
            stroke={color} strokeWidth={sw} strokeLinecap="round" fill="none"
          />
        </G>
      );

    // ── Small horizontal dash ─────────────────────────────────────────
    case 'neutral':
      return (
        <Path
          d={`M${cx - 6},${y + 2} L${cx + 6},${y + 2}`}
          stroke={color} strokeWidth={sw} strokeLinecap="round" fill="none"
        />
      );

    // ── Perfectly flat wider line ─────────────────────────────────────
    case 'flat':
      return (
        <Path
          d={`M${cx - 10},${y + 2} L${cx + 10},${y + 2}`}
          stroke={color} strokeWidth={sw} strokeLinecap="round" fill="none"
        />
      );

    // ── Downward curve ────────────────────────────────────────────────
    case 'sad':
      return (
        <Path
          d={`M${cx - 9},${y + 3} Q${cx},${y - 6} ${cx + 9},${y + 3}`}
          stroke={color} strokeWidth={sw} strokeLinecap="round" fill="none"
        />
      );

    // ── Deeper frown ──────────────────────────────────────────────────
    case 'frown':
      return (
        <Path
          d={`M${cx - 11},${y + 5} Q${cx},${y - 8} ${cx + 11},${y + 5}`}
          stroke={color} strokeWidth={sw} strokeLinecap="round" fill="none"
        />
      );

    // ── Wobbly/wavy line ──────────────────────────────────────────────
    case 'worried':
      return (
        <Path
          d={`M${cx - 10},${y + 2} Q${cx - 5},${y - 3} ${cx},${y + 2} Q${cx + 5},${y + 7} ${cx + 10},${y + 2}`}
          stroke={color} strokeWidth={sw} strokeLinecap="round" fill="none"
        />
      );

    // ── Tight zigzag ──────────────────────────────────────────────────
    case 'nervous':
      return (
        <Path
          d={`M${cx - 9},${y + 2} L${cx - 4},${y - 1} L${cx + 1},${y + 4} L${cx + 5},${y} L${cx + 9},${y + 3}`}
          stroke={color} strokeWidth={sw - 0.5} strokeLinecap="round" strokeLinejoin="round" fill="none"
        />
      );

    // ── Small circle pout ─────────────────────────────────────────────
    case 'pout':
      return (
        <Circle cx={cx} cy={y + 2} r={4} fill={color} opacity={0.35} stroke={color} strokeWidth={sw - 1} />
      );

    // ── Open O shape ──────────────────────────────────────────────────
    case 'surprised':
      return (
        <Circle cx={cx} cy={y + 2} r={6} fill={color} opacity={0.2} stroke={color} strokeWidth={sw} />
      );

    // ── Tongue sticking out ───────────────────────────────────────────
    case 'tongue':
      return (
        <G>
          <Path
            d={`M${cx - 10},${y} Q${cx},${y + 10} ${cx + 10},${y}`}
            stroke={color} strokeWidth={sw} strokeLinecap="round" fill="none"
          />
          <Path
            d={`M${cx - 3},${y + 6} Q${cx},${y + 14} ${cx + 3},${y + 6}`}
            fill={color} opacity={0.4}
          />
        </G>
      );

    default:
      return null;
  }
});
