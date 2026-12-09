import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconSymbol } from '../../components/IconSymbol';
import { TAB_BAR_HEIGHT } from '../../components/Screen';
import { useThemeColors } from '../../lib/theme';

export default function TabLayout() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.background },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          // Laid out in FLOW, not absolutely positioned: an absolute bar has to
          // be cleared by every screen's padding, and any mismatch pushes its
          // labels off the bottom of the display.
          backgroundColor: colors.background,
          borderTopWidth: 1,
          borderTopColor: colors.borderStrong,
          height: TAB_BAR_HEIGHT + insets.bottom,
          paddingBottom: insets.bottom + 8,
          paddingTop: 8,
          elevation: 0,
        },
        tabBarActiveBackgroundColor: colors.accentSoft,
        tabBarLabelStyle: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
        tabBarItemStyle: { paddingVertical: 2, marginHorizontal: 4, borderRadius: 10 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Grid',
          tabBarIcon: ({ color, size }) => <IconSymbol name="grid" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="stats"
        options={{
          title: 'Insights',
          tabBarIcon: ({ color, size }) => <IconSymbol name="bar-chart-2" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ color, size }) => <IconSymbol name="settings" size={size} color={color} />,
        }}
      />
    </Tabs>
  );
}
