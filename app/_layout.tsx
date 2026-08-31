import "react-native-get-random-values";
import { Stack } from 'expo-router';
import { ThemeProvider, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { useAppMigrations } from '../db/migrations';
import { View, Text, AppState } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'nativewind';
import {
  useFonts,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import * as SplashScreen from 'expo-splash-screen';
import * as Notifications from 'expo-notifications';
import * as LocalAuthentication from 'expo-local-authentication';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState, useRef } from 'react';
import { db } from '../db/db';
import { moodDefinitions } from '../db/schema';
import { v4 as uuidv4 } from 'uuid';
import { ToastProvider } from '../components/Toast';
import { LoadingState } from '../components/LoadingState';
import { Button } from '../components/Button';
import { IconSymbol } from '../components/IconSymbol';
import { useThemeColors } from '../lib/theme';
import '../global/global.css';

SplashScreen.preventAutoHideAsync();

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

const DEFAULT_MOODS = [
  { label: 'Amazing', colorHex: '#E05A5A', icon: '🤩' },
  { label: 'Good', colorHex: '#FFC0CB', icon: '🙂' },
  { label: 'Productive', colorHex: '#8A2BE2', icon: '⚡' },
  { label: 'Normal', colorHex: '#90EE90', icon: '😐' },
  { label: 'Calm', colorHex: '#FFA500', icon: '🌿' },
  { label: 'Stressed', colorHex: '#00FFFF', icon: '😣' },
  { label: 'Annoyed', colorHex: '#FFFF00', icon: '😒' },
  { label: 'Tired, Lazy', colorHex: '#ADD8E6', icon: '🥱' },
  { label: 'Sick', colorHex: '#FFDAB9', icon: '🤒' },
  { label: 'Horrible', colorHex: '#36454F', icon: '😞' },
];

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ToastProvider>
          <RootContent />
        </ToastProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function RootContent() {
  const { success, error } = useAppMigrations();
  const { colorScheme } = useColorScheme();
  const colors = useThemeColors();
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const appState = useRef(AppState.currentState);

  const authenticate = async (promptMessage: string) => {
    const result = await LocalAuthentication.authenticateAsync({ promptMessage });
    setIsAuthenticated(result.success);
    return result.success;
  };

  useEffect(() => {
    async function seedAndLock() {
      if (!success) return;
      try {
        const countRes = await db.select().from(moodDefinitions);
        if (countRes.length === 0) {
          await db.transaction(async (tx) => {
            for (let i = 0; i < DEFAULT_MOODS.length; i++) {
              const m = DEFAULT_MOODS[i];
              await tx.insert(moodDefinitions).values({
                id: uuidv4(),
                label: m.label,
                colorHex: m.colorHex,
                icon: m.icon,
                sortOrder: i,
                isDefault: true,
                isArchived: false,
              });
            }
          });
        }
      } catch (e) {
        console.error('Failed to seed db', e);
      }

      const lockVal = await AsyncStorage.getItem('moodpixels_app_lock');
      if (lockVal === 'true') {
        await authenticate('Authenticate to access MoodPixels');
      } else {
        setIsAuthenticated(true);
      }
      setAuthChecked(true);
    }
    seedAndLock();
  }, [success]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', async (nextAppState) => {
      if (appState.current.match(/inactive|background/) && nextAppState === 'active') {
        const lockVal = await AsyncStorage.getItem('moodpixels_app_lock');
        if (lockVal === 'true') {
          setIsAuthenticated(false);
          await authenticate('Authenticate to resume MoodPixels');
        }
      }
      appState.current = nextAppState;
    });
    return () => subscription.remove();
  }, []);

  const ready = success && authChecked && fontsLoaded;

  useEffect(() => {
    if (ready || error) SplashScreen.hideAsync();
  }, [ready, error]);

  const statusBar = <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />;

  if (error) {
    return (
      <View className="flex-1 bg-background items-center justify-center px-8">
        {statusBar}
        <View className="w-14 h-14 rounded-full bg-surfaceAlt items-center justify-center mb-4">
          <IconSymbol name="alert-circle" size={26} color={colors.danger} />
        </View>
        <Text className="text-callout font-semibold text-text text-center">Something went wrong</Text>
        <Text className="mt-1.5 text-footnote text-textMuted text-center">{error.message}</Text>
      </View>
    );
  }

  if (!ready) {
    return (
      <>
        {statusBar}
        <LoadingState />
      </>
    );
  }

  if (!isAuthenticated) {
    return (
      <View className="flex-1 bg-background items-center justify-center px-8">
        {statusBar}
        <View className="w-16 h-16 rounded-full bg-surfaceAlt items-center justify-center mb-5">
          <IconSymbol name="lock" size={28} color={colors.textMuted} />
        </View>
        <Text className="text-title3 font-bold text-text mb-1">App Locked</Text>
        <Text className="text-footnote text-textMuted mb-6 text-center">
          Authenticate to access your moods.
        </Text>
        <Button
          title="Unlock"
          leftIcon="unlock"
          onPress={() => authenticate('Authenticate to access MoodPixels')}
        />
      </View>
    );
  }

  const base = colorScheme === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      background: colors.background,
      card: colors.surface,
      text: colors.text,
      border: colors.border,
      primary: colors.accent,
    },
  };

  return (
    <ThemeProvider value={navTheme}>
      <View className="flex-1 bg-background">
        {statusBar}
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="day/[date]" options={{ presentation: 'modal' }} />
        </Stack>
      </View>
    </ThemeProvider>
  );
}
