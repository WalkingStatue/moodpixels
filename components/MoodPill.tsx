import { Text, View } from 'react-native';
import { PressableScale } from './PressableScale';
import { MoodFace } from './MoodFace';
import { getReadableTextColor, hexToRgb } from '../lib/color';
import type { EmotionName } from './MoodFace';

type MoodPillProps = {
  label: string;
  /** Custom SVG face emotion — preferred over legacy emoji. */
  emotion?: EmotionName;
  /** Legacy emoji string — used when emotion is not provided. */
  emoji?: string;
  colorHex: string;
  selected: boolean;
  onPress: () => void;
};

/**
 * Mood selector pill. Shows a MoodFace (or emoji fallback) + label.
 *
 * Selected state: soft tinted background (mood color 15% opacity) with
 * coloured border and text. Works beautifully in both light and dark mode
 * because the tint adapts to the mood colour.
 *
 * Unselected state: subtle surfaceAlt fill with light border.
 */
export function MoodPill({ label, emotion, emoji, colorHex, selected, onPress }: MoodPillProps) {
  const [r, g, b] = hexToRgb(colorHex);
  const selectedBg = `rgba(${r}, ${g}, ${b}, 0.15)`;
  const selectedTextColor = getReadableTextColor(colorHex);
  // For the selected label we pick a darkened version of the mood color
  // that stays readable on the tinted background.
  const labelColor = selected ? colorHex : undefined;

  const FACE_SIZE = 48;

  return (
    <PressableScale
      onPress={onPress}
      haptic
      activeScale={0.93}
      style={{
        backgroundColor: selected ? selectedBg : undefined,
        borderColor: selected ? colorHex : 'rgba(150,150,160,0.15)',
        borderWidth: 1.5,
        borderRadius: FACE_SIZE / 2,
        height: FACE_SIZE,
        paddingLeft: 0,
        paddingRight: 18,
      }}
      className={`mr-2.5 flex-row items-center ${
        selected ? '' : 'bg-surfaceAlt'
      }`}
    >
      {emotion ? (
        <MoodFace emotion={emotion} color={colorHex} size={FACE_SIZE} />
      ) : (
        <View style={{ width: FACE_SIZE, height: FACE_SIZE, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontSize: 28 }}>{emoji}</Text>
        </View>
      )}
      <Text
        className={`text-callout font-semibold ${selected ? '' : 'text-text'}`}
        style={[{ marginLeft: 8 }, selected ? { color: labelColor } : undefined]}
      >
        {label}
      </Text>
    </PressableScale>
  );
}

type ChipProps = {
  label: string;
  selected: boolean;
  onPress: () => void;
};

/** Generic selectable chip (e.g. the emoji picker in the mood editor). */
export function Chip({ label, selected, onPress }: ChipProps) {
  return (
    <PressableScale
      onPress={onPress}
      haptic
      activeScale={0.9}
      className={`w-12 h-12 mr-2 rounded-full items-center justify-center border ${
        selected ? 'bg-accent/15 border-accent' : 'bg-surfaceAlt border-transparent'
      }`}
    >
      <Text className="text-title3">{label}</Text>
    </PressableScale>
  );
}

