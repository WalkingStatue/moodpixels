import { View, Text } from 'react-native';
import { useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { ScreenHeader } from '../../../components/ScreenHeader';
import { Card } from '../../../components/Card';
import { Button } from '../../../components/Button';
import { IconSymbol } from '../../../components/IconSymbol';
import { useToast } from '../../../components/Toast';
import { useThemeColors } from '../../../lib/theme';

export default function ReminderScreen() {
  const router = useRouter();
  const toast = useToast();
  const colors = useThemeColors();

  useEffect(() => {
    Notifications.requestPermissionsAsync();
  }, []);

  const scheduleReminder = async () => {
    // Cancel any existing reminders first so we don't stack duplicates.
    await Notifications.cancelAllScheduledNotificationsAsync();
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'How was your day?',
        body: 'Tap to log your mood for today.',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: 21,
        minute: 0,
      },
    });
    toast.success('Reminder set for 9:00 PM daily');
  };

  return (
    <ScreenContainer scroll>
      <ScreenHeader title="Reminder" compact onBack={() => router.back()} />
      <View className="px-screen">
        <Card className="p-5 items-center mb-5">
          <View className="w-14 h-14 rounded-full bg-accent/10 items-center justify-center mb-3">
            <IconSymbol name="bell" size={26} color={colors.accent} />
          </View>
          <Text className="text-callout font-semibold text-text">Daily nudge at 9:00 PM</Text>
          <Text className="text-footnote text-textMuted text-center mt-1">
            A gentle reminder to log how your day went so your grid stays complete.
          </Text>
        </Card>
        <Button title="Set 9:00 PM reminder" leftIcon="bell" fullWidth onPress={scheduleReminder} />
      </View>
    </ScreenContainer>
  );
}
