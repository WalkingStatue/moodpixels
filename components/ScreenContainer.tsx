import { View, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Edge = 'top' | 'bottom';

type Props = {
  children: React.ReactNode;
  /** Render content in a ScrollView. */
  scroll?: boolean;
  /** Which safe-area edges to pad (default top only; tab bar handles bottom). */
  edges?: Edge[];
  className?: string;
  contentClassName?: string;
};

/**
 * Standard screen wrapper: themed background + safe-area padding via insets,
 * replacing the ad-hoc mt-8/mt-4 hacks scattered across screens.
 */
export function ScreenContainer({
  children,
  scroll = false,
  edges = ['top'],
  className = '',
  contentClassName = '',
}: Props) {
  const insets = useSafeAreaInsets();
  const padding = {
    paddingTop: edges.includes('top') ? insets.top : 0,
    paddingBottom: edges.includes('bottom') ? insets.bottom : 0,
  };

  if (scroll) {
    return (
      <View className={`flex-1 bg-background ${className}`} style={{ paddingTop: padding.paddingTop }}>
        <ScrollView
          contentContainerStyle={{ paddingBottom: padding.paddingBottom }}
          showsVerticalScrollIndicator={false}
          className={contentClassName}
        >
          {children}
        </ScrollView>
      </View>
    );
  }

  return (
    <View className={`flex-1 bg-background ${className}`} style={padding}>
      {children}
    </View>
  );
}
