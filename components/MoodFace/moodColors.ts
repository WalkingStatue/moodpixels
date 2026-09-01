import type { EmotionName } from './types';

/**
 * Default pastel color for every built-in emotion.
 * These are soft, desaturated tones that look at home on both light and dark
 * backgrounds.  When the user customises a mood in the DB, their stored hex
 * will override these.
 */
export const moodColors: Record<EmotionName, string> = {
  normal:      '#A8C8E8', // soft sky blue
  happy:       '#F5C842', // warm golden
  excited:     '#F5C842', // golden/amber
  changeable:  '#F2A0C0', // pastel pink
  lowEnergy:   '#D4A0E0', // soft lavender
  depressed:   '#B0A0C8', // muted purple
  anxious:     '#C0A8E8', // light purple
  grumpy:      '#F2A0A0', // pastel red/coral
  apathetic:   '#C8C8D0', // neutral grey
  calm:        '#A0D8D0', // mint/teal
  good:        '#B8D888', // soft green
  energetic:   '#78D060', // vivid green
  dynamic:     '#68D098', // spring green
  frisky:      '#F0B868', // peach/orange
  confident:   '#A0A8B8', // cool grey
  assertive:   '#F09858', // warm orange
  flirtatious: '#F0A0C0', // blush pink
  inLove:      '#F08898', // rose
  bashful:     '#F0B8C8', // light pink
  sleepy:      '#78C8B8', // seafoam
  exhausted:   '#80C890', // faded green
  irritated:   '#E87878', // soft red
  ashamed:     '#C8B8D0', // dusty lilac
  guilty:      '#C8A8C0', // mauve
  lonely:      '#98B8D0', // steel blue
  sad:         '#7BA7CC', // dusty blue
  miserable:   '#C898A8', // dusty rose
};
