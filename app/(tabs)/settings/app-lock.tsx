import { View, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { useState, useEffect } from 'react';
import * as LocalAuthentication from 'expo-local-authentication';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { ScreenHeader } from '../../../components/ScreenHeader';
import { Card } from '../../../components/Card';
import { ListRow } from '../../../components/ListRow';
import { Toggle } from '../../../components/Toggle';
import { useToast } from '../../../components/Toast';

const APP_LOCK_KEY = 'moodpixels_app_lock';

export default function AppLockScreen() {
  const router = useRouter();
  const toast = useToast();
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

      if (hasHardware && isEnrolled) {
        const result = await LocalAuthentication.authenticateAsync({
          promptMessage: 'Authenticate to enable App Lock',
        });
        if (result.success) {
          setIsLocked(true);
          await AsyncStorage.setItem(APP_LOCK_KEY, 'true');
        }
      } else {
        toast.error('Biometrics not available or not enrolled');
      }
    } else {
      setIsLocked(false);
      await AsyncStorage.setItem(APP_LOCK_KEY, 'false');
    }
  };

  return (
    <ScreenContainer scroll>
      <ScreenHeader title="App Lock" compact onBack={() => router.back()} />
      <View className="px-screen">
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
        <Text className="text-caption text-textMuted mt-3 px-1">
          When enabled, MoodPixels asks for your fingerprint or face to unlock each time you open
          or return to the app.
        </Text>
      </View>
    </ScreenContainer>
  );
}
