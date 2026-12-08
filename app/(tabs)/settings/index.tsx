import { useFocusEffect, useRouter } from 'expo-router';
import Constants from 'expo-constants';
import * as Application from 'expo-application';
import { findAndroidUpdate } from '../../../lib/androidUpdate';
import * as Updates from 'expo-updates';
import { useCallback, useRef, useState } from 'react';
import { Alert, Linking, Platform, View } from 'react-native';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { db } from '../../../db/db';
import { dayEntries } from '../../../db/schema';
import { Screen } from '../../../components/Screen';
import { ScreenHeader } from '../../../components/ScreenHeader';
import { AppText } from '../../../components/AppText';
import { Card } from '../../../components/Card';
import { ListRow } from '../../../components/ListRow';
import { ProfileCard } from '../../../components/ProfileCard';
import { SectionLabel } from '../../../components/SectionLabel';
import { PressableScale } from '../../../components/PressableScale';
import { useToast } from '../../../components/Toast';
import { MONTH_NAMES, parseDate } from '../../../lib/grid';
import { DEFAULT_DISPLAY_NAME, loadDisplayName } from '../../../lib/profile';
import { useAppearance } from '../../../components/AppearanceProvider';
import { themePreferenceLabel } from '../../../lib/appearance';

export default function SettingsScreen() {
  const router = useRouter();
  const version = Constants.expoConfig?.version ?? '0.0.0';
  const { preference, avatar } = useAppearance();
  const toast = useToast();
  const [displayName, setDisplayName] = useState(DEFAULT_DISPLAY_NAME);
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  const checkInFlight = useRef(false);
  const checkForUpdates = async () => {
    if (__DEV__ || !Updates.isEnabled) {
      toast.info('Updates are only available in installed builds');
      return;
    }
    if (checkInFlight.current) return;
    checkInFlight.current = true;
    setCheckingUpdate(true);
    try {
      let apkCheckFailed = false;
      const channel = Updates.channel;
      if (Platform.OS === 'android' && (channel === 'preview' || channel === 'production')) {
        try {
          const apk = await findAndroidUpdate(channel, Application.applicationId, Application.nativeBuildVersion);
          if (apk) {
            Alert.alert('Android update available', `Download MoodPixels ${apk.version} and install it over your current app to keep your journal.`, [
              { text: 'Later', style: 'cancel' },
              { text: 'Download APK', onPress: () => Linking.openURL(apk.url).catch(() => toast.error('Could not open the APK download')) },
            ]);
            return;
          }
        } catch (error) {
          console.warn('APK update check failed', error);
          apkCheckFailed = true;
        }
      }
      const ota = await Updates.checkForUpdateAsync();
      if (!ota.isAvailable && !ota.isRollBackToEmbedded) {
        if (apkCheckFailed) toast.info('No OTA update. Could not check for an Android update.');
        else toast.success('You are up to date');
        return;
      }
      await Updates.fetchUpdateAsync();
      Alert.alert(
        'Update ready',
        'MoodPixels needs to restart to finish updating. Your data is untouched.',
        [
          { text: 'Later', style: 'cancel' },
          { text: 'Restart', onPress: () => Updates.reloadAsync() },
        ],
      );
    } catch (e) {
      console.error('Update check failed', e);
      toast.error('Could not check for updates');
    } finally {
      checkInFlight.current = false;
      setCheckingUpdate(false);
    }
  };

  // Re-read the NAME on focus: it is edited on a pushed screen and this one
  // stays mounted underneath. The face needs no such handling — it comes from
  // the appearance context, which updates the moment it is picked.
  useFocusEffect(
    useCallback(() => {
      loadDisplayName().then(setDisplayName);
    }, []),
  );

  const { data: firstEntry } = useLiveQuery(
    db.select({ date: dayEntries.date }).from(dayEntries).orderBy(dayEntries.date).limit(1),
  );

  const since = firstEntry?.[0]?.date;
  const subtitle = since
    ? `Tracking since ${MONTH_NAMES[parseDate(since).getMonth()]} ${parseDate(since).getFullYear()}`
    : 'Your mood journal';

  return (
    <Screen scroll>
      <ScreenHeader title="Settings" />

      <View className="px-screen">
        <PressableScale
          onPress={() => router.push('/settings/profile')}
          haptic
          activeScale={0.99}
          accessibilityRole="button"
          accessibilityLabel={`Edit your profile, currently ${displayName}`}
        >
          <ProfileCard name={displayName} subtitle={subtitle} badge="Local only" emotion={avatar} />
        </PressableScale>

        <SectionLabel className="mt-8">Preferences</SectionLabel>
        <Card>
          <ListRow
            icon="smile"
            label="Manage moods"
            sublabel="Faces, colors and labels"
            onPress={() => router.push('/settings/moods')}
          />
          <ListRow
            icon="bell"
            label="Reminder"
            sublabel="Daily nudge to log your day"
            onPress={() => router.push('/settings/reminder')}
          />
          <ListRow
            icon="sliders"
            label="Appearance"
            sublabel={themePreferenceLabel(preference)}
            onPress={() => router.push('/settings/appearance')}
          />
          <ListRow
            icon="feather"
            label="Face gallery"
            sublabel="All 27 mood faces"
            onPress={() => router.push('/settings/faces')}
            last
          />
        </Card>

        <SectionLabel className="mt-8">Privacy &amp; data</SectionLabel>
        <Card>
          <ListRow
            icon="database"
            label="Backup &amp; restore"
            sublabel="Export or import your data"
            onPress={() => router.push('/settings/backup')}
          />
          <ListRow
            icon="lock"
            label="App lock"
            sublabel="Require biometrics to open"
            onPress={() => router.push('/settings/app-lock')}
          />
          <ListRow
            icon="shield"
            label="Privacy & support"
            sublabel="How MoodPixels handles your data"
            onPress={() => router.push('/settings/privacy' as never)}
            last
          />
        </Card>

        <SectionLabel className="mt-8">About</SectionLabel>
        <Card>
          <ListRow
            icon="info"
            label="MoodPixels"
            sublabel={`Version ${version}`}
            showChevron={false}
          />
          <ListRow
            icon="download-cloud"
            label={checkingUpdate ? 'Checking…' : 'Check for updates'}
            sublabel={Platform.OS === 'android' && (Updates.channel === 'preview' || Updates.channel === 'production')
              ? 'Check for app downloads and over-the-air updates'
              : 'Check for over-the-air updates'}
            wrapSublabel
            onPress={checkingUpdate ? undefined : checkForUpdates}
            showChevron={!checkingUpdate}
            last
          />
        </Card>

        <AppText variant="caption" color="text-textFaint" className="text-center mt-8">
          Your journal stays on this device. Backups go only where you choose to share them.
        </AppText>
      </View>
    </Screen>
  );
}
