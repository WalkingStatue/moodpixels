import { Platform, Text, TextProps, TextStyle } from 'react-native';

/**
 * The single typography primitive.
 *
 * Weight is applied as an explicit Inter `fontFamily` in `style` — never via a
 * Tailwind `font-bold`/`font-semibold` class. Those class names are ambiguous
 * here: Tailwind's core plugin maps them to `fontWeight`, while this project's
 * `fontFamily` extension registers the Inter faces under the SAME names, so
 * which rule wins is a CSS-order accident. Inter is loaded as one file per
 * weight (@expo-google-fonts/inter in app/_layout.tsx), so a wrong resolution
 * renders Regular where Bold was intended.
 *
 * Size + leading still come from the `fontSize` tokens in tailwind.config.js.
 */
export type TextVariant =
  | 'display'   // 40 — hero numbers
  | 'title1'    // 30 — tab-root screen titles
  | 'title2'    // 24 — sub-screen titles
  | 'title3'    // 20 — card titles
  | 'callout'   // 17 — buttons, list-row labels
  | 'body'      // 15 — running text, inputs
  | 'footnote'  // 13 — sublabels
  | 'caption'   // 12 — meta, counters
  | 'label';    // 12 uppercase tracked — section headers

const REGULAR = 'Inter_400Regular';
const MEDIUM = 'Inter_500Medium';
const SEMIBOLD = 'Inter_600SemiBold';
const BOLD = 'Inter_700Bold';

const SIZE_CLASS: Record<TextVariant, string> = {
  display: 'text-display',
  title1: 'text-title1',
  title2: 'text-title2',
  title3: 'text-title3',
  callout: 'text-callout',
  body: 'text-body',
  footnote: 'text-footnote',
  caption: 'text-caption',
  label: 'text-caption uppercase',
};

const TITLE_FACE = Platform.OS === 'ios' ? 'Georgia' : 'serif';

const FONT: Record<TextVariant, string> = {
  display: TITLE_FACE,
  title1: TITLE_FACE,
  title2: TITLE_FACE,
  title3: TITLE_FACE,
  callout: SEMIBOLD,
  body: REGULAR,
  footnote: REGULAR,
  caption: MEDIUM,
  label: BOLD,
};

type Weight = 'regular' | 'medium' | 'semibold' | 'bold';

const WEIGHT_FONT: Record<Weight, string> = {
  regular: REGULAR,
  medium: MEDIUM,
  semibold: SEMIBOLD,
  bold: BOLD,
};

type Props = TextProps & {
  variant?: TextVariant;
  /** Override the variant's default Inter face. */
  weight?: Weight;
  /** Semantic color class, e.g. `text-textMuted`. Defaults to `text-text`. */
  color?: string;
  className?: string;
  children?: React.ReactNode;
};

export function AppText({
  variant = 'body',
  weight,
  color = 'text-text',
  className = '',
  style,
  children,
  ...rest
}: Props) {
  const fontStyle: TextStyle = {
    fontFamily: weight ? WEIGHT_FONT[weight] : FONT[variant],
    ...(variant === 'label' ? { letterSpacing: 1.2 } : null),
  };

  return (
    <Text className={`${SIZE_CLASS[variant]} ${color} ${className}`} style={[fontStyle, style]} {...rest}>
      {children}
    </Text>
  );
}
