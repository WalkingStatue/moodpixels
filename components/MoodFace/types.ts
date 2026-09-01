// ─── Facial-part variant unions ──────────────────────────────────────────────

export type EyeVariant =
  | 'normal'
  | 'happy'
  | 'sad'
  | 'worried'
  | 'closed'
  | 'sleepy'
  | 'excited'
  | 'star'
  | 'dizzy'
  | 'crying'
  | 'angry'
  | 'confused'
  | 'surprised';

export type EyebrowVariant =
  | 'none'
  | 'normal'
  | 'raised'
  | 'worried'
  | 'sad'
  | 'angry'
  | 'surprised'
  | 'relaxed';

export type MouthVariant =
  | 'smile'
  | 'grin'
  | 'openSmile'
  | 'neutral'
  | 'flat'
  | 'sad'
  | 'frown'
  | 'worried'
  | 'nervous'
  | 'pout'
  | 'surprised'
  | 'tongue';

export type DetailVariant =
  | 'blush'
  | 'tears'
  | 'sweat'
  | 'stars'
  | 'hearts'
  | 'cheekMarks';

// ─── Emotion names ──────────────────────────────────────────────────────────

export type EmotionName =
  | 'normal'
  | 'happy'
  | 'excited'
  | 'changeable'
  | 'lowEnergy'
  | 'depressed'
  | 'anxious'
  | 'grumpy'
  | 'apathetic'
  | 'calm'
  | 'good'
  | 'energetic'
  | 'dynamic'
  | 'frisky'
  | 'confident'
  | 'assertive'
  | 'flirtatious'
  | 'inLove'
  | 'bashful'
  | 'sleepy'
  | 'exhausted'
  | 'irritated'
  | 'ashamed'
  | 'guilty'
  | 'lonely'
  | 'sad'
  | 'miserable';

// ─── Emotion configuration ──────────────────────────────────────────────────

export interface EmotionConfig {
  eyes: EyeVariant;
  eyebrows: EyebrowVariant;
  mouth: MouthVariant;
  details?: DetailVariant[];
}

// ─── Component props ────────────────────────────────────────────────────────

export interface MoodFaceProps {
  /** The emotion to render. */
  emotion: EmotionName;
  /** Override the default face background color. */
  color?: string;
  /** Width & height in dp (default 32). */
  size?: number;
  /** Optional style forwarded to the outer Svg element. */
  style?: object;
}
