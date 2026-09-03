import { View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { AppText } from './AppText';
import { useThemeColors } from '../lib/theme';
import { VALENCE_MAX, VALENCE_MIN, valenceLabel } from '../lib/valence';
import type { DayValence } from '../lib/valence';
import { parseDate, MONTH_NAMES } from '../lib/grid';

type Props = {
  /** Day scores, ascending by date. Gaps are expected and not interpolated. */
  days: readonly DayValence[];
  height?: number;
};

const PADDING = { top: 10, bottom: 18, left: 4, right: 4 };

/**
 * How a month felt, day by day.
 *
 * Hand-rolled SVG rather than a chart library, matching MoodFrequencyChart:
 * the one thing this has to get right is that MISSING days are missing. A
 * library that joins the dots across a three-day gap draws a mood nobody
 * recorded, which is worse than showing nothing.
 *
 * So the line is split into segments of consecutive logged days. A run of one
 * day renders as a dot, because a segment needs two points to be a line.
 */
export function ValenceTrendChart({ days, height = 120 }: Props) {
  const colors = useThemeColors();

  if (days.length === 0) return null;

  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const first = parseDate(sorted[0].date).getTime();
  const last = parseDate(sorted[sorted.length - 1].date).getTime();
  const span = Math.max(1, last - first);

  // A viewBox in 0-100 x 0-100 keeps the geometry resolution-independent; the
  // SVG scales itself to the card.
  const x = (date: string) => ((parseDate(date).getTime() - first) / span) * 100;
  const y = (valence: number) => {
    const fraction = (valence - VALENCE_MIN) / (VALENCE_MAX - VALENCE_MIN);
    return 100 - fraction * 100;
  };

  /** Runs of consecutive calendar days, so gaps are never bridged. */
  const segments: DayValence[][] = [];
  const DAY_MS = 86_400_000;
  for (const day of sorted) {
    const current = segments[segments.length - 1];
    const previous = current?.[current.length - 1];
    const consecutive =
      previous && parseDate(day.date).getTime() - parseDate(previous.date).getTime() <= DAY_MS;
    if (consecutive) current.push(day);
    else segments.push([day]);
  }

  const neutralY = y(0);

  return (
    <View>
      <View style={{ height }}>
        <Svg width="100%" height="100%" viewBox={`0 0 100 100`} preserveAspectRatio="none">
          {/* Neutral baseline — above it the period read as pleasant. */}
          <Line
            x1={0}
            y1={neutralY}
            x2={100}
            y2={neutralY}
            stroke={colors.chartGrid}
            strokeWidth={0.6}
            strokeDasharray="2 2"
          />

          {segments.map((segment) => {
            const key = segment[0].date;
            if (segment.length === 1) {
              return (
                <Circle
                  key={key}
                  cx={x(segment[0].date)}
                  cy={y(segment[0].valence)}
                  r={1.6}
                  fill={colors.accent}
                />
              );
            }
            const path = segment
              .map((d, i) => `${i === 0 ? 'M' : 'L'} ${x(d.date)} ${y(d.valence)}`)
              .join(' ');
            return (
              <Path
                key={key}
                d={path}
                stroke={colors.accent}
                strokeWidth={1.6}
                fill="none"
                strokeLinejoin="round"
                strokeLinecap="round"
                // The viewBox is stretched to the card, so an unscaled stroke
                // would be drawn thicker vertically than horizontally.
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
        </Svg>
      </View>

      {/* Axis labels: the range at the left, the date span underneath. */}
      <View className="flex-row justify-between mt-1">
        <AppText variant="caption" color="text-textFaint">
          {shortLabel(sorted[0].date)}
        </AppText>
        <AppText variant="caption" color="text-textFaint">
          {valenceLabel(VALENCE_MIN)} – {valenceLabel(VALENCE_MAX)}
        </AppText>
        <AppText variant="caption" color="text-textFaint">
          {shortLabel(sorted[sorted.length - 1].date)}
        </AppText>
      </View>
    </View>
  );
}

function shortLabel(date: string): string {
  const d = parseDate(date);
  return `${d.getDate()} ${MONTH_NAMES[d.getMonth()]}`;
}
