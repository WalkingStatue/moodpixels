import { View, ActivityIndicator, Text } from 'react-native';
import { useThemeColors } from '../lib/theme';

/** Full-screen themed loader that replaces bare "Loading..." text. */
export function LoadingState({ message }: { message?: string }) {
  const colors = useThemeColors();
  return (
    <View className="flex-1 items-center justify-center bg-background">
      <ActivityIndicator size="large" color={colors.accent} />
      {message ? <Text className="mt-4 text-footnote text-textMuted">{message}</Text> : null}
    </View>
  );
}
