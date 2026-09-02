import { View } from 'react-native';
import { useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Screen } from '../../../components/Screen';
import { ScreenHeader } from '../../../components/ScreenHeader';
import { AppText } from '../../../components/AppText';
import { Card } from '../../../components/Card';
import { Button } from '../../../components/Button';
import { ListRow } from '../../../components/ListRow';
import { Toggle } from '../../../components/Toggle';
import { SectionLabel } from '../../../components/SectionLabel';
import { PressableScale } from '../../../components/PressableScale';
import { IconSymbol } from '../../../components/IconSymbol';
import { useToast } from '../../../components/Toast';
import { useThemeColors } from '../../../lib/theme';

const ENABLED_KEY = 'moodpixels_reminder_enabled';
const TIME_KEY = 'moodpixels_reminder_time';
const DEFAULT_HOUR = 21;
const DEFAULT_MINUTE = 0;
/** Minute granularity of the stepper. */
const MINUTE_STEP = 15;

function format12h(hour: number, minute: number): string {
  const suffix = hour < 12 ? 'AM' : 'PM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12}:${String(minute).padStart(2, '0')} ${suffix}`;
}

/** Round-trip a stored "HH:MM" string. */
function parseTime(value: string | null): [number, number] {
  if (!value) return [DEFAULT_HOUR, DEFAULT_MINUTE];
  const [h, m] = value.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return [DEFAULT_HOUR, DEFAULT_MINUTE];
  return [h, m];
}

/** A single +/- stepper for one time component. */
function Stepper({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (delta: number) => void;
}) {
  const colors = useThemeColors();
  return (
    <View className="items-center flex-1">
      <AppText variant="label" color="text-textMuted">
        {label}
      </AppText>
      <View className="flex-row items-center mt-2">
        <PressableScale
          onPress={() => onChange(-1)}
          haptic
          activeScale={0.88}
          className="w-9 h-9 rounded-full items-center justify-center bg-surfaceAlt"
        >
          <IconSymbol name="minus" size={16} color={colors.text} />
        </PressableScale>
        <AppText variant="title2" className="mx-4">
          {value}
        </AppText>
        <PressableScale
          onPress={() => onChange(1)}
          haptic
          activeScale={0.88}
          className="w-9 h-9 rounded-full items-center justify-center bg-surfaceAlt"
        >
          <IconSymbol name="plus" size={16} color={colors.text} />
        </PressableScale>
      </View>
    </View>
  );
}

export default function ReminderScreen() {
  const router = useRouter();
  const toast = useToast();
  const colors = useThemeColors();

  const [enabled, setEnabled] = useState(false);
  const [hour, setHour] = useState(DEFAULT_HOUR);
  const [minute, setMinute] = useState(DEFAULT_MINUTE);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    async function load() {
      const [storedEnabled, storedTime] = await Promise.all([
        AsyncStorage.getItem(ENABLED_KEY),
        AsyncStorage.getItem(TIME_KEY),
      ]);
      const [h, m] = parseTime(storedTime);
      setEnabled(storedEnabled === 'true');
      setHour(h);
      setMinute(m);
    }
    load();
  }, []);

  /** Cancel first so repeated saves never stack duplicate notifications. */
  const schedule = async (h: number, m: number) => {
    await Notifications.cancelAllScheduledNotificationsAsync();
    await Notifications.scheduleNotificationAsync({
      content: { title: 'How was your day?', body: 'Tap to log your mood for today.' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: h, minute: m },
    });
  };

  const toggleEnabled = async (next: boolean) => {
    if (next) {
      const { granted } = await Notifications.requestPermissionsAsync();
      if (!granted) {
        toast.error('Notifications are turned off for MoodPixels');
        return;
      }
      await schedule(hour, minute);
      toast.success(`Reminder set for ${format12h(hour, minute)}`);
    } else {
      await Notifications.cancelAllScheduledNotificationsAsync();
      toast.info('Reminder turned off');
    }
    setEnabled(next);
    setDirty(false);
    await AsyncStorage.setItem(ENABLED_KEY, String(next));
  };

  const applyTime = async () => {
    await AsyncStorage.setItem(TIME_KEY, `${hour}:${minute}`);
    if (enabled) await schedule(hour, minute);
    setDirty(false);
    toast.success(enabled ? `Reminder moved to ${format12h(hour, minute)}` : 'Time saved');
  };

  const stepHour = (delta: number) => {
    setHour((h) => (h + delta + 24) % 24);
    setDirty(true);
  };

  const stepMinute = (delta: number) => {
    setMinute((m) => (m + delta * MINUTE_STEP + 60) % 60);
    setDirty(true);
  };

  return (
    <Screen scroll>
      <ScreenHeader title="Reminder" compact onBack={() => router.back()} />

      <View className="px-screen">
        <Card className="items-center px-5 py-6">
          <View className="w-14 h-14 rounded-full bg-accentSoft items-center justify-center mb-3">
            <IconSymbol name="bell" size={24} color={colors.accent} />
          </View>
          <AppText variant="title2">{format12h(hour, minute)}</AppText>
          <AppText variant="footnote" color="text-textMuted" className="text-center mt-1.5">
            A gentle daily nudge to log how your day went, so your grid stays complete.
          </AppText>
        </Card>

        <SectionLabel className="mt-8">Daily reminder</SectionLabel>
        <Card className="overflow-hidden">
          <ListRow
            icon="bell"
            label="Remind me every day"
            sublabel={enabled ? `Scheduled for ${format12h(hour, minute)}` : 'Currently off'}
            showChevron={false}
            trailing={<Toggle value={enabled} onValueChange={toggleEnabled} />}
            last
          />
        </Card>

        <SectionLabel className="mt-8">Time</SectionLabel>
        <Card className="px-4 py-5">
          <View className="flex-row">
            <Stepper label="Hour" value={String(hour % 12 === 0 ? 12 : hour % 12)} onChange={stepHour} />
            <Stepper label="Minute" value={String(minute).padStart(2, '0')} onChange={stepMinute} />
            <Stepper label="AM / PM" value={hour < 12 ? 'AM' : 'PM'} onChange={() => stepHour(12)} />
          </View>
        </Card>

        {dirty ? (
          <View className="mt-4">
            <Button title="Save time" leftIcon="check" fullWidth onPress={applyTime} />
          </View>
        ) : null}
      </View>
    </Screen>
  );
}
