import React from 'react';
import type { ReactTestRenderer } from 'react-test-renderer';
import { Button } from '../components/Button';
const renderer = require('react-test-renderer');

jest.mock('../components/PressableScale', () => ({ PressableScale: 'PressableScale' }));
jest.mock('../components/AppText', () => ({ AppText: 'AppText' }));
jest.mock('../lib/theme', () => ({ useThemeColors: () => ({ accent: '#000', accentContrast: '#fff', text: '#000', danger: '#000' }) }));

it('allows the opt-in button to grow for larger or wrapped text', () => {
  let tree!: ReactTestRenderer;
  renderer.act(() => { tree = renderer.create(<Button title="Example" size="lg" adaptiveHeight onPress={() => {}} />); });
  const button = tree.root.findByType('PressableScale' as never);
  expect(button.props.className).toContain('min-h-14');
  expect(button.props.className).not.toMatch(/(?:^|\s)h-14(?:\s|$)/);
  expect(button.props.className).toContain('py-3');
  renderer.act(() => tree.unmount());
});
