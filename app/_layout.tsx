import "react-native-get-random-values";
import { Stack, useRouter } from 'expo-router';
import { useAppMigrations } from '../db/migrations';
import { View, AppState } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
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
import { expoDb } from '../db/db';
import { prepareOnboarding } from '../lib/onboarding';
import { restoreHandoffGate } from '../lib/restoreHandoffGate';
import { OnboardingHandoff } from '../components/OnboardingHandoff';
import { parseOnboardingHandoff, createOnboardingChoiceHandler } from '../lib/onboardingNavigation';
import { OnboardingScreen, OnboardingDestination } from '../components/OnboardingScreen';
import { sweepOrphanRows } from '../lib/dbHealth';
import { APP_LOCK_KEY, initializeAppLock, relockDecision } from '../lib/appLock';
import { setAppSwitcherPrivacy } from '../lib/appPrivacy';
import { isUpdateResponse } from '../lib/updateNotifications';
import { isReminderResponse, reconcileReminder, reminderResponseKey } from '../lib/reminder';
import { todayStr } from '../lib/streaks';
import { ToastProvider } from '../components/Toast';
import { AppearanceProvider, ThemeVarsRoot, useAppearance } from '../components/AppearanceProvider';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { AppText } from '../components/AppText';
import { LoadingState } from '../components/LoadingState';
import { Button } from '../components/Button';
import { IconSymbol } from '../components/IconSymbol';
import { useThemeColors, useResolvedScheme } from '../lib/theme';
import { useNavigationReady } from '../lib/useNavigationReady';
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
      {/*
        Outside every provider: a boundary inside them cannot catch an error
        thrown by one, which is exactly the case that white-screens the app.
      */}
      <ErrorBoundary>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        {/*
          AppearanceProvider sits above everything that reads theme colours —
          Toast, the tab bar, every screen — because it is what decides whether
          the dark tokens apply at all.
        */}
        <AppearanceProvider>
          {/*
            ThemeVarsRoot is ABOVE ToastProvider on purpose: the toast renders
            as a sibling of the screens, so tokens scoped further down would
            never reach it.
          */}
          <ThemeVarsRoot>
            <ToastProvider>
              <RootContent />
            </ToastProvider>
          </ThemeVarsRoot>
        </AppearanceProvider>
      </SafeAreaProvider>
      </ErrorBoundary>
    </GestureHandlerRootView>
  );
}

function RootContent() {
  const { success, error } = useAppMigrations();
  const router = useRouter();
  const navigationReady = useNavigationReady();
  // Same authoritative scheme the tokens use, so the status-bar icons cannot
  // end up inverted against the background they sit on.
  const colorScheme = useResolvedScheme();
  // `ready` below waits on appearanceReady: applying a pinned dark theme after
  // first paint is what makes a dark-mode install flash light on cold start.
  const { ready: appearanceReady } = useAppearance();
  const colors = useThemeColors();
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [onboarding, setOnboarding] = useState<string | null>(null);
  const [startupError, setStartupError] = useState(false);
  const handoff = parseOnboardingHandoff(onboarding);
  const chooseOnboarding = useRef(createOnboardingChoiceHandler((value) => AsyncStorage.setItem('moodpixels_onboarding', value))).current;
  const [onboardingError, setOnboardingError] = useState(false);
  const [handoffStarted, setHandoffStarted] = useState(false);
  const appState = useRef(AppState.currentState);
  /**
   * When the app last went to BACKGROUND, or null if it hasn't.
   *
   * Tracked separately from `appState` because `inactive` is not leaving: iOS
   * reports it for the app-switcher preview and for an incoming-call banner,
   * and the biometric prompt itself can pass through it. Only a real background
   * starts the grace window.
   */
  const backgroundedAt = useRef<number | null>(null);
  /** Guards against a second prompt while one is already on screen. */
  const authInFlight = useRef(false);

  const authenticate = async (promptMessage: string) => {
    if (authInFlight.current) return false;
    authInFlight.current = true;
    try {
      await setAppSwitcherPrivacy(true);
      const result = await LocalAuthentication.authenticateAsync({ promptMessage });
      setIsAuthenticated(result.success);
      return result.success;
    } catch (error) {
      console.error('Could not protect or unlock the journal', error);
      setIsAuthenticated(false);
      return false;
    } finally {
      authInFlight.current = false;
    }
  };

  useEffect(() => {
    async function seedAndLock() {
      if (!success) return;
      try {
        const state = await prepareOnboarding({
          readState: () => AsyncStorage.getItem('moodpixels_onboarding'),
          writeState: (value) => AsyncStorage.setItem('moodpixels_onboarding', value),
          hasExistingData: async () => {
            const row = expoDb.getFirstSync<{ found: number }>('SELECT 1 AS found WHERE EXISTS (SELECT 1 FROM mood_definitions) OR EXISTS (SELECT 1 FROM day_entries) OR EXISTS (SELECT 1 FROM restore_state)');
            return !!row || (await AsyncStorage.getItem('moodpixels_seed_version')) !== null;
          },
          seed: syncDefaultMoods,
          reportError: (error) => console.error('Failed to prepare onboarding state or seed db', error),
        });
        setOnboarding(state);
      } catch (e) {
        console.error('Failed to prepare onboarding', e);
        setStartupError(true);
        return;
      }

      // B2 follow-up: installs predating PRAGMA foreign_keys = ON may hold
      // orphan day_entry_moods rows whose mood_id doesn't resolve. They cause
      // days to silently vanish from the grid. Safe to delete unconditionally.
      try {
        const removed = sweepOrphanRows();
        if (removed > 0) console.warn(`Removed ${removed} orphan day_entry_moods row(s)`);
      } catch (e) {
        console.error('Failed to sweep orphan rows', e);
      }

      // The stored reminder flag is a statement of intent; the OS holds the
      // truth, and the two drift (reboot, force-stop, permission revoked in
      // system settings). Reconciling here is what stops the settings screen
      // promising a 9pm nudge that will never arrive.
      try {
        await reconcileReminder();
      } catch (e) {
        console.error('Failed to reconcile the daily reminder', e);
      }

      const authenticated = await initializeAppLock({
        readLock: () => AsyncStorage.getItem(APP_LOCK_KEY),
        authenticate: () => authenticate('Authenticate to access MoodPixels'),
        releasePrivacy: () => setAppSwitcherPrivacy(false),
        reportError: (message, error) => console.warn(message, error),
      });
      setIsAuthenticated(authenticated);
      setAuthChecked(true);
    }
    seedAndLock();
  }, [success]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', async (nextAppState) => {
      const previous = appState.current;
      appState.current = nextAppState;

      if (nextAppState === 'background') {
        backgroundedAt.current = Date.now();
        return;
      }
      if (nextAppState !== 'active' || previous === 'active') return;

      const decision = relockDecision({ backgroundedAt: backgroundedAt.current });
      backgroundedAt.current = null;
      if (decision !== 'relock') return;

      try {
        const lockVal = await AsyncStorage.getItem(APP_LOCK_KEY);
        if (lockVal !== 'true') return;

        setIsAuthenticated(false);
        await authenticate('Authenticate to resume MoodPixels');
      } catch (error) {
        console.error('Could not read App Lock on resume', error);
        setIsAuthenticated(false);
      }
    });
    return () => subscription.remove();
  }, []);

  const ready = success && authChecked && fontsLoaded && appearanceReady && onboarding !== null;

  /*
   * B5: a reminder tap lands on today's entry sheet, which is the whole point
   * of the nudge. `useLastNotificationResponse` covers both a cold start (the
   * app was launched by the tap) and a warm one, so no separate listener and
   * no getLastNotificationResponseAsync race.
   *
   * The date is read HERE rather than stored in the notification's data: the
   * trigger repeats daily, so a date captured at scheduling time would be
   * stale from the second firing onwards.
   *
   * Gated on `ready` and `isAuthenticated` so a tap cannot navigate past the
   * lock screen or race the router's first mount.
   */
  const lastResponse = Notifications.useLastNotificationResponse();
  const handledResponse = useRef<string | null>(null);

  useEffect(() => {
    if (!ready || !navigationReady || !isAuthenticated || onboarding !== 'complete' || !lastResponse) return;
    const isUpdate = isUpdateResponse(lastResponse);
    if (!isUpdate && !isReminderResponse(lastResponse)) return;

    const responseKey = reminderResponseKey(lastResponse);
    if (handledResponse.current === responseKey) return;
    handledResponse.current = responseKey;

    if (isUpdate) router.navigate('/(tabs)/settings');
    else router.push(`/day/${todayStr()}`);
  }, [ready, navigationReady, isAuthenticated, onboarding, lastResponse, router]);


  useEffect(() => {
    if (ready || error || startupError) SplashScreen.hideAsync();
  }, [ready, error, startupError]);

  const statusBar = <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />;

  if (error || startupError) {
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
          {error?.message ?? 'Could not prepare your journal. Please restart the app.'}
        </AppText>
      </View>
    );
  }

  if (!ready) {
    return (
      <View className="flex-1 bg-background">
        {statusBar}
        <LoadingState />
      </View>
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

  if (onboarding === 'pending') {
    const finish = async (target: OnboardingDestination) => {
      try {
        const state = await chooseOnboarding(target, todayStr());
        if (!state) return;
        setOnboardingError(false);
        // An explicit choice wins over a notification received during onboarding.
        if (lastResponse && isReminderResponse(lastResponse)) {
          handledResponse.current = reminderResponseKey(lastResponse);
        }
        setOnboarding(state);
      } catch (e) {
        console.error('Could not save onboarding choice', e);
        setOnboardingError(true);
      }
    };
    return <View className="flex-1 bg-background">{statusBar}<OnboardingScreen onComplete={finish} />{onboardingError && <AppText className="text-center">Could not save your choice. Please try again.</AppText>}</View>;
  }

  return (
    <View className="flex-1 bg-background">
      {statusBar}
      <View style={{ flex: 1 }} pointerEvents={handoff && !handoffStarted ? 'none' : 'auto'} accessibilityElementsHidden={!!handoff && !handoffStarted} importantForAccessibility={handoff && !handoffStarted ? 'no-hide-descendants' : 'auto'}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="day/[date]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="notes" options={{ presentation: 'modal' }} />
      </Stack>
      </View>
      {handoff && <OnboardingHandoff onNavigationStarted={() => setHandoffStarted(true)} destination={handoff.destination} date={handoff.date} onHandled={() => { restoreHandoffGate.disable(); setOnboarding('complete'); }} onStart={() => {
        if (lastResponse && isReminderResponse(lastResponse)) handledResponse.current = reminderResponseKey(lastResponse);
      }} />}
    </View>
  );
}
