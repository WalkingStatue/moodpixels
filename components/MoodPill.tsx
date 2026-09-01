import { View } from 'react-native';
import { useColorScheme } from 'nativewind';
import { AppText } from './AppText';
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
  onPress: () => void;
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
export function MoodPill({ label, emotion, emoji, colorHex, selected, onPress }: MoodPillProps) {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const labelColor = withLightness(colorHex, isDark ? 78 : 28, 35);

  return (
    <PressableScale
      onPress={onPress}
      haptic
      activeScale={0.96}
      containerClassName="w-full"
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
    </PressableScale>
  );
}
