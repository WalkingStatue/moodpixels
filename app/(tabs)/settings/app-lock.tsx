import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useState, useEffect } from 'react';
import * as LocalAuthentication from 'expo-local-authentication';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Screen } from '../../../components/Screen';
import { ScreenHeader } from '../../../components/ScreenHeader';
import { AppText } from '../../../components/AppText';
import { Card } from '../../../components/Card';
import { ListRow } from '../../../components/ListRow';
import { Toggle } from '../../../components/Toggle';
import { SectionLabel } from '../../../components/SectionLabel';
import { IconSymbol } from '../../../components/IconSymbol';
import { useToast } from '../../../components/Toast';
import { useThemeColors } from '../../../lib/theme';
import { APP_LOCK_KEY, LOCK_GRACE_MS } from '../../../lib/appLock';

export default function AppLockScreen() {
  const router = useRouter();
  const toast = useToast();
  const colors = useThemeColors();
  const [isLocked, setIsLocked] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(APP_LOCK_KEY).then((val) => {
      if (val === 'true') setIsLocked(true);
    });
  }, []);

  const toggleLock = async (value: boolean) => {
    if (value) {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();

      if (!hasHardware || !isEnrolled) {
        toast.error('No biometrics enrolled on this device');
        return;
      }

      // Prove the user can pass the check BEFORE turning the lock on, so nobody
      // can lock themselves out of their own entries.
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Authenticate to enable App Lock',
      });
      if (!result.success) return;

      setIsLocked(true);
      await AsyncStorage.setItem(APP_LOCK_KEY, 'true');
      toast.success('App lock enabled');
    } else {
      setIsLocked(false);
      await AsyncStorage.setItem(APP_LOCK_KEY, 'false');
      toast.info('App lock disabled');
    }
  };

  return (
    <Screen scroll>
      <ScreenHeader title="App lock" compact onBack={() => router.back()} />

      <View className="px-screen">
        <Card className="items-center px-5 py-6">
          <View className="w-14 h-14 rounded-full bg-accentSoft items-center justify-center mb-3">
            <IconSymbol name={isLocked ? 'lock' : 'unlock'} size={24} color={colors.accent} />
          </View>
          <AppText variant="title3">{isLocked ? 'Your moods are locked' : 'Your moods are open'}</AppText>
          <AppText variant="footnote" color="text-textMuted" className="text-center mt-1.5">
            When enabled, MoodPixels asks for your fingerprint or face each time you open the app, or
            return to it after {Math.round(LOCK_GRACE_MS / 1000)} seconds away.
          </AppText>
        </Card>

        <SectionLabel className="mt-8">Security</SectionLabel>
        <Card className="overflow-hidden">
          <ListRow
            icon="lock"
            label="Require authentication"
            sublabel="Ask for biometrics on open"
            showChevron={false}
            trailing={<Toggle value={isLocked} onValueChange={toggleLock} />}
            last
          />
        </Card>

        <AppText variant="caption" color="text-textFaint" className="mt-4 px-1">
          MoodPixels has no account and no cloud copy — this lock protects the data on this device
          only. A device backup can still contain it.
        </AppText>
      </View>
    </Screen>
  );
}
