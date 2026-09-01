import { ScrollView, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Tab bar height, excluding the bottom safe-area inset it pads itself.
 * See app/(tabs)/_layout.tsx.
 */
export const TAB_BAR_HEIGHT = 62;

/**
 * Breathing room at the end of scrolling content on a tab screen.
 *
 * The tab bar is laid out in flow (NOT absolutely positioned), so it already
 * occupies its own space and content does not need to clear its height — only
 * a little air below the last item.
 */
export const CONTENT_BOTTOM_PADDING = 24;

/** Minimum visual gap above/below content, even on a device with no inset. */
const MIN_TOP = 12;
const MIN_BOTTOM = 16;

type Edge = 'top' | 'bottom';

type Props = {
  children: React.ReactNode;
  /** Render content inside a ScrollView. */
  scroll?: boolean;
  /** Which safe-area edges to pad (default: top only — the tab bar owns the bottom). */
  edges?: Edge[];
  className?: string;
  contentClassName?: string;
};

/**
 * Standard screen wrapper.
 *
 * Safe area is handled BELT AND BRACES, because each half fixes a different bug:
 *
 *  - JS insets (`useSafeAreaInsets`) are seeded from `initialWindowMetrics` in
 *    app/_layout.tsx, so they are correct on the FIRST frame. Without them the
 *    native view measures a frame late and the header visibly jumps down as a
 *    pushed screen appears.
 *  - The native `maximum` edge mode resolves each edge to
 *    `max(systemInset, ourPadding)` on the native side. That covers the case
 *    JS gets wrong: inside a react-native-screens modal Android can report a JS
 *    inset of 0 while content still draws under the system bars.
 *
 * They compose without double-counting: our padding is already at least the
 * inset, so `max()` returns the same number — except in the modal, where the
 * native side wins.
 */
export function Screen({
  children,
  scroll = false,
  edges = ['top'],
  className = '',
  contentClassName = '',
}: Props) {
  const insets = useSafeAreaInsets();
  const padTop = edges.includes('top');
  const padBottom = edges.includes('bottom');

  const body = scroll ? (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: CONTENT_BOTTOM_PADDING }}
      className={contentClassName}
    >
      {children}
    </ScrollView>
  ) : (
    <View className={`flex-1 ${contentClassName}`}>{children}</View>
  );

  return (
    <SafeAreaView
      edges={{
        top: padTop ? 'maximum' : 'off',
        bottom: padBottom ? 'maximum' : 'off',
        left: 'off',
        right: 'off',
      }}
      style={{
        flex: 1,
        paddingTop: padTop ? Math.max(MIN_TOP, insets.top) : 0,
        paddingBottom: padBottom ? Math.max(MIN_BOTTOM, insets.bottom) : 0,
      }}
      className={`bg-background ${className}`}
    >
      {body}
    </SafeAreaView>
  );
}
