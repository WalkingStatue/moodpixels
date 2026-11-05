import React from 'react';
import { BackHandler } from 'react-native';
import * as Notifications from 'expo-notifications';
import { loadReminderSettings } from '../lib/reminder';
import ReminderScreen from '../app/onboarding-reminder';

const renderer = require('react-test-renderer');
const mockReplace = jest.fn();
const mockBack = jest.fn();
let mockHardwareBack: (() => boolean) | undefined;
jest.mock('expo-router', () => ({ useRouter: () => ({ replace: mockReplace, back: mockBack, canGoBack: () => true }), useFocusEffect: (callback: () => void) => require('react').useEffect(callback, [callback]) }));
jest.mock('expo-notifications', () => ({ requestPermissionsAsync: jest.fn() }));

jest.mock('../components/Screen', () => ({ Screen: 'Screen' }));
jest.mock('../components/ScreenHeader', () => ({ ScreenHeader: 'ScreenHeader' }));
jest.mock('../components/AppText', () => ({ AppText: 'AppText' }));
jest.mock('../components/Card', () => ({ Card: 'Card' }));
jest.mock('../components/Button', () => ({ Button: 'Button' }));
jest.mock('../components/ListRow', () => ({ ListRow: 'ListRow' }));
jest.mock('../components/Toggle', () => ({ Toggle: 'Toggle' }));
jest.mock('../components/SectionLabel', () => ({ SectionLabel: 'SectionLabel' }));
jest.mock('../components/PressableScale', () => ({ PressableScale: 'PressableScale' }));
jest.mock('../components/IconSymbol', () => ({ IconSymbol: 'IconSymbol' }));
jest.mock('../components/Toast', () => ({ useToast: () => ({ success: jest.fn(), error: jest.fn(), info: jest.fn() }) }));
jest.mock('../lib/theme', () => ({ useThemeColors: () => ({ text: 'black', accent: 'blue' }) }));
jest.mock('../lib/reminder', () => ({
  loadReminderSettings: jest.fn().mockResolvedValue({ enabled: false, time: { hour: 21, minute: 0 } }),
  format12h: () => '9:00 PM', stepHour: (hour: number, delta: number) => hour + delta, stepMinute: jest.fn(),
  ensureReminderChannel: jest.fn().mockResolvedValue(undefined),
}));

beforeEach(() => { jest.clearAllMocks(); mockHardwareBack = undefined; jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, callback) => { mockHardwareBack = () => callback({} as never) ?? false; return { remove: jest.fn() }; }); });
afterEach(() => jest.restoreAllMocks());

it('provides an explicit onboarding completion action instead of a settings back arrow', async () => {
  let tree: any;
  await renderer.act(async () => { tree = renderer.create(<ReminderScreen />); });
  expect(tree.root.findAllByType('ScreenHeader')).toHaveLength(0);
  renderer.act(() => tree.root.findByProps({ title: 'Continue to MoodPixels' }).props.onPress());
  expect(mockReplace).toHaveBeenCalledWith('/');
  renderer.act(() => tree.unmount());
});

it('takes Android back to the journal instead of a settings stack', async () => {
  let tree: any;
  await renderer.act(async () => { tree = renderer.create(<ReminderScreen />); });
  expect(mockHardwareBack?.()).toBe(true);
  expect(mockReplace).toHaveBeenCalledWith('/');
  expect(mockBack).not.toHaveBeenCalled();
  renderer.act(() => tree.unmount());
});

it('requires a changed time to be saved before enabling a reminder', async () => {
  let tree: any;
  await renderer.act(async () => { tree = renderer.create(<ReminderScreen />); });
  renderer.act(() => tree.root.findByProps({ accessibilityLabel: 'Increase hour' }).props.onPress());
  expect(tree.root.findByType('ListRow').props.trailing.props.disabled).toBe(true);
  expect(tree.root.findByProps({ title: 'Save time' })).toBeTruthy();
  renderer.act(() => tree.unmount());
});

it('blocks back and time edits while notification permission is pending', async () => {
  let resolvePermission!: (value: { granted: boolean }) => void;
  (Notifications.requestPermissionsAsync as jest.Mock).mockReturnValue(new Promise((resolve) => { resolvePermission = resolve; }));
  let tree: any;
  await renderer.act(async () => { tree = renderer.create(<ReminderScreen />); });
  await renderer.act(async () => { void tree.root.findByType('ListRow').props.trailing.props.onValueChange(true); });
  expect(mockHardwareBack?.()).toBe(true);
  expect(mockReplace).not.toHaveBeenCalled();
  expect(tree.root.findByProps({ accessibilityLabel: 'Increase hour' }).props.disabled).toBe(true);
  await renderer.act(async () => { resolvePermission({ granted: false }); });
  renderer.act(() => tree.unmount());
});

it('does not allow edits or enabling until stored reminder settings load', async () => {
  let finishLoad!: (value: { enabled: boolean; time: { hour: number; minute: number } }) => void;
  (loadReminderSettings as jest.Mock).mockReturnValueOnce(new Promise((resolve) => { finishLoad = resolve; }));
  let tree: any;
  await renderer.act(async () => { tree = renderer.create(<ReminderScreen />); });
  expect(tree.root.findByProps({ accessibilityLabel: 'Increase hour' }).props.disabled).toBe(true);
  expect(tree.root.findByType('ListRow').props.trailing.props.disabled).toBe(true);
  await renderer.act(async () => { finishLoad({ enabled: false, time: { hour: 21, minute: 0 } }); });
  expect(tree.root.findByProps({ accessibilityLabel: 'Increase hour' }).props.disabled).toBe(false);
  renderer.act(() => tree.unmount());
});
