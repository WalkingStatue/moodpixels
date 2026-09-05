import type { EmotionName } from '../components/MoodFace';

type DefaultMood = {
  label: string;
  emotion: EmotionName;
  /**
   * How PLEASANT the feeling is, -2 to +2. Not how energetic — `energetic` and
   * `sleepy` differ in arousal, not in valence, so one is positive and the
   * other neutral.
   *
   * This is what makes "was this month better than last?" answerable at all:
   * moods are otherwise an unordered set. Necessarily a judgement call, and
   * the user can change it per mood in the editor.
   */
  valence: number;
  /**
   * Earlier labels for the same feeling. A default row matching an alias is
   * RENAMED to `label` rather than archived and replaced, so its id — and
   * therefore every day logged against it — survives.
   */
  aliases?: string[];
};

/**
 * The built-in moods: one per MoodFace emotion.
 *
 * Ordered as a rough emotional arc rather than best-to-worst, so the day sheet
 * reads as a list a person can scan instead of a ranking. Colors are never
 * written here — they come from the emotion palette in
 * components/MoodFace/moodColors.ts, so a mood's face and its grid cell can
 * never disagree about what, say, "calm" looks like.
 */
export const DEFAULT_MOODS: DefaultMood[] = [
  { label: 'Normal', emotion: 'normal', valence: 0 },
  { label: 'Happy', emotion: 'happy', valence: 2 },
  { label: 'Excited', emotion: 'excited', aliases: ['Amazing'], valence: 2 },
  { label: 'Changeable', emotion: 'changeable', valence: 0 },
  { label: 'Low Energy', emotion: 'lowEnergy', valence: -1 },
  { label: 'Depressed', emotion: 'depressed', valence: -2 },
  { label: 'Anxious', emotion: 'anxious', aliases: ['Stressed'], valence: -1 },
  { label: 'Grumpy', emotion: 'grumpy', valence: -1 },
  { label: 'Apathetic', emotion: 'apathetic', valence: -1 },
  { label: 'Calm', emotion: 'calm', valence: 1 },
  { label: 'Good', emotion: 'good', valence: 1 },
  { label: 'Energetic', emotion: 'energetic', aliases: ['Productive'], valence: 1 },
  { label: 'Dynamic', emotion: 'dynamic', valence: 1 },
  { label: 'Frisky', emotion: 'frisky', valence: 1 },
  { label: 'Confident', emotion: 'confident', valence: 2 },
  { label: 'Assertive', emotion: 'assertive', valence: 1 },
  { label: 'Flirtatious', emotion: 'flirtatious', valence: 1 },
  { label: 'In Love', emotion: 'inLove', valence: 2 },
  { label: 'Bashful', emotion: 'bashful', valence: 0 },
  { label: 'Sleepy', emotion: 'sleepy', aliases: ['Tired, Lazy', 'Tired'], valence: 0 },
  { label: 'Exhausted', emotion: 'exhausted', aliases: ['Sick'], valence: -1 },
  { label: 'Irritated', emotion: 'irritated', aliases: ['Annoyed'], valence: -1 },
  { label: 'Ashamed', emotion: 'ashamed', valence: -2 },
  { label: 'Feeling Guilty', emotion: 'guilty', valence: -2 },
  { label: 'Lonely', emotion: 'lonely', valence: -2 },
  { label: 'Sad', emotion: 'sad', valence: -2 },
  { label: 'Miserable', emotion: 'miserable', aliases: ['Horrible'], valence: -2 },
];
