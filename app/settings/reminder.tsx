import { View, Text, Button, Alert } from 'react-native';
import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';

export default function ReminderScreen() {

  useEffect(() => {
    Notifications.requestPermissionsAsync();
  }, []);

  const scheduleReminder = async () => {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: "How was your day?",
        body: 'Tap to log your mood for today.',
      },
      trigger: {
        hour: 21,
        minute: 0,
        repeats: true,
      },
    });
    Alert.alert("Reminder set for 9:00 PM daily");
  };

  return (
    <View className="flex-1 items-center justify-center bg-cream dark:bg-navy p-4">
      <Text className="text-xl text-black dark:text-white mb-4">Daily Reminder</Text>
      <Text className="text-md text-black dark:text-white mb-8">Set a reminder to log your daily mood.</Text>
      <Button title="Set 9:00 PM Reminder" onPress={scheduleReminder} />
    </View>
  );
}