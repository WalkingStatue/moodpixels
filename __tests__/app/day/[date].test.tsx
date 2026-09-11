import React from 'react';
import TestRenderer from 'react-test-renderer';
import * as Haptics from 'expo-haptics';
import DayDetailScreen from '../../../app/day/[date]';
import { ToastProvider } from '../../../components/Toast';
import { SafeAreaProvider } from 'react-native-safe-area-context';

// Mock the dependencies
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ date: '2023-10-25' }),
  useRouter: () => ({ back: jest.fn() }),
}));

jest.mock('drizzle-orm/expo-sqlite', () => ({
  useLiveQuery: () => ({
    data: [
      { id: '1', label: 'Happy', emotion: 'happy', icon: '😀', colorHex: '#FFFF00' },
      { id: '2', label: 'Sad', emotion: 'sad', icon: '😢', colorHex: '#0000FF' },
    ],
  }),
}));

jest.mock('../../../db/db', () => ({
  db: {
    select: jest.fn().mockReturnThis(),
    from: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    get: jest.fn().mockResolvedValue(null),
  },
}));

// Mock expo-haptics using the mock we created
jest.mock('expo-haptics');

// We also need to mock react-native-reanimated to avoid worklet issues in jest
jest.mock('react-native-reanimated', () => {
  return {
    __esModule: true,
    default: {
      call: () => {},
    },
    useAnimatedStyle: () => ({}),
    useSharedValue: (val: any) => ({ value: val }),
    withSpring: (val: any) => val,
    Animated: {
      View: 'View'
    }
  };
});

// Since we mock react-native-reanimated loosely, we need to mock Animated.View in components that use it if TestRenderer fails
jest.mock('../../../components/PressableScale', () => {
  const { Pressable } = require('react-native');
  return {
    PressableScale: (props: any) => <Pressable {...props} testID={props.testID} onPress={props.onPress} />
  };
});


describe('DayDetailScreen toggleMood', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('triggers haptic feedback when a mood is toggled', () => {
    let tree: any;
    const initialMetrics = {
      frame: { x: 0, y: 0, width: 320, height: 640 },
      insets: { top: 0, left: 0, right: 0, bottom: 0 },
    };

    TestRenderer.act(() => {
      tree = TestRenderer.create(
        <SafeAreaProvider initialMetrics={initialMetrics}>
          <ToastProvider>
            <DayDetailScreen />
          </ToastProvider>
        </SafeAreaProvider>
      );
    });

    const root = tree.root;
    // Find MoodPill by label prop
    const happyMood = root.findByProps({ label: 'Happy' });

    // Press the mood pill
    TestRenderer.act(() => {
      happyMood.props.onPress();
    });

    // Check that haptics was called
    expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Light);
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);

    TestRenderer.act(() => {
      tree.unmount();
    });
  });
});
