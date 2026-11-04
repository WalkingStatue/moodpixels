import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useRouter, usePathname, useGlobalSearchParams } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { finishFreshMoodSetup } from '../db/seed';
import { restoreHandoffGate } from '../lib/restoreHandoffGate';
import { hasReachedOnboardingTarget, onboardingTarget } from '../lib/onboardingNavigation';
import { LoadingState } from './LoadingState';
import type { OnboardingDestination } from './OnboardingScreen';
import { useNavigationReady } from '../lib/useNavigationReady';

/** Retain the handoff until the router reports that its destination is visible. */
export function OnboardingHandoff({ destination, date, onHandled, onStart, onNavigationStarted }: { destination: OnboardingDestination; date: string; onHandled: () => void; onStart: () => void; onNavigationStarted?: () => void }) {
  const router = useRouter();
  const navigationReady = useNavigationReady();
  const pathname = usePathname();
  const params = useGlobalSearchParams();
  const [started, setStarted] = useState(false);
  const [retry, setRetry] = useState(0);
  const startedRef = useRef(false);
  const saving = useRef(false);
  const reachedTarget = useRef(false);
  const atTarget = hasReachedOnboardingTarget(destination, date, pathname, params.onboarding);
  useEffect(() => {
    if (!navigationReady || startedRef.current) return;
    startedRef.current = true;
    onStart();
    if (destination === 'backup') restoreHandoffGate.open();
    const go = async () => {
      try {
        if (destination !== 'backup') await finishFreshMoodSetup();
        router.replace(onboardingTarget(destination, date) as Parameters<typeof router.replace>[0]);
        setStarted(true);
        onNavigationStarted?.();
      } catch (error) {
        console.error('Could not prepare fresh mood setup', error);
        startedRef.current = false;
        setTimeout(() => setRetry((value) => value + 1), 2000);
      }
    };
    void go();
  }, [navigationReady, destination, date, onStart, onNavigationStarted, router, retry]);
  useEffect(() => {
    if (!started) return;
    if (atTarget) reachedTarget.current = true;
    if (saving.current) return;
    if (destination === 'backup') {
      // A tab switch can blur the screen without emitting beforeRemove. Keep
      // the root handoff alive and block the destination until setup commits.
      if (!reachedTarget.current || atTarget) return;
    } else if (!reachedTarget.current) return;
    saving.current = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const persist = async () => {
      if (destination === 'backup') {
        await restoreHandoffGate.close();
        await finishFreshMoodSetup();
      }
      await AsyncStorage.setItem('moodpixels_onboarding', 'complete');
    };
    void persist().then(onHandled).catch((error) => {
      console.error('Could not finalize onboarding handoff', error);
      saving.current = false;
      timer = setTimeout(() => setRetry((value) => value + 1), 2000);
    });
    return () => { if (timer) clearTimeout(timer); };
  }, [started, atTarget, destination, onHandled, retry]);
  if (!started || (destination === 'backup' && !atTarget)) {
    return <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }} className="bg-background"><LoadingState /></View>;
  }
  return null;
}
