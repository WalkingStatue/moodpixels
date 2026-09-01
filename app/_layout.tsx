import "react-native-get-random-values";
import { Stack } from 'expo-router';
import { useAppMigrations } from '../db/migrations';
import { View, AppState } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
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
import { syncDefaultMoods } from '../db/seed';
import { ToastProvider } from '../components/Toast';
import { AppText } from '../components/AppText';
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


export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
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
        await syncDefaultMoods();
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
        <View className="w-14 h-14 rounded-full bg-dangerSoft items-center justify-center mb-4">
          <IconSymbol name="alert-circle" size={26} color={colors.danger} />
        </View>
        <AppText variant="callout" className="text-center">
          Something went wrong
        </AppText>
        <AppText variant="footnote" color="text-textMuted" className="mt-1.5 text-center">
          {error.message}
        </AppText>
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
        <View className="w-16 h-16 rounded-full bg-accentSoft items-center justify-center mb-5">
          <IconSymbol name="lock" size={28} color={colors.accent} />
        </View>
        <AppText variant="title3" className="mb-1">
          App Locked
        </AppText>
        <AppText variant="footnote" color="text-textMuted" className="mb-6 text-center">
          Authenticate to access your moods.
        </AppText>
        <Button
          title="Unlock"
          leftIcon="unlock"
          onPress={() => authenticate('Authenticate to access MoodPixels')}
        />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-background">
      {statusBar}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="day/[date]" options={{ presentation: 'modal' }} />
      </Stack>
    </View>
  );
}
