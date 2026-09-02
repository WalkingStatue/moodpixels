/**
 * Jest mock for react-native-svg.
 *
 * The real package's `SvgTouchableMixin` reads `Touchable.Mixin`, which React
 * Native 0.86 removed, so importing the library under jest throws before any
 * test runs. Every SVG element is mapped to a plain <View> carrying the same
 * props: component tests then still exercise our own geometry and color logic
 * (and any bad prop or undefined value), just without real rasterisation.
 *
 * Applied automatically — a `__mocks__/<package>.js` at the project root
 * mocks a node_modules package without an explicit `jest.mock()` call.
 */
const React = require('react');
const { View } = require('react-native');

const element = (name) => {
  const Mock = ({ children, ...props }) =>
    React.createElement(View, { ...props, testID: props.testID ?? name }, children);
  Mock.displayName = name;
  return Mock;
};

const Svg = element('Svg');

module.exports = {
  __esModule: true,
  default: Svg,
  Svg,
  Circle: element('Circle'),
  Ellipse: element('Ellipse'),
  G: element('G'),
  Text: element('Text'),
  TSpan: element('TSpan'),
  TextPath: element('TextPath'),
  Path: element('Path'),
  Polygon: element('Polygon'),
  Polyline: element('Polyline'),
  Line: element('Line'),
  Rect: element('Rect'),
  Use: element('Use'),
  Image: element('Image'),
  Symbol: element('Symbol'),
  Defs: element('Defs'),
  LinearGradient: element('LinearGradient'),
  RadialGradient: element('RadialGradient'),
  Stop: element('Stop'),
  ClipPath: element('ClipPath'),
  Pattern: element('Pattern'),
  Mask: element('Mask'),
  Marker: element('Marker'),
  ForeignObject: element('ForeignObject'),
};
