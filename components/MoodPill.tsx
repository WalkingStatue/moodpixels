import { Text } from 'react-native';
import { PressableScale } from './PressableScale';
import { getReadableTextColor } from '../lib/color';

type MoodPillProps = {
  label: string;
  emoji: string;
  colorHex: string;
  selected: boolean;
  onPress: () => void;
};

/**
 * Mood selector pill. When selected it fills with the mood color and the label
 * text color is chosen for contrast (getReadableTextColor) so light mood colors
 * (yellow, cyan, pink) stay readable.
 */
export function MoodPill({ label, emoji, colorHex, selected, onPress }: MoodPillProps) {
  const selectedTextColor = getReadableTextColor(colorHex);
  return (
    <PressableScale
      onPress={onPress}
      haptic
      activeScale={0.93}
      style={{ backgroundColor: selected ? colorHex : 'transparent', borderColor: colorHex, borderWidth: 2 }}
      className="rounded-full px-4 py-2.5 mr-2 flex-row items-center"
    >
      <Text className="text-callout mr-1.5">{emoji}</Text>
      <Text
        className={`text-footnote font-semibold ${selected ? '' : 'text-text'}`}
        style={selected ? { color: selectedTextColor } : undefined}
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
