import Constants from 'expo-constants';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '../../../components/Screen';
import { ScreenHeader } from '../../../components/ScreenHeader';
import { Card } from '../../../components/Card';
import { AppText } from '../../../components/AppText';
import { SectionLabel } from '../../../components/SectionLabel';

export default function PrivacyScreen() {
  const router = useRouter();
  const version = Constants.expoConfig?.version ?? 'Unknown';

  return (
    <Screen scroll>
      <ScreenHeader title="Privacy & support" compact onBack={() => router.back()} />
      <View className="px-screen">
        <SectionLabel className="mt-6">Your journal</SectionLabel>
        <Card className="px-4 py-4">
          <AppText variant="callout">Stored on this device</AppText>
          <AppText variant="caption" color="text-textMuted" className="mt-1.5">
            Mood entries, notes, and settings are stored locally. MoodPixels does not use accounts
            or a cloud journal service.
          </AppText>
        </Card>

        <SectionLabel className="mt-6">Backups</SectionLabel>
        <Card className="px-4 py-4">
          <AppText variant="callout">You choose where exports go</AppText>
          <AppText variant="caption" color="text-textMuted" className="mt-1.5">
            A backup is only shared when you choose a destination in the system share sheet. An
            encrypted backup can be opened only with its passphrase, which MoodPixels never stores.
          </AppText>
        </Card>

        <SectionLabel className="mt-6">Updates and support</SectionLabel>
        <Card className="px-4 py-4">
          <AppText variant="callout">Network use is limited to app updates</AppText>
          <AppText variant="caption" color="text-textMuted" className="mt-1.5">
            Installed builds can check for and download app updates. No mood entries or notes are
            included in update requests. Version {version}.
          </AppText>
        </Card>
      </View>
    </Screen>
  );
}
