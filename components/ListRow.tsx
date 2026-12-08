import { View } from 'react-native';
import { AppText } from './AppText';
import { PressableScale } from './PressableScale';
import { IconSymbol, IconName } from './IconSymbol';
import { useThemeColors } from '../lib/theme';

type Props = {
  icon?: IconName;
  label: string;
  sublabel?: string;
  wrapSublabel?: boolean;
  trailing?: React.ReactNode;
  showChevron?: boolean;
  onPress?: () => void;
  destructive?: boolean;
  /** Omit the bottom divider (use on the last row of a grouped Card). */
  last?: boolean;
  /**
   * Forwarded to the row's root view.
   *
   * Also the hook into react-native-css-interop's own debugging: a `testID`
   * beginning with `debugClassName` makes it log this element's fully resolved
   * props, CSS variables and containers to the console. See
   * render-component.js.
   */
  testID?: string;
};

/** Settings row: tinted round icon tile, label + sublabel, trailing + chevron. */
export function ListRow({
  icon,
  label,
  sublabel,
  wrapSublabel = false,
  trailing,
  showChevron = true,
  onPress,
  destructive = false,
  last = false,
  testID,
}: Props) {
  const colors = useThemeColors();

  const content = (
    <View
      testID={testID}
      className={`flex-row items-center px-4 py-3.5 ${last ? '' : 'border-b border-border'}`}
    >
      {icon ? (
        <View
          className={`w-10 h-10 rounded-full items-center justify-center mr-3.5 ${
            destructive ? 'bg-dangerSoft' : 'bg-accentSoft'
          }`}
        >
          <IconSymbol name={icon} size={19} color={destructive ? colors.danger : colors.accent} />
        </View>
      ) : null}

      <View className="flex-1">
        <AppText variant="callout" color={destructive ? 'text-danger' : 'text-text'} numberOfLines={1}>
          {label}
        </AppText>
        {sublabel ? (
          <AppText variant="footnote" color="text-textMuted" className="mt-0.5" numberOfLines={wrapSublabel ? undefined : 1}>
            {sublabel}
          </AppText>
        ) : null}
      </View>

      {trailing ? <View className="ml-2">{trailing}</View> : null}
      {showChevron && onPress ? (
        <View className="ml-1.5">
          <IconSymbol name="chevron-right" size={20} color={colors.textFaint} />
        </View>
      ) : null}
    </View>
  );

  if (onPress) {
    return (
      <PressableScale onPress={onPress} haptic activeScale={0.99}>
        {content}
      </PressableScale>
    );
  }
  return content;
}
