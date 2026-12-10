import React from 'react';
import TestRenderer from 'react-test-renderer';
import { GridCell, DayMood } from '../components/GridCell';

jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: require('react-native').View },
  useSharedValue: (value: number) => require('react').useRef({ value }).current,
  useAnimatedStyle: (getStyle: () => unknown) => getStyle(),
  withSpring: (value: number) => value,
}));

/*
 * Rendered with react-test-renderer directly, matching moodFace.test.tsx —
 * @testing-library/react-native 14 needs a `createRoot` test renderer that does
 * not exist for this React/RN pair. `react-native-svg` is stubbed by
 * __mocks__/react-native-svg.js. The Reanimated mock keeps the real Pressable
 * in the tree while applying its styles without the native animation runtime.
 *
 * Assertions go through the rendered HOST tree rather than `findByType`:
 * NativeWind wraps `Pressable`, so the component instance is not findable by
 * the imported type, and `findAllByProps` double-counts every node by matching
 * both the composite element and the host node it produced.
 */

const CELL_PROPS = {
  size: 20,
  emptyColor: '#EAE7E1',
  todayColor: '#1A7F72',
  borderColor: '#E8E6E0',
};

const HAPPY: DayMood = { colorHex: '#22C55E', loggedOrder: 0 };
const CALM: DayMood = { colorHex: '#38BDF8', loggedOrder: 1 };

type HostNode = {
  type: string;
  props: Record<string, any>;
  children: (HostNode | string)[] | null;
};

/** Mount a cell and return its root host node plus the press spy. */
function mountCell(props: Partial<React.ComponentProps<typeof GridCell>>) {
  const onPress = jest.fn();
  let tree: TestRenderer.ReactTestRenderer | undefined;
  TestRenderer.act(() => {
    tree = TestRenderer.create(
      <GridCell
        {...CELL_PROPS}
        moods={[]}
        isFuture={false}
        isToday={false}
        onPress={onPress}
        {...props}
      />,
    );
  });
  return {
    root: tree!.toJSON() as unknown as HostNode,
    onPress,
    unmount: () => TestRenderer.act(() => tree!.unmount()),
  };
}

/**
 * Tap the cell the way a real press arrives: RN's Pressable puts `onClick` on
 * its host View and drops it from the responder chain when disabled.
 */
function press(root: HostNode) {
  TestRenderer.act(() => {
    root.props.onClick?.({});
  });
}

/**
 * Fills of the rendered <Polygon> bands, in order. The svg mock maps every SVG
 * element to a <View> carrying `testID` of the element's name.
 */
function bandFills(root: HostNode): string[] {
  const fills: string[] = [];
  const walk = (node: HostNode | string | null) => {
    if (!node || typeof node === 'string') return;
    if (node.props?.testID === 'Polygon' && typeof node.props.fill === 'string') {
      fills.push(node.props.fill);
    }
    for (const child of node.children ?? []) walk(child);
  };
  walk(root);
  return fills;
}

describe.each([true, false])('GridCell press handling (animatePress=%s)', (animatePress) => {
  it('opens a past day', () => {
    const { root, onPress, unmount } = mountCell({ animatePress, moods: [HAPPY] });

    press(root);

    expect(onPress).toHaveBeenCalledTimes(1);
    unmount();
  });

  it('opens today', () => {
    const { root, onPress, unmount } = mountCell({ animatePress, isToday: true });

    press(root);

    expect(onPress).toHaveBeenCalledTimes(1);
    unmount();
  });

  // B1: the week, month and year grids all render cells past today, and every
  // one of them used to hand the entry sheet a date that cannot have happened
  // yet. The guard lives in GridCell so there is one rule, not three.
  it('is inert on a future day', () => {
    const { root, onPress, unmount } = mountCell({ animatePress, isFuture: true });

    press(root);

    expect(onPress).not.toHaveBeenCalled();
    expect(root.props.accessibilityState).toEqual({ disabled: true });
    // Also refuses the touch responder, so a real drag-and-release cannot
    // sneak past the click path above.
    expect(root.props.onStartShouldSetResponder()).toBe(false);
    unmount();
  });

  it('stays inert on a future day that somehow has moods', () => {
    const { root, onPress, unmount } = mountCell({ animatePress, isFuture: true, moods: [HAPPY, CALM] });

    press(root);

    expect(onPress).not.toHaveBeenCalled();
    unmount();
  });
});

describe('GridCell rendering', () => {
  it('paints a single mood as a plain view, mounting no svg', () => {
    const { root, unmount } = mountCell({ moods: [HAPPY] });

    expect(bandFills(root)).toEqual([]);
    unmount();
  });

  it.each([true, false])('splits a two-mood day in logged order (animatePress=%s)', (animatePress) => {
    const { root, unmount } = mountCell({ animatePress, moods: [HAPPY, CALM] });

    expect(bandFills(root)).toEqual([HAPPY.colorHex, CALM.colorHex]);
    unmount();
  });

  it('caps the split at four bands', () => {
    const many: DayMood[] = ['#111111', '#222222', '#333333', '#444444', '#555555'].map(
      (colorHex, loggedOrder) => ({ colorHex, loggedOrder }),
    );
    const { root, unmount } = mountCell({ moods: many });

    expect(bandFills(root)).toEqual(['#111111', '#222222', '#333333', '#444444']);
    unmount();
  });
});
