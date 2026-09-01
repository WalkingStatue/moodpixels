import React from 'react';
import { Circle, Path, G } from 'react-native-svg';
import type { DetailVariant } from '../types';

interface DetailsProps {
  variants: DetailVariant[];
  color: string;
}

/**
 * Optional overlay details (blush, tears, etc.) in a 100×100 SVG space.
 * Multiple detail types can stack (e.g. blush + tears).
 */
export const Details = React.memo(function Details({ variants, color }: DetailsProps) {
  return (
    <G>
      {variants.map((v) => {
        switch (v) {
          // ── Rosy cheeks ───────────────────────────────────────────────
          case 'blush':
            return (
              <G key="blush">
                <Circle cx={25} cy={54} r={6} fill={color} opacity={0.2} />
                <Circle cx={75} cy={54} r={6} fill={color} opacity={0.2} />
              </G>
            );

          // ── Tear drops ────────────────────────────────────────────────
          case 'tears':
            return (
              <G key="tears">
                <Path
                  d="M34,52 Q32,58 34,62"
                  stroke={color} strokeWidth={2} strokeLinecap="round" fill="none" opacity={0.45}
                />
                <Path
                  d="M66,52 Q68,58 66,62"
                  stroke={color} strokeWidth={2} strokeLinecap="round" fill="none" opacity={0.45}
                />
              </G>
            );

          // ── Sweat drop ────────────────────────────────────────────────
          case 'sweat':
            return (
              <G key="sweat">
                <Path
                  d="M76,30 Q79,36 76,40"
                  stroke={color} strokeWidth={2.5} strokeLinecap="round" fill="none" opacity={0.4}
                />
                <Circle cx={76} cy={41} r={2} fill={color} opacity={0.35} />
              </G>
            );

          // ── Small stars / sparkles ────────────────────────────────────
          case 'stars': {
            const star = (sx: number, sy: number, size: number) => {
              const a = size;
              return `M${sx},${sy - a} L${sx + a * 0.3},${sy - a * 0.3} L${sx + a},${sy} L${sx + a * 0.3},${sy + a * 0.3} L${sx},${sy + a} L${sx - a * 0.3},${sy + a * 0.3} L${sx - a},${sy} L${sx - a * 0.3},${sy - a * 0.3} Z`;
            };
            return (
              <G key="stars">
                <Path d={star(80, 24, 4)} fill={color} opacity={0.5} />
                <Path d={star(22, 26, 3)} fill={color} opacity={0.35} />
              </G>
            );
          }

          // ── Small hearts ──────────────────────────────────────────────
          case 'hearts':
            return (
              <G key="hearts">
                <Path
                  d="M78,22 C76,18 71,18 71,22 C71,26 78,30 78,30 C78,30 85,26 85,22 C85,18 80,18 78,22 Z"
                  fill={color} opacity={0.5}
                />
                <Path
                  d="M20,28 C19,25.5 16,25.5 16,28 C16,30.5 20,33 20,33 C20,33 24,30.5 24,28 C24,25.5 21,25.5 20,28 Z"
                  fill={color} opacity={0.35}
                />
              </G>
            );

          // ── Small cheek lines / marks ──────────────────────────────────
          case 'cheekMarks':
            return (
              <G key="cheekMarks">
                <Path
                  d="M22,52 L18,55" stroke={color} strokeWidth={2} strokeLinecap="round" opacity={0.3}
                />
                <Path
                  d="M22,56 L18,59" stroke={color} strokeWidth={2} strokeLinecap="round" opacity={0.3}
                />
                <Path
                  d="M78,52 L82,55" stroke={color} strokeWidth={2} strokeLinecap="round" opacity={0.3}
                />
                <Path
                  d="M78,56 L82,59" stroke={color} strokeWidth={2} strokeLinecap="round" opacity={0.3}
                />
              </G>
            );

          default:
            return null;
        }
      })}
    </G>
  );
});
