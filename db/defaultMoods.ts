import type { EmotionName } from '../components/MoodFace';

type DefaultMood = {
  label: string;
  emotion: EmotionName;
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
  { label: 'Normal', emotion: 'normal' },
  { label: 'Happy', emotion: 'happy' },
  { label: 'Excited', emotion: 'excited', aliases: ['Amazing'] },
  { label: 'Changeable', emotion: 'changeable' },
  { label: 'Low Energy', emotion: 'lowEnergy' },
  { label: 'Depressed', emotion: 'depressed' },
  { label: 'Anxious', emotion: 'anxious', aliases: ['Stressed'] },
  { label: 'Grumpy', emotion: 'grumpy' },
  { label: 'Apathetic', emotion: 'apathetic' },
  { label: 'Calm', emotion: 'calm' },
  { label: 'Good', emotion: 'good' },
  { label: 'Energetic', emotion: 'energetic', aliases: ['Productive'] },
  { label: 'Dynamic', emotion: 'dynamic' },
  { label: 'Frisky', emotion: 'frisky' },
  { label: 'Confident', emotion: 'confident' },
  { label: 'Assertive', emotion: 'assertive' },
  { label: 'Flirtatious', emotion: 'flirtatious' },
  { label: 'In Love', emotion: 'inLove' },
  { label: 'Bashful', emotion: 'bashful' },
  { label: 'Sleepy', emotion: 'sleepy', aliases: ['Tired, Lazy', 'Tired'] },
  { label: 'Exhausted', emotion: 'exhausted', aliases: ['Sick'] },
  { label: 'Irritated', emotion: 'irritated', aliases: ['Annoyed'] },
  { label: 'Ashamed', emotion: 'ashamed' },
  { label: 'Feeling Guilty', emotion: 'guilty' },
  { label: 'Lonely', emotion: 'lonely' },
  { label: 'Sad', emotion: 'sad' },
  { label: 'Miserable', emotion: 'miserable', aliases: ['Horrible'] },
];
