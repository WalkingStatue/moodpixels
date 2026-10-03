import { Platform } from 'react-native';
import * as ScreenCapture from 'expo-screen-capture';
import { setAppSwitcherPrivacy } from '../lib/appPrivacy';

jest.mock('expo-screen-capture', () => ({
  preventScreenCaptureAsync: jest.fn().mockResolvedValue(undefined),
  allowScreenCaptureAsync: jest.fn().mockResolvedValue(undefined),
  enableAppSwitcherProtectionAsync: jest.fn().mockResolvedValue(undefined),
  disableAppSwitcherProtectionAsync: jest.fn().mockResolvedValue(undefined),
}));

const originalOS = Platform.OS;
afterEach(() => {
  Object.defineProperty(Platform, 'OS', { value: originalOS });
  jest.clearAllMocks();
});

it('protects Android snapshots and releases the same capture key when disabled', async () => {
  Object.defineProperty(Platform, 'OS', { value: 'android' });
  await setAppSwitcherPrivacy(true);
  await setAppSwitcherPrivacy(false);
  expect(ScreenCapture.preventScreenCaptureAsync).toHaveBeenCalledWith('moodpixels-app-lock');
  expect(ScreenCapture.allowScreenCaptureAsync).toHaveBeenCalledWith('moodpixels-app-lock');
  expect(ScreenCapture.enableAppSwitcherProtectionAsync).not.toHaveBeenCalled();
});

it('propagates protection failure so enabling the lock cannot claim success', async () => {
  Object.defineProperty(Platform, 'OS', { value: 'android' });
  jest.mocked(ScreenCapture.preventScreenCaptureAsync).mockRejectedValueOnce(new Error('native failure'));
  await expect(setAppSwitcherPrivacy(true)).rejects.toThrow('native failure');
});
