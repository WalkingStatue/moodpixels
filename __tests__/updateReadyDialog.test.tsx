import React from 'react';
import { UpdateReadyDialog } from '../components/UpdateReadyDialog';

const renderer = require('react-test-renderer');
jest.mock('../components/Button', () => ({ Button: 'Button' }));
jest.mock('../components/AppText', () => ({ AppText: 'AppText' }));
jest.mock('../components/IconSymbol', () => ({ IconSymbol: 'IconSymbol' }));
jest.mock('../lib/theme', () => ({ useThemeColors: () => ({ accent: '#000' }) }));

it('offers distinct actions to restart or defer the downloaded update', () => {
  const later = jest.fn();
  const restart = jest.fn();
  let tree: any;
  renderer.act(() => { tree = renderer.create(<UpdateReadyDialog visible onLater={later} onRestart={restart} />); });
  renderer.act(() => tree.root.findByProps({ title: 'Later' }).props.onPress());
  expect(later).toHaveBeenCalledTimes(1);
  expect(restart).not.toHaveBeenCalled();
  renderer.act(() => tree.root.findByProps({ title: 'Restart now' }).props.onPress());
  expect(restart).toHaveBeenCalledTimes(1);
  renderer.act(() => tree.unmount());
});

it('treats Android back as later', () => {
  const later = jest.fn();
  let tree: any;
  renderer.act(() => { tree = renderer.create(<UpdateReadyDialog visible onLater={later} onRestart={jest.fn()} />); });
  renderer.act(() => tree.root.findByProps({ testID: 'update-ready-modal' }).props.onRequestClose());
  expect(later).toHaveBeenCalledTimes(1);
  renderer.act(() => tree.unmount());
});
