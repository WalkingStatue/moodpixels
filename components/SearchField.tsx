import { View, TextInput } from 'react-native';
import { IconSymbol } from './IconSymbol';
import { PressableScale } from './PressableScale';
import { useThemeColors } from '../lib/theme';

type Props = {
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  className?: string;
};

/** Rounded search input with a leading magnifier and a clear button. */
export function SearchField({ value, onChangeText, placeholder = 'Search…', className = '' }: Props) {
  const colors = useThemeColors();

  return (
    <View
      className={`flex-row items-center bg-surfaceAlt border-b border-borderStrong rounded-md px-3.5 min-h-12 ${className}`}
    >
      <IconSymbol name="search" size={18} color={colors.textFaint} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textFaint}
        className="flex-1 ml-2.5 text-body text-text"
        style={{ fontFamily: 'Inter_400Regular' }}
        returnKeyType="search"
        autoCorrect={false}
      />
      {value.length > 0 ? (
        <PressableScale accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={8} onPress={() => onChangeText('')} activeScale={0.9} className="pl-2">
          <IconSymbol name="x" size={16} color={colors.textMuted} />
        </PressableScale>
      ) : null}
    </View>
  );
}
