import { View } from 'react-native';
import { AppText } from './AppText';
import { IconSymbol, IconName } from './IconSymbol';
import { Button } from './Button';
import { useThemeColors } from '../lib/theme';

type Props = {
  icon: IconName;
  title: string;
  message?: string;
  action?: { title: string; onPress: () => void };
  className?: string;
};

/** Centered icon + title + optional message/action for empty screens & cards. */
export function EmptyState({ icon, title, message, action, className = '' }: Props) {
  const colors = useThemeColors();
  return (
    <View className={`items-center justify-center px-8 py-10 ${className}`}>
      <View className="w-16 h-16 rounded-full bg-surfaceAlt items-center justify-center mb-4">
        <IconSymbol name={icon} size={26} color={colors.textMuted} />
      </View>
      <AppText variant="callout" className="text-center">
        {title}
      </AppText>
      {message ? (
        <AppText variant="footnote" color="text-textMuted" className="mt-1.5 text-center max-w-xs">
          {message}
        </AppText>
      ) : null}
      {action ? (
        <View className="mt-5">
          <Button title={action.title} onPress={action.onPress} variant="secondary" />
        </View>
      ) : null}
    </View>
  );
}
