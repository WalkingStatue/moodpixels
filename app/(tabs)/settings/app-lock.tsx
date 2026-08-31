import { View, Text, Switch, AppState } from 'react-native';
import { useState, useEffect } from 'react';
import * as LocalAuthentication from 'expo-local-authentication';
import AsyncStorage from '@react-native-async-storage/async-storage';

const APP_LOCK_KEY = 'moodpixels_app_lock';

export default function AppLockScreen() {
  const [isLocked, setIsLocked] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(APP_LOCK_KEY).then(val => {
      if (val === 'true') {
        setIsLocked(true);
      }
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
        alert("Biometrics not available or not enrolled.");
      }
    } else {
      setIsLocked(false);
      await AsyncStorage.setItem(APP_LOCK_KEY, 'false');
    }
  };

  return (
    <View className="flex-1 items-center justify-center bg-cream dark:bg-navy p-4">
      <Text className="text-xl text-black dark:text-white mb-4">App Lock</Text>
      <View className="flex-row items-center justify-between w-full max-w-xs bg-white dark:bg-gray-800 p-4 rounded-xl">
        <Text className="text-black dark:text-white">Require authentication</Text>
        <Switch value={isLocked} onValueChange={toggleLock} />
      </View>
    </View>
  );
}