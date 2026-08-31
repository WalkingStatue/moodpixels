import { Stack } from 'expo-router';

export default function SettingsLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="moods" />
      <Stack.Screen name="reminder" />
      <Stack.Screen name="backup" />
      <Stack.Screen name="app-lock" />
    </Stack>
  );
}
