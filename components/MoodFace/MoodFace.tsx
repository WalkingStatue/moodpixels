import React, { useMemo } from 'react';
import Svg, { Circle } from 'react-native-svg';
import { Eyes } from './parts/Eyes';
import { Eyebrows } from './parts/Eyebrows';
import { Mouth } from './parts/Mouth';
import { Details } from './parts/Details';
import { emotionMap } from './emotionMap';
import { moodColors } from './moodColors';
import { darkenColor } from '../../lib/color';
import type { MoodFaceProps } from './types';

/**
 * Composable mood face component.
 *
 * Renders a soft, pastel emotion face using reusable SVG facial parts.
 * All coordinates use a 100×100 viewBox so the component scales cleanly
 * to any `size`.
 *
 * @example
 * <MoodFace emotion="happy" size={40} />
 * <MoodFace emotion="sad" color="#7BA7CC" size={24} />
 */
export const MoodFace = React.memo(function MoodFace({
  emotion,
  color,
  size = 32,
  style,
}: MoodFaceProps) {
  const config = emotionMap[emotion];
  const faceColor = color ?? moodColors[emotion];

  // Derive feature color: darken the face fill so features contrast
  // without using black outlines.
  const featureColor = useMemo(() => darkenColor(faceColor, 32, 12), [faceColor]);

  if (!config) return null;

  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      style={style}
    >
      {/* Face background — soft circle */}
      <Circle cx={50} cy={50} r={46} fill={faceColor} />

      {/* Facial features */}
      <Eyebrows variant={config.eyebrows} color={featureColor} />
      <Eyes variant={config.eyes} color={featureColor} />
      <Mouth variant={config.mouth} color={featureColor} />

      {/* Optional details */}
      {config.details && config.details.length > 0 && (
        <Details variants={config.details} color={featureColor} />
      )}
    </Svg>
  );
});
