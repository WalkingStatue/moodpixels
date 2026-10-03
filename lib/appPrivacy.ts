import { Platform } from 'react-native';
import * as ScreenCapture from 'expo-screen-capture';

/** Protect OS snapshots while App Lock is on; no screenshot-listener permission is needed. */
export async function setAppSwitcherPrivacy(enabled: boolean): Promise<void> {
  if (Platform.OS === 'android') {
    if (enabled) await ScreenCapture.preventScreenCaptureAsync('moodpixels-app-lock');
    else await ScreenCapture.allowScreenCaptureAsync('moodpixels-app-lock');
  } else if (Platform.OS === 'ios') {
    if (enabled) await ScreenCapture.enableAppSwitcherProtectionAsync();
    else await ScreenCapture.disableAppSwitcherProtectionAsync();
  }
}
