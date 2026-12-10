import { useMemo } from 'react';
import { Pressable, type PressableProps, type ViewStyle } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';
import { PressableScale } from './PressableScale';
import { diagonalBands, toSvgPoints } from '../lib/diagonal';

export type DayMood = { colorHex: string; loggedOrder: number };

/**
 * Comfortable minimum touch target. The year grid's cells are about 10px wide
 * on a phone (12 months x 31 rows inside the screen padding), so most of a tap
 * has to be caught by hitSlop rather than the cell itself.
 */
const MIN_TOUCH_TARGET = 44;

/**
 * Cap on how many moods a single cell splits into. Past this the slices are
 * thinner than a pixel at grid scale and read as noise.
 */
const MAX_SLICES = 4;

type Props = {
  size: number;
  moods: DayMood[];
  isFuture: boolean;
  isToday: boolean;
  emptyColor: string;
  todayColor: string;
  borderColor: string;
  /** Corner radius; defaults to a proportion of `size`. */
  radius?: number;
  /** Dense grids skip setting up a spring for every date. */
  animatePress?: boolean;
  /**
   * Spoken description of the day, e.g. "3 November: Happy, Calm". Without it a
   * screen reader announces nothing at all for a cell — the colour IS the
   * content, and colour is exactly what a screen reader cannot convey.
   */
  accessibilityLabel?: string;
  onPress: () => void;
};

/**
 * One day in a mood grid.
 *
 * A day with several moods is split into 45° bands — one per mood, in the order
 * the user picked them — so two moods read as a clean diagonal half-and-half.
 * Single-mood and empty days stay plain Views: the SVG only mounts where a
 * split is actually needed, which matters on the year grid's ~370 cells.
 *
 * A FUTURE day is inert. The rule lives here rather than at each call site
 * because the week, month and year grids all render cells past today, and every
 * one of them used to hand the sheet a date that cannot have happened yet.
 */
export function GridCell({
  size,
  moods,
  isFuture,
  isToday,
  emptyColor,
  todayColor,
  borderColor,
  radius,
  animatePress = true,
  accessibilityLabel,
  onPress,
}: Props) {
  const slices = moods.slice(0, MAX_SLICES);
  const bands = useMemo(
    () => (slices.length > 1 ? diagonalBands(size, slices.length) : null),
    [size, slices.length],
  );

  const single = slices.length === 1 ? slices[0].colorHex : null;
  const background = single ?? (slices.length > 1 ? 'transparent' : isFuture ? 'transparent' : emptyColor);

  /*
   * Extend the touch area symmetrically to MIN_TOUCH_TARGET. Neighbouring
   * cells' slop overlaps, and the responder system awards the touch to the
   * closest — which beats the previous behaviour, where a small miss hit
   * nothing at all.
   */
  const slop = Math.max(0, Math.round((MIN_TOUCH_TARGET - size) / 2));

  const pressProps = {
    onPress,
    disabled: isFuture,
    hitSlop: slop,
    accessibilityRole: 'button',
    accessibilityLabel,
    accessibilityState: { disabled: isFuture },
  } satisfies PressableProps;

  const style: ViewStyle = {
    width: size,
    height: size,
    marginHorizontal: 1,
    backgroundColor: background,
    borderRadius: radius ?? Math.max(3, Math.round(size * 0.26)),
    borderWidth: isToday ? 2 : isFuture ? 1 : 0,
    borderColor: isToday ? todayColor : borderColor,
    overflow: 'hidden',
  };

  const fill = bands ? (
    <Svg width={size} height={size}>
      {bands.map((band, i) => (
        <Polygon key={slices[i].colorHex + i} points={toSvgPoints(band)} fill={slices[i].colorHex} />
      ))}
    </Svg>
  ) : null;

  if (!animatePress) {
    return <Pressable {...pressProps} style={style}>{fill}</Pressable>;
  }

  return (
    <PressableScale {...pressProps} activeScale={0.82} style={style}>
      {fill}
    </PressableScale>
  );
}
