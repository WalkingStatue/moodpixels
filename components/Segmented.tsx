import { View } from 'react-native';
import { useColorScheme } from 'nativewind';
import { AppText } from './AppText';
import { PressableScale } from './PressableScale';
import { useThemeColors } from '../lib/theme';

type Props<T extends string> = {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
};

/**
 * Segmented control — one row of mutually exclusive scopes.
 *
 * The selected pill is inset from the track on all four sides, which is what
 * keeps four segments from reading as one crowded bar.
 */
export function Segmented<T extends string>({ options, value, onChange, className = '' }: Props<T>) {
  const colors = useThemeColors();
  const { colorScheme } = useColorScheme();

  return (
    <View className={`flex-row bg-surfaceAlt rounded-full p-1.5 ${className}`}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <PressableScale
            key={option.value}
            onPress={() => onChange(option.value)}
            haptic
            activeScale={0.97}
            style={
              active && colorScheme === 'light'
                ? {
                    shadowColor: colors.shadow,
                    shadowOffset: { width: 0, height: 1 },
                    shadowOpacity: 0.06,
                    shadowRadius: 4,
                    elevation: 1,
                  }
                : undefined
            }
            // `flex-1` has to go on the OUTER pressable — that is the element
            // this flex row lays out. On the inner view it silently does
            // nothing and the segments hug their text.
            containerClassName="flex-1 mx-0.5"
            className={`h-10 rounded-full items-center justify-center ${active ? 'bg-surface' : ''}`}
          >
            <AppText
              variant="footnote"
              weight={active ? 'semibold' : 'medium'}
              color={active ? 'text-text' : 'text-textMuted'}
            >
              {option.label}
            </AppText>
          </PressableScale>
        );
      })}
    </View>
  );
}
