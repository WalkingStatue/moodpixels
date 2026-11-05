import React from 'react';
import * as Updates from 'expo-updates';
import SettingsScreen from '../app/(tabs)/settings/index';

const renderer = require('react-test-renderer');
const mockToast = { info: jest.fn(), success: jest.fn(), error: jest.fn() };
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }), useFocusEffect: () => {} }));
jest.mock('expo-constants', () => ({ expoConfig: { version: '0.2.0-preview.24' } }));
jest.mock('expo-updates', () => ({ isEnabled: true, checkForUpdateAsync: jest.fn(), fetchUpdateAsync: jest.fn(), reloadAsync: jest.fn() }));
jest.mock('drizzle-orm/expo-sqlite', () => ({ useLiveQuery: () => ({ data: [] }) }));
jest.mock('../db/db', () => ({ db: { select: () => ({ from: () => ({ orderBy: () => ({ limit: () => ({}) }) }) }) } }));
jest.mock('../db/schema', () => ({ dayEntries: { date: 'date' } }));
jest.mock('../components/Screen', () => ({ Screen: 'Screen' }));
jest.mock('../components/ScreenHeader', () => ({ ScreenHeader: 'ScreenHeader' }));
jest.mock('../components/AppText', () => ({ AppText: 'AppText' }));
jest.mock('../components/Card', () => ({ Card: 'Card' }));
jest.mock('../components/ListRow', () => ({ ListRow: 'ListRow' }));
jest.mock('../components/ProfileCard', () => ({ ProfileCard: 'ProfileCard' }));
jest.mock('../components/SectionLabel', () => ({ SectionLabel: 'SectionLabel' }));
jest.mock('../components/PressableScale', () => ({ PressableScale: 'PressableScale' }));
jest.mock('../components/UpdateReadyDialog', () => ({ UpdateReadyDialog: 'UpdateReadyDialog' }));
jest.mock('../components/Toast', () => ({ useToast: () => mockToast }));
jest.mock('../components/AppearanceProvider', () => ({ useAppearance: () => ({ preference: 'system', avatar: 'happy' }) }));

const devGlobal = global as typeof global & { __DEV__: boolean };
const oldDev = devGlobal.__DEV__;
beforeEach(() => { devGlobal.__DEV__ = false; jest.clearAllMocks(); });
afterEach(() => { devGlobal.__DEV__ = oldDev; });

it('shows the custom dialog after fetching an available update and supports Later', async () => {
  (Updates.checkForUpdateAsync as jest.Mock).mockResolvedValue({ isAvailable: true });
  (Updates.fetchUpdateAsync as jest.Mock).mockResolvedValue({ isNew: true });
  let tree: any;
  await renderer.act(async () => { tree = renderer.create(<SettingsScreen />); });
  await renderer.act(async () => { await tree.root.findByProps({ label: 'Check for updates' }).props.onPress(); });
  expect(Updates.fetchUpdateAsync).toHaveBeenCalledTimes(1);
  expect(tree.root.findByType('UpdateReadyDialog').props.visible).toBe(true);
  renderer.act(() => tree.root.findByType('UpdateReadyDialog').props.onLater());
  expect(tree.root.findByType('UpdateReadyDialog').props.visible).toBe(false);
  expect(Updates.reloadAsync).not.toHaveBeenCalled();
  renderer.act(() => tree.unmount());
});

it('does not show the dialog when no update is available', async () => {
  (Updates.checkForUpdateAsync as jest.Mock).mockResolvedValue({ isAvailable: false });
  let tree: any;
  await renderer.act(async () => { tree = renderer.create(<SettingsScreen />); });
  await renderer.act(async () => { await tree.root.findByProps({ label: 'Check for updates' }).props.onPress(); });
  expect(tree.root.findByType('UpdateReadyDialog').props.visible).toBe(false);
  expect(Updates.fetchUpdateAsync).not.toHaveBeenCalled();
  renderer.act(() => tree.unmount());
});

it('reports a restart failure and leaves the dialog available to retry', async () => {
  (Updates.checkForUpdateAsync as jest.Mock).mockResolvedValue({ isAvailable: true });
  (Updates.fetchUpdateAsync as jest.Mock).mockResolvedValue({ isNew: true });
  (Updates.reloadAsync as jest.Mock).mockRejectedValue(new Error('reload failed'));
  const log = jest.spyOn(console, 'error').mockImplementation(() => {});
  let tree: any;
  await renderer.act(async () => { tree = renderer.create(<SettingsScreen />); });
  await renderer.act(async () => { await tree.root.findByProps({ label: 'Check for updates' }).props.onPress(); });
  await renderer.act(async () => { tree.root.findByType('UpdateReadyDialog').props.onRestart(); });
  expect(Updates.reloadAsync).toHaveBeenCalledTimes(1);
  expect(tree.root.findByType('UpdateReadyDialog').props.error).toBe('Could not restart. Please try again.');
  expect(tree.root.findByType('UpdateReadyDialog').props.visible).toBe(true);
  renderer.act(() => tree.unmount());
  log.mockRestore();
});
