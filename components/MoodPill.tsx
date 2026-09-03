import { View } from 'react-native';

import { AppText } from './AppText';
import { useResolvedScheme } from '../lib/theme';
import { PressableScale } from './PressableScale';
import { MoodFace } from './MoodFace';
import { withAlpha, withLightness } from '../lib/color';
import type { EmotionName } from './MoodFace';

type MoodPillProps = {
  label: string;
  /** MoodFace emotion. Falls back to the emoji when absent. */
  emotion?: EmotionName;
  /** Legacy emoji string — used only when `emotion` is missing. */
  emoji?: string;
  colorHex: string;
  selected: boolean;
  /**
   * 1-based position in the day's selection, shown on selected pills.
   *
   * Selection order is not cosmetic: it drives the diagonal split of the grid
   * cell, and position 1 is what Insights counts as the day's primary mood. It
   * used to be invisible, so the only way to change it was to deselect
   * everything and start again.
   */
  order?: number;
  onPress: () => void;
  /** Promote this mood to first. */
  onLongPress?: () => void;
};

const FACE_SIZE = 40;

/**
 * Mood selector pill: MoodFace + label, filling whatever width its parent
 * gives it so a wall of pills lines up in columns.
 *
 * The selected label is the mood's own hue pushed to a FIXED lightness that
 * suits the active theme — dark text on the pale tint in light mode, light text
 * in dark mode. Using the raw mood color (or a relative darken of it) makes
 * pale moods like green or yellow unreadable in one theme or the other.
 */
export function MoodPill({
  label,
  emotion,
  emoji,
  colorHex,
  selected,
  order,
  onPress,
  onLongPress,
}: MoodPillProps) {
  const colorScheme = useResolvedScheme();
  const isDark = colorScheme === 'dark';

  const labelColor = withLightness(colorHex, isDark ? 78 : 28, 35);
  const isPrimary = order === 1;

  /*
   * Spoken separately from the visuals: the ring, the tint and the number badge
   * all say "selected, and first" to a sighted user and nothing at all
   * otherwise.
   */
  const a11yLabel = selected
    ? order === 1
      ? `${label}, selected, main mood`
      : `${label}, selected, number ${order}`
    : label;

  return (
    <PressableScale
      onPress={onPress}
      onLongPress={onLongPress}
      haptic
      activeScale={0.96}
      containerClassName="w-full"
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={a11yLabel}
      accessibilityHint={
        selected && !isPrimary && onLongPress ? 'Hold to make this the main mood' : undefined
      }
      style={{
        backgroundColor: selected ? withAlpha(colorHex, isDark ? 0.22 : 0.16) : undefined,
        borderColor: selected ? colorHex : 'transparent',
        borderWidth: 1.5,
        borderRadius: (FACE_SIZE + 8) / 2,
        height: FACE_SIZE + 8,
        paddingLeft: 3,
        paddingRight: 12,
      }}
      className={`flex-row items-center ${selected ? '' : 'bg-surfaceAlt'}`}
    >
      {emotion ? (
        <MoodFace emotion={emotion} color={colorHex} size={FACE_SIZE} />
      ) : (
        <View style={{ width: FACE_SIZE, height: FACE_SIZE }} className="items-center justify-center">
          <AppText variant="title3">{emoji}</AppText>
        </View>
      )}
      <AppText
        variant="body"
        weight="semibold"
        color={selected ? '' : 'text-text'}
        className="ml-2 flex-1"
        numberOfLines={1}
        style={selected ? { color: labelColor } : undefined}
      >
        {label}
      </AppText>

      {selected && order ? (
        // The order badge doubles as the "which one paints the cell first"
        // indicator, so #1 is filled and the rest are outlined.
        <View
          style={{
            width: 20,
            height: 20,
            borderRadius: 10,
            marginLeft: 6,
            borderWidth: isPrimary ? 0 : 1.5,
            borderColor: labelColor,
            backgroundColor: isPrimary ? labelColor : 'transparent',
          }}
          className="items-center justify-center"
        >
          <AppText
            variant="caption"
            weight="bold"
            style={{ color: isPrimary ? withLightness(colorHex, isDark ? 12 : 98, 20) : labelColor }}
          >
            {order}
          </AppText>
        </View>
      ) : null}
    </PressableScale>
  );
}
