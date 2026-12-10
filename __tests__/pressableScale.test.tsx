import React from 'react';
import { StyleSheet, View } from 'react-native';
import TestRenderer, { type ReactTestRenderer } from 'react-test-renderer';
import { PressableScale } from '../components/PressableScale';

jest.mock('react-native-reanimated', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    __esModule: true,
    default: {
      View: (props: React.ComponentProps<typeof View>) => <View {...props} testID="scaling-view" />,
    },
    useSharedValue: (value: number) => React.useRef({ value }).current,
    useAnimatedStyle: (getStyle: () => unknown) => getStyle(),
    withSpring: (value: number) => value,
  };
});

it.each([false, true])('only grows inside an explicitly sized press target (fill=%s)', (fill) => {
  let tree!: ReactTestRenderer;
  TestRenderer.act(() => {
    tree = TestRenderer.create(<PressableScale fill={fill}><View /></PressableScale>);
  });

  const wrapper = tree.root.findAllByProps({ testID: 'scaling-view' }).at(-1)!;
  expect(StyleSheet.flatten(wrapper.props.style).flexGrow).toEqual(fill ? 1 : undefined);
  TestRenderer.act(() => tree.unmount());
});
