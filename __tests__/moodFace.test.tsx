import React from 'react';
import TestRenderer from 'react-test-renderer';
import { MoodFace } from '../components/MoodFace/MoodFace';
import { emotionMap } from '../components/MoodFace/emotionMap';
import { moodColors } from '../components/MoodFace/moodColors';
import { shellPalette } from '../components/MoodFace/FaceShell';
import { contrastRatio } from '../lib/color';
import type { EmotionName } from '../components/MoodFace/types';

/*
 * Rendered with react-test-renderer directly rather than
 * @testing-library/react-native: RTL 14 requires a `createRoot` test renderer
 * that does not exist for this React/RN pair. `react-native-svg` is stubbed by
 * __mocks__/react-native-svg.js, so this asserts our geometry and color logic
 * mounts cleanly — pixel checks happen on device via the /day/showcase route.
 */

const emotions = Object.keys(emotionMap) as EmotionName[];
const SIZES = [24, 32, 40, 48, 64];

function renderFace(el: React.ReactElement) {
  let tree: TestRenderer.ReactTestRenderer | undefined;
  TestRenderer.act(() => {
    tree = TestRenderer.create(el);
  });
  const json = tree?.toJSON();
  TestRenderer.act(() => tree?.unmount());
  return json;
}

describe('MoodFace', () => {
  it('renders every emotion at every size the app uses', () => {
    for (const emotion of emotions) {
      for (const size of SIZES) {
        expect(renderFace(<MoodFace emotion={emotion} size={size} />)).toBeTruthy();
      }
    }
  });

  it.each(['origami', 'bot', 'bloom'] as const)('renders every emotion in the %s style', (faceStyle) => {
    for (const emotion of emotions) {
      expect(renderFace(<MoodFace emotion={emotion} faceStyle={faceStyle} size={40} />)).toBeTruthy();
    }
  });

  it.each(['origami', 'bot', 'bloom'] as const)('keeps %s features visible over the face and eyes', (style) => {
    for (const color of [...Object.values(moodColors), '#000000', '#FFFFFF']) {
      const palette = shellPalette(color, style);
      expect(contrastRatio(palette.stroke, palette.face)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(palette.pupil, palette.sclera)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('renders any mood color, however light or dark', () => {
    for (const color of ['#FFFF00', '#00FFFF', '#36454F', '#FFFFFF', '#000000']) {
      expect(renderFace(<MoodFace emotion="happy" color={color} size={48} />)).toBeTruthy();
    }
  });

  it('has a generated color for every emotion', () => {
    for (const emotion of emotions) {
      expect(moodColors[emotion]).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });
});

describe('emotionMap', () => {
  it('gives every emotion a unique (eyes, eyebrows, mouth) triple', () => {
    const seen = new Map<string, EmotionName>();
    const collisions: string[] = [];
    for (const emotion of emotions) {
      const { eyes, eyebrows, mouth } = emotionMap[emotion];
      const key = [eyes, eyebrows, mouth].join('|');
      const clash = seen.get(key);
      if (clash) collisions.push(`${clash} vs ${emotion} (${key})`);
      seen.set(key, emotion);
    }
    expect(collisions).toEqual([]);
  });

  it('covers every emotion in the color palette', () => {
    expect(Object.keys(moodColors).sort()).toEqual([...emotions].sort());
  });
});
