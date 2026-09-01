import { View } from 'react-native';
import { useRouter } from 'expo-router';
import Constants from 'expo-constants';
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
import { MONTH_NAMES, parseDate } from '../../../lib/grid';

export default function SettingsScreen() {
  const router = useRouter();
  const version = Constants.expoConfig?.version ?? '0.0.0';

  const { data: firstEntry } = useLiveQuery(
    db.select({ date: dayEntries.date }).from(dayEntries).orderBy(dayEntries.date).limit(1),
  );

  // The name is a placeholder for now; the "since" line is real data.
  const since = firstEntry?.[0]?.date;
  const subtitle = since
    ? `Tracking since ${MONTH_NAMES[parseDate(since).getMonth()]} ${parseDate(since).getFullYear()}`
    : 'Your mood journal';

  return (
    <Screen scroll>
      <ScreenHeader title="Settings" />

      <View className="px-screen">
        <ProfileCard name="You" subtitle={subtitle} badge="Local only" emotion="calm" />

        <SectionLabel className="mt-8">Preferences</SectionLabel>
        <Card className="overflow-hidden">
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
            icon="feather"
            label="Face gallery"
            sublabel="All 27 mood faces"
            onPress={() => router.push('/settings/faces')}
            last
          />
        </Card>

        <SectionLabel className="mt-8">Privacy &amp; data</SectionLabel>
        <Card className="overflow-hidden">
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
            last
          />
        </Card>

        <SectionLabel className="mt-8">About</SectionLabel>
        <Card className="overflow-hidden">
          <ListRow
            icon="info"
            label="MoodPixels"
            sublabel={`Version ${version}`}
            showChevron={false}
            last
          />
        </Card>

        <AppText variant="caption" color="text-textFaint" className="text-center mt-8">
          Everything stays on this device. No account, no cloud.
        </AppText>
      </View>
    </Screen>
  );
}
