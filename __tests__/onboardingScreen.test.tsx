import React from 'react';
import { AccessibilityInfo, Animated } from 'react-native';
import { OnboardingScreen } from '../components/OnboardingScreen';
const renderer = require('react-test-renderer');

jest.mock('../components/Button', () => ({ Button: 'Button' }));
jest.mock('../components/Screen', () => ({ Screen: 'Screen' }));
jest.mock('../components/AppText', () => ({ AppText: 'AppText' }));

it('shows a decorative grid of expressive mood pixels', () => {
  let tree: any;
  renderer.act(() => { tree = renderer.create(<OnboardingScreen onComplete={jest.fn()} />); });
  expect(tree.root.findAllByProps({ testID: 'onboarding-pixel' }).length).toBeGreaterThan(4);
  renderer.act(() => tree.unmount());
});

it('allows skipping from the privacy page without completing on continue', async () => {
  const complete = jest.fn();
  let tree: any;
  await renderer.act(async () => { tree = renderer.create(<OnboardingScreen onComplete={complete} />); });
  const button = (title: string) => tree.root.findByProps({ title });
  renderer.act(() => button('Continue').props.onPress());
  expect(complete).not.toHaveBeenCalled();
  renderer.act(() => button('Skip onboarding').props.onPress());
  expect(complete).toHaveBeenCalledWith('home');
  renderer.act(() => tree.unmount());
});

it('starts motion only when allowed and stops it when the preference changes', async () => {
  const start = jest.fn();
  const stop = jest.fn();
  const preference = jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  const subscribe = jest.spyOn(AccessibilityInfo, 'addEventListener');
  subscribe.mockClear();
  const loop = jest.spyOn(Animated, 'loop').mockReturnValue({ start, stop, reset: jest.fn() });
  let tree: any;
  await renderer.act(async () => { tree = renderer.create(<OnboardingScreen onComplete={jest.fn()} />); });
  const callIndex = subscribe.mock.calls.findIndex(([event]) => (event as string) === 'reduceMotionChanged');
  expect(callIndex).toBeGreaterThanOrEqual(0);
  const listener = subscribe.mock.calls[callIndex][1] as unknown as (value: boolean) => void;
  const subscription = subscribe.mock.results[callIndex].value;
  const remove = jest.spyOn(subscription, 'remove');
  expect(start).not.toHaveBeenCalled();
  renderer.act(() => listener(false));
  expect(start).toHaveBeenCalledTimes(1);
  renderer.act(() => listener(true));
  expect(stop).toHaveBeenCalledTimes(1);
  renderer.act(() => tree.unmount());
  expect(remove).toHaveBeenCalledTimes(1);
  preference.mockRestore(); subscribe.mockRestore(); loop.mockRestore();
});
