import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { ScreenHeader } from '../../../components/ScreenHeader';
import { Card } from '../../../components/Card';
import { ListRow } from '../../../components/ListRow';

export default function SettingsScreen() {
  const router = useRouter();

  return (
    <ScreenContainer scroll>
      <ScreenHeader title="Settings" />
      <View className="px-screen">
        <Card className="overflow-hidden">
          <ListRow
            icon="droplet"
            label="Moods"
            sublabel="Colors, emojis, labels"
            onPress={() => router.push('/settings/moods')}
          />
          <ListRow
            icon="bell"
            label="Reminder"
            sublabel="Daily notification"
            onPress={() => router.push('/settings/reminder')}
          />
          <ListRow
            icon="database"
            label="Backup & Restore"
            sublabel="Export / import your data"
            onPress={() => router.push('/settings/backup')}
          />
          <ListRow
            icon="lock"
            label="App Lock"
            sublabel="Biometric unlock"
            onPress={() => router.push('/settings/app-lock')}
            last
          />
        </Card>
      </View>
    </ScreenContainer>
  );
}
