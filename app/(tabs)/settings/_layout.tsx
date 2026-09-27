import { Stack } from 'expo-router';
import { useThemeColors } from '../../../lib/theme';

export default function SettingsLayout() {
  const colors = useThemeColors();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="moods/index" />
      <Stack.Screen name="moods/[id]" />
      <Stack.Screen name="faces" />
      <Stack.Screen name="reminder" />
      <Stack.Screen name="backup" />
      <Stack.Screen name="app-lock" />
      <Stack.Screen name="privacy" />
    </Stack>
  );
}
