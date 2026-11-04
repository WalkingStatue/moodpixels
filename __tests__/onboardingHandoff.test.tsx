import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { OnboardingHandoff } from '../components/OnboardingHandoff';
import { finishFreshMoodSetup } from '../db/seed';
import { restoreHandoffGate } from '../lib/restoreHandoffGate';

const renderer = require('react-test-renderer');
let mockPath = '/';
let mockParam: string | undefined;
const mockReplace = jest.fn();
let mockReady = true;
const mockListeners = new Map<string, Set<() => void>>();
const mockNavigation = {
  isReady: () => mockReady,
  addListener: (event: string, callback: () => void) => {
    if (!mockListeners.has(event)) mockListeners.set(event, new Set());
    mockListeners.get(event)!.add(callback);
    return () => mockListeners.get(event)!.delete(callback);
  },
};
jest.mock('expo-router', () => ({
  useNavigationContainerRef: () => mockNavigation,
  useRouter: () => ({ replace: mockReplace }),
  usePathname: () => mockPath,
  useGlobalSearchParams: () => ({ onboarding: mockParam }),
}));
jest.mock('../db/seed', () => ({ finishFreshMoodSetup: jest.fn() }));
jest.mock('../components/LoadingState', () => ({ LoadingState: 'LoadingState' }));

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockPath = '/'; mockParam = undefined;
  mockReady = true;
  mockListeners.clear();
  (finishFreshMoodSetup as jest.Mock).mockResolvedValue(undefined);
  (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);
  restoreHandoffGate.disable();
});
afterEach(() => { jest.useRealTimers(); restoreHandoffGate.disable(); });

it.each(['entry', 'backup', 'home'] as const)('waits for the root navigator before the %s handoff', async (destination) => {
  mockReady = false;
  let tree: any;
  await renderer.act(async () => { tree = renderer.create(<OnboardingHandoff destination={destination} date="2026-11-04" onStart={jest.fn()} onHandled={jest.fn()} />); });
  expect(mockReplace).not.toHaveBeenCalled();
  expect(finishFreshMoodSetup).not.toHaveBeenCalled();
  expect(tree.root.findAllByType('LoadingState')).toHaveLength(1);
  await renderer.act(async () => {
    mockReady = true;
    mockListeners.get('ready')!.forEach(callback => callback());
  });
  expect(mockReplace).toHaveBeenCalledTimes(1);
  renderer.act(() => tree.unmount());
  expect([...mockListeners.values()].every(listeners => listeners.size === 0)).toBe(true);
});

it('blocks the mounted navigator until fresh setup finishes', async () => {
  let finish!: () => void;
  (finishFreshMoodSetup as jest.Mock).mockReturnValue(new Promise<void>((resolve) => { finish = resolve; }));
  let tree: any;
  await renderer.act(async () => { tree = renderer.create(<OnboardingHandoff destination="entry" date="2026-10-31" onStart={jest.fn()} onHandled={jest.fn()} />); });
  expect(tree.root.findAllByType('LoadingState')).toHaveLength(1);
  expect(mockReplace).not.toHaveBeenCalled();
  await renderer.act(async () => { finish(); });
  expect(mockReplace).toHaveBeenCalledWith('/day/2026-10-31?onboarding=1');
  expect(tree.root.findAllByType('LoadingState')).toHaveLength(0);
  renderer.act(() => tree.unmount());
});

it('retries a failed entry acknowledgement even after the user leaves the entry', async () => {
  const handled = jest.fn();
  const log = jest.spyOn(console, 'error').mockImplementation(() => {});
  (AsyncStorage.setItem as jest.Mock).mockRejectedValueOnce(new Error('disk')).mockResolvedValue(undefined);
  const props = { destination: 'entry' as const, date: '2026-10-31', onStart: jest.fn(), onHandled: handled };
  let tree: any;
  await renderer.act(async () => { tree = renderer.create(<OnboardingHandoff {...props} />); });
  mockPath = '/day/2026-10-31'; mockParam = '1';
  await renderer.act(async () => { tree.update(<OnboardingHandoff {...props} />); });
  expect(AsyncStorage.setItem).toHaveBeenCalledTimes(1);
  mockPath = '/settings/reminder'; mockParam = undefined;
  await renderer.act(async () => { tree.update(<OnboardingHandoff {...props} />); jest.advanceTimersByTime(2000); });
  expect(AsyncStorage.setItem).toHaveBeenCalledTimes(2);
  expect(handled).toHaveBeenCalledTimes(1);
  renderer.act(() => tree.unmount()); log.mockRestore();
});


it('waits for an in-flight backup import before seeding after a tab switch', async () => {
  const props = { destination: 'backup' as const, date: '2026-10-31', onStart: jest.fn(), onHandled: jest.fn() };
  let tree: any;
  await renderer.act(async () => { tree = renderer.create(<OnboardingHandoff {...props} />); });
  mockPath = '/settings/backup';
  await renderer.act(async () => { tree.update(<OnboardingHandoff {...props} />); });
  const release = restoreHandoffGate.beginImport();
  expect(release).not.toBeNull();
  mockPath = '/';
  await renderer.act(async () => { tree.update(<OnboardingHandoff {...props} />); });
  expect(tree.root.findAllByType('LoadingState')).toHaveLength(1);
  expect(finishFreshMoodSetup).not.toHaveBeenCalled();
  expect(restoreHandoffGate.beginImport()).toBeNull();
  await renderer.act(async () => { release!(); });
  expect(finishFreshMoodSetup).toHaveBeenCalledTimes(1);
  expect(props.onHandled).toHaveBeenCalledTimes(1);
  renderer.act(() => tree.unmount());
});
