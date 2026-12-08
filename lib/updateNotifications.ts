import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';

const preferenceKey = 'moodpixels_preview_release_alerts';
const topic = 'moodpixels-preview-releases';
const channelId = 'moodpixels-updates';

export async function loadUpdateAlertsEnabled() {
  return (await AsyncStorage.getItem(preferenceKey)) === 'true';
}

export async function saveUpdateAlertsEnabled(enabled: boolean) {
  if (enabled) {
    await Notifications.setNotificationChannelAsync(channelId, {
      name: 'MoodPixels updates',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
    const permissions = await Notifications.getPermissionsAsync();
    if (!permissions.granted && !(await Notifications.requestPermissionsAsync()).granted) {
      return false;
    }
    await Notifications.subscribeToTopicAsync(topic);
  } else {
    await Notifications.unsubscribeFromTopicAsync(topic);
  }
  await AsyncStorage.setItem(preferenceKey, String(enabled));
  return true;
}

export function isUpdateResponse(response: Notifications.NotificationResponse | null) {
  return response?.notification.request.content.data?.type === 'moodpixels-preview-update';
}
