import type { EmotionName, EmotionConfig } from './types';

/**
 * Maps every emotion to a combination of facial parts.
 * To add a new emotion: add it to EmotionName in types.ts, pick parts here,
 * and add a color entry in moodColors.ts.
 */
export const emotionMap: Record<EmotionName, EmotionConfig> = {
  normal: {
    eyes: 'normal',
    eyebrows: 'normal',
    mouth: 'neutral',
  },
  happy: {
    eyes: 'happy',
    eyebrows: 'raised',
    mouth: 'smile',
  },
  excited: {
    eyes: 'star',
    eyebrows: 'raised',
    mouth: 'grin',
  },
  changeable: {
    eyes: 'confused',
    eyebrows: 'worried',
    mouth: 'nervous',
  },
  lowEnergy: {
    eyes: 'dizzy',
    eyebrows: 'sad',
    mouth: 'flat',
    details: ['sweat'],
  },
  depressed: {
    eyes: 'sad',
    eyebrows: 'sad',
    mouth: 'frown',
    details: ['tears'],
  },
  anxious: {
    eyes: 'worried',
    eyebrows: 'worried',
    mouth: 'worried',
    details: ['sweat'],
  },
  grumpy: {
    eyes: 'angry',
    eyebrows: 'angry',
    mouth: 'frown',
  },
  apathetic: {
    eyes: 'closed',
    eyebrows: 'relaxed',
    mouth: 'flat',
  },
  calm: {
    eyes: 'closed',
    eyebrows: 'relaxed',
    mouth: 'smile',
  },
  good: {
    eyes: 'normal',
    eyebrows: 'raised',
    mouth: 'smile',
  },
  energetic: {
    eyes: 'excited',
    eyebrows: 'raised',
    mouth: 'grin',
    details: ['stars'],
  },
  dynamic: {
    eyes: 'excited',
    eyebrows: 'raised',
    mouth: 'openSmile',
  },
  frisky: {
    eyes: 'happy',
    eyebrows: 'raised',
    mouth: 'tongue',
  },
  confident: {
    eyes: 'normal',
    eyebrows: 'normal',
    mouth: 'grin',
  },
  assertive: {
    eyes: 'normal',
    eyebrows: 'angry',
    mouth: 'smile',
  },
  flirtatious: {
    eyes: 'happy',
    eyebrows: 'raised',
    mouth: 'smile',
    details: ['hearts'],
  },
  inLove: {
    eyes: 'happy',
    eyebrows: 'none',
    mouth: 'smile',
    details: ['hearts'],
  },
  bashful: {
    eyes: 'happy',
    eyebrows: 'worried',
    mouth: 'nervous',
    details: ['blush'],
  },
  sleepy: {
    eyes: 'sleepy',
    eyebrows: 'relaxed',
    mouth: 'neutral',
  },
  exhausted: {
    eyes: 'sleepy',
    eyebrows: 'sad',
    mouth: 'frown',
    details: ['sweat'],
  },
  irritated: {
    eyes: 'angry',
    eyebrows: 'angry',
    mouth: 'pout',
  },
  ashamed: {
    eyes: 'sad',
    eyebrows: 'worried',
    mouth: 'frown',
    details: ['blush'],
  },
  guilty: {
    eyes: 'sad',
    eyebrows: 'worried',
    mouth: 'nervous',
    details: ['sweat'],
  },
  lonely: {
    eyes: 'sad',
    eyebrows: 'sad',
    mouth: 'sad',
    details: ['tears'],
  },
  sad: {
    eyes: 'crying',
    eyebrows: 'sad',
    mouth: 'sad',
    details: ['tears'],
  },
  miserable: {
    eyes: 'crying',
    eyebrows: 'sad',
    mouth: 'frown',
    details: ['tears'],
  },
};
