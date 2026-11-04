import React from 'react';
import { AccessibilityInfo } from 'react-native';
import type { ReactTestRenderer } from 'react-test-renderer';
import { OnboardingScreen } from '../components/OnboardingScreen';
const renderer = require('react-test-renderer');

jest.mock('../components/Button', () => ({ Button: 'Button' }));
jest.mock('../components/Screen', () => ({ Screen: 'Screen' }));
jest.mock('../components/AppText', () => ({ AppText: 'AppText' }));

afterEach(() => jest.restoreAllMocks());

it('keeps actions at the bottom of a scrollable safe-area layout on both pages', async () => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  let tree: ReactTestRenderer;
  await renderer.act(async () => { tree = renderer.create(<OnboardingScreen onComplete={jest.fn()} />); });
  const scroll = tree!.root.findByProps({ testID: 'onboarding-scroll' });
  expect(scroll.props.contentContainerStyle).toEqual(expect.objectContaining({ flexGrow: 1 }));
  const layout = tree!.root.findByProps({ testID: 'onboarding-layout' });
  expect(layout.props.style).toEqual(expect.objectContaining({ flexGrow: 1 }));
  expect(tree!.root.findByProps({ testID: 'onboarding-actions' }).props.style).toEqual(expect.objectContaining({ marginTop: 'auto' }));
  expect(tree!.root.findByProps({ title: 'Skip onboarding' }).props.adaptiveHeight).toBe(true);
  expect(tree!.root.findByProps({ title: 'Continue' }).props.adaptiveHeight).toBe(true);
  renderer.act(() => tree.root.findByProps({ title: 'Continue' }).props.onPress());
  expect(tree!.root.findByProps({ testID: 'onboarding-actions' }).props.style).toEqual(expect.objectContaining({ marginTop: 'auto' }));
  for (const title of ['Skip onboarding', 'Make your first entry', 'Restore a backup', 'Explore MoodPixels']) {
    expect(tree!.root.findByProps({ title }).props.adaptiveHeight).toBe(true);
  }
  renderer.act(() => tree.unmount());
});

it.each([
  ['Make your first entry', 'entry'],
  ['Restore a backup', 'backup'],
  ['Explore MoodPixels', 'home'],
] as const)('preserves the %s destination', async (title, destination) => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  const complete = jest.fn();
  let tree!: ReactTestRenderer;
  await renderer.act(async () => { tree = renderer.create(<OnboardingScreen onComplete={complete} />); });
  renderer.act(() => tree.root.findByProps({ title: 'Continue' }).props.onPress());
  renderer.act(() => tree.root.findByProps({ title }).props.onPress());
  expect(complete).toHaveBeenCalledWith(destination);
  renderer.act(() => tree.unmount());
});

it.each([false, true])('preserves skip with privacy page shown: %s', async (privacyPage) => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  const complete = jest.fn();
  let tree!: ReactTestRenderer;
  await renderer.act(async () => { tree = renderer.create(<OnboardingScreen onComplete={complete} />); });
  if (privacyPage) renderer.act(() => tree.root.findByProps({ title: 'Continue' }).props.onPress());
  renderer.act(() => tree.root.findByProps({ title: 'Skip onboarding' }).props.onPress());
  expect(complete).toHaveBeenCalledWith('home');
  renderer.act(() => tree.unmount());
});
