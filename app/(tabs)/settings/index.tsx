import { useFocusEffect, useRouter } from 'expo-router';
import Constants from 'expo-constants';
import type { File } from 'expo-file-system';
import * as Application from 'expo-application';
import { findAndroidUpdate, type AndroidUpdate } from '../../../lib/androidUpdate';
import * as Updates from 'expo-updates';
import { useCallback, useRef, useState } from 'react';
import { Linking, Platform, Switch, View } from 'react-native';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { db } from '../../../db/db';
import { dayEntries } from '../../../db/schema';
import { Screen } from '../../../components/Screen';
import { ScreenHeader } from '../../../components/ScreenHeader';
import { AppText } from '../../../components/AppText';
import { Card } from '../../../components/Card';
import { UpdateDialog } from '../../../components/UpdateDialog';
import { ListRow } from '../../../components/ListRow';
import { ProfileCard } from '../../../components/ProfileCard';
import { SectionLabel } from '../../../components/SectionLabel';
import { PressableScale } from '../../../components/PressableScale';
import { useToast } from '../../../components/Toast';
import { MONTH_NAMES, parseDate } from '../../../lib/grid';
import { DEFAULT_DISPLAY_NAME, loadDisplayName } from '../../../lib/profile';
import { useAppearance } from '../../../components/AppearanceProvider';
import { plusPreviewAvailable } from '../../../lib/plusPreview';
import { themePreferenceLabel } from '../../../lib/appearance';
import { loadUpdateAlertsEnabled, saveUpdateAlertsEnabled } from '../../../lib/updateNotifications';

export default function SettingsScreen() {
  const router = useRouter();
  const version = Constants.expoConfig?.version ?? '0.0.0';
  const { preference, avatar } = useAppearance();
  const toast = useToast();
  const [displayName, setDisplayName] = useState(DEFAULT_DISPLAY_NAME);
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  const [update, setUpdate] = useState<'ota' | AndroidUpdate | null>(null);
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [updateActivity, setUpdateActivity] = useState<string | undefined>();
  const [downloadCancelable, setDownloadCancelable] = useState(false);
  const [downloadedApk, setDownloadedApk] = useState<File | undefined>();
  const updateOperation = useRef<AbortController | null>(null);
  const downloadsInApp = Platform.OS === 'android' && Updates.channel === 'preview';
  const showUpdateAlerts = downloadsInApp && Constants.expoConfig?.extra?.previewPushEnabled === true;
  const [updateAlerts, setUpdateAlerts] = useState<boolean | null>(null);
  const [savingUpdateAlerts, setSavingUpdateAlerts] = useState(false);
  const updateAlertsInFlight = useRef(false);

  async function toggleUpdateAlerts(next: boolean) {
    if (updateAlertsInFlight.current) return;
    updateAlertsInFlight.current = true;
    setSavingUpdateAlerts(true);
    try {
      if (await saveUpdateAlertsEnabled(next)) {
        setUpdateAlerts(next);
      } else {
        toast.info('Allow notifications in Android Settings to receive update alerts');
      }
    } catch (error) {
      console.warn('Could not change update alerts', error);
      toast.error('Could not change update alerts');
    } finally {
      updateAlertsInFlight.current = false;
      setSavingUpdateAlerts(false);
    }
  }

  async function applyUpdate() {
    if (!update || updateOperation.current) return;
    const controller = new AbortController();
    updateOperation.current = controller;
    setUpdateError(null);
    try {
      if (update === 'ota') {
        setUpdateActivity('Restarting MoodPixels…');
        await Updates.reloadAsync();
      } else if (downloadsInApp) {
        const { downloadAndroidUpdate, installAndroidUpdate } = await import('../../../lib/installAndroidUpdate');
        if (downloadedApk?.exists) {
          setUpdateActivity('Opening Android installer…');
          await installAndroidUpdate(downloadedApk);
          setUpdate(null);
        } else {
          setUpdateActivity('Downloading update…');
          setDownloadCancelable(true);
          const apk = await downloadAndroidUpdate(update, controller.signal, (progress) => {
            setUpdateActivity(progress === null || progress === 100 ? 'Verifying download…' : `Downloading update… ${progress}%`);
          });
          setDownloadedApk(apk);
        }
      } else {
        await Linking.openURL(update.url);
        setUpdate(null);
      }
    } catch (error) {
      console.warn('Could not apply update', error);
      if (!controller.signal.aborted) {
        setUpdateError(update === 'ota' ? 'Could not restart. Please try again.' : 'Could not download or install the update. Please try again.');
      }
    } finally {
      updateOperation.current = null;
      setDownloadCancelable(false);
      setUpdateActivity(undefined);
    }
  }

  const checkInFlight = useRef(false);
  const checkForUpdates = async () => {
    if (__DEV__ || !Updates.isEnabled) {
      toast.info('Updates are only available in installed builds');
      return;
    }
    if (checkInFlight.current) return;
    checkInFlight.current = true;
    setCheckingUpdate(true);
    setUpdateError(null);
    setDownloadedApk(undefined);
    try {
      let apkCheckFailed = false;
      const channel = Updates.channel;
      if (Platform.OS === 'android' && (channel === 'preview' || channel === 'production')) {
        try {
          const apk = await findAndroidUpdate(channel, Application.applicationId, Application.nativeBuildVersion);
          if (apk) {
            setUpdate(apk);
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
      setUpdate('ota');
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
      if (showUpdateAlerts) {
        loadUpdateAlertsEnabled().then(setUpdateAlerts).catch(() => toast.error('Could not load update alerts'));
      }
    }, [showUpdateAlerts, toast]),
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

        {plusPreviewAvailable && (
          <Card className="mt-8">
            <ListRow
              icon="star"
              label="MoodPixels Plus"
              sublabel="Preview the monthly review and profile styles"
              wrapSublabel
              onPress={() => router.push('/plus')}
              last
            />
          </Card>
        )}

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
            last={!showUpdateAlerts}
          />
          {showUpdateAlerts && (
            <ListRow
              icon="bell"
              label="Update notifications"
              sublabel="Get a notification when a preview update is released"
              wrapSublabel
              showChevron={false}
              trailing={<Switch accessibilityLabel="Update notifications" disabled={savingUpdateAlerts || updateAlerts === null} value={updateAlerts ?? false} onValueChange={toggleUpdateAlerts} />}
              last
            />
          )}
        </Card>

        <AppText variant="caption" color="text-textFaint" className="text-center mt-8">
          Your journal stays on this device. Backups go only where you choose to share them.
        </AppText>
      </View>
      {update && (
        <UpdateDialog
          title={update === 'ota' ? 'Your update is ready' : 'Android update available'}
          message={update === 'ota'
            ? 'Restart MoodPixels to apply the update. Your journal stays on this device.'
            : downloadedApk
              ? 'The download is ready. Confirm the update in the Android installer.'
              : `Install MoodPixels ${update.version} over your current app to keep your journal.`}
          action={update === 'ota' ? 'Restart now' : downloadedApk ? 'Install update' : 'Download APK'}
          busy={updateActivity}
          error={updateError}
          onAction={() => { void applyUpdate(); }}
          onClose={() => setUpdate(null)}
          onCancel={downloadCancelable ? () => updateOperation.current?.abort() : undefined}
        />
      )}
    </Screen>
  );
}
