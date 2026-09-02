import { View, ActivityIndicator } from 'react-native';
import { AppText } from './AppText';
import { useThemeColors } from '../lib/theme';

/** Full-screen themed loader that replaces bare "Loading..." text. */
export function LoadingState({ message }: { message?: string }) {
  const colors = useThemeColors();
  return (
    <View className="flex-1 items-center justify-center bg-background">
      <ActivityIndicator size="large" color={colors.accent} />
      {message ? (
        <AppText variant="footnote" color="text-textMuted" className="mt-4">
          {message}
        </AppText>
      ) : null}
    </View>
  );
}
