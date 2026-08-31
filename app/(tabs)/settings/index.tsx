import { View, Text, Button } from 'react-native';
import { useRouter } from 'expo-router';

export default function SettingsScreen() {
  const router = useRouter();

  return (
    <View className="flex-1 items-center justify-center bg-cream dark:bg-navy p-4 space-y-4">
      <Text className="text-xl text-black dark:text-white mb-6">Settings</Text>
      <View className="mb-4">
        <Button title="Manage Moods" onPress={() => router.push('/settings/moods')} />
      </View>
      <View className="mb-4">
        <Button title="Reminders" onPress={() => router.push('/settings/reminder')} />
      </View>
      <View className="mb-4">
        <Button title="Backup & Restore" onPress={() => router.push('/settings/backup')} />
      </View>
      <View className="mb-4">
        <Button title="App Lock" onPress={() => router.push('/settings/app-lock')} />
      </View>
    </View>
  );
}