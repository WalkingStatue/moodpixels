import { useEffect, useState } from 'react';
import { useNavigationContainerRef } from 'expo-router';

/** Startup/onboarding may render before the root Stack has mounted. */
export function useNavigationReady() {
  const navigation = useNavigationContainerRef();
  const [ready, setReady] = useState(() => navigation.isReady());
  useEffect(() => {
    const update = () => setReady(navigation.isReady());
    const unsubscribeReady = navigation.addListener('ready', update);
    const unsubscribeState = navigation.addListener('state', update);
    update(); // Covers readiness between render and listener registration.
    return () => { unsubscribeReady(); unsubscribeState(); };
  }, [navigation]);
  return ready && navigation.isReady();
}
