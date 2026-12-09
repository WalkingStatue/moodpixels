import { View } from 'react-native';

import { AppText } from './AppText';
import { PressableScale } from './PressableScale';

type Props<T extends string> = {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
};

/** Underlined tabs for switching between journal periods. */
export function Segmented<T extends string>({ options, value, onChange, className = '' }: Props<T>) {
  return (
    <View className={`flex-row border-b border-borderStrong ${className}`}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <PressableScale
            key={option.value}
            onPress={() => onChange(option.value)}
            haptic
            activeScale={0.97}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            // `flex-1` has to go on the OUTER pressable — that is the element
            // this flex row lays out. On the inner view it silently does
            // nothing and the segments hug their text.
            containerClassName="flex-1 mx-0.5"
            className={`min-h-12 py-2 border-b-2 items-center justify-center ${active ? 'border-accent' : 'border-transparent'}`}
          >
            <AppText
              variant="footnote"
              weight={active ? 'semibold' : 'medium'}
              color={active ? 'text-accent' : 'text-textMuted'}
            >
              {option.label}
            </AppText>
          </PressableScale>
        );
      })}
    </View>
  );
}
