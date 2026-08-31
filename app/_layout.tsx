import "react-native-get-random-values";
import { Stack } from 'expo-router';
import { useAppMigrations } from '../db/migrations';
import { Text, View, AppState, TouchableOpacity } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as LocalAuthentication from 'expo-local-authentication';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState, useRef } from 'react';
import { db } from '../db/db';
import { moodDefinitions } from '../db/schema';
import { v4 as uuidv4 } from 'uuid';
import '../global/global.css';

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
  const { success, error } = useAppMigrations();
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

      // Seeding Database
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
         console.error("Failed to seed db", e);
      }

      // App Lock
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
    const subscription = AppState.addEventListener('change', async nextAppState => {
      if (appState.current.match(/inactive|background/) && nextAppState === 'active') {
        const lockVal = await AsyncStorage.getItem('moodpixels_app_lock');
        if (lockVal === 'true') {
           setIsAuthenticated(false); // Require re-auth on foreground
           await authenticate('Authenticate to resume MoodPixels');
        }
      }
      appState.current = nextAppState;
    });

    return () => {
      subscription.remove();
    };
  }, []);


  if (error) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <Text>Migration error: {error.message}</Text>
      </View>
    );
  }

  if (!success || !authChecked) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <Text>Loading...</Text>
      </View>
    );
  }

  if (!isAuthenticated) {
     return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F9F6F0' }}>
        <Text style={{ fontSize: 18, marginBottom: 24 }}>App is Locked.</Text>
        <TouchableOpacity
          onPress={() => authenticate('Authenticate to access MoodPixels')}
          style={{ backgroundColor: '#208AEF', paddingHorizontal: 32, paddingVertical: 12, borderRadius: 12 }}
        >
          <Text style={{ color: 'white', fontSize: 16, fontWeight: '600' }}>Unlock</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="day/[date]" options={{ presentation: 'modal' }} />
      <Stack.Screen name="settings" options={{ headerShown: false }} />
    </Stack>
  );
}