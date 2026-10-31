import { View } from 'react-native';
import { useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';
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
import {
  cancelReminder,
  ensureReminderChannel,
  format12h,
  loadReminderSettings,
  saveReminderEnabled,
  scheduleReminder,
  stepHour,
  stepMinute,
  updateReminderTime,
  type ReminderTime,
} from '../../../lib/reminder';

/**
 * A single +/- stepper for one time component.
 *
 * Stacked VERTICALLY — minus above, value, plus below — because three of these
 * side by side in a row could not fit two 36px buttons plus a title-size value
 * on a narrow screen, and the controls overlapped. A column also puts each
 * button on its own line of travel, so a repeated tap cannot drift onto the
 * neighbouring stepper.
 */
function Stepper({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value: string;
  onChange: (delta: number) => void;
  /** Spoken instead of `value`, which is a bare number out of context. */
  hint?: string;
}) {
  const colors = useThemeColors();

  const button = (delta: 1 | -1) => (
    <PressableScale
      onPress={() => onChange(delta)}
      haptic
      activeScale={0.88}
      accessibilityRole="button"
      accessibilityLabel={`${delta > 0 ? 'Increase' : 'Decrease'} ${label.toLowerCase()}`}
      className="w-10 h-10 rounded-full items-center justify-center bg-surfaceAlt"
    >
      <IconSymbol name={delta > 0 ? 'plus' : 'minus'} size={16} color={colors.text} />
    </PressableScale>
  );

  return (
    <View className="items-center flex-1">
      <AppText variant="label" color="text-textMuted">
        {label}
      </AppText>
      <View className="items-center mt-2">
        {button(1)}
        <AppText
          variant="title2"
          className="my-1.5"
          accessibilityLabel={hint ?? `${label} ${value}`}
        >
          {value}
        </AppText>
        {button(-1)}
      </View>
    </View>
  );
}

export default function ReminderScreen() {
  const router = useRouter();
  const toast = useToast();
  const colors = useThemeColors();

  const [enabled, setEnabled] = useState(false);
  const [time, setTime] = useState<ReminderTime>({ hour: 21, minute: 0 });
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    /*
     * Re-read on focus rather than only on mount: reconcileReminder() at launch
     * can turn the setting off when permission was revoked outside the app, and
     * this screen must not keep showing the stale "on".
     */
    loadReminderSettings().then(({ enabled: storedEnabled, time: storedTime }) => {
      setEnabled(storedEnabled);
      setTime(storedTime);
    });
  }, []);

  const toggleEnabled = async (next: boolean) => {
    setBusy(true);
    try {
      if (next) {
        // `granted` covers the provisional-authorization case that a bare
        // `status === 'granted'` check misses on iOS.
        await ensureReminderChannel();
        const { granted } = await Notifications.requestPermissionsAsync();
        if (!granted) {
          toast.error('Notifications are turned off for MoodPixels');
          return;
        }
        await scheduleReminder(time);
        toast.success(`Reminder set for ${format12h(time.hour, time.minute)}`);
      } else {
        await cancelReminder();
        toast.info('Reminder turned off');
      }
      setEnabled(next);
      setDirty(false);
      await saveReminderEnabled(next);
    } catch (e) {
      console.error('Could not update the reminder', e);
      toast.error('Could not update the reminder');
    } finally {
      setBusy(false);
    }
  };

  const applyTime = async () => {
    setBusy(true);
    try {
      const previous = await loadReminderSettings();
      await updateReminderTime(time, previous.time, enabled);
      setDirty(false);
      toast.success(
        enabled ? `Reminder moved to ${format12h(time.hour, time.minute)}` : 'Time saved',
      );
    } catch (e) {
      console.error('Could not save the reminder time', e);
      const saved = await loadReminderSettings().catch(() => null);
      if (saved) { setEnabled(saved.enabled); setTime(saved.time); }
      toast.error('Could not save the time');
    } finally {
      setBusy(false);
    }
  };

  const changeHour = (delta: number) => {
    setTime((t) => ({ ...t, hour: stepHour(t.hour, delta) }));
    setDirty(true);
  };

  const changeMinute = (delta: number) => {
    setTime((t) => ({ ...t, minute: stepMinute(t.minute, delta) }));
    setDirty(true);
  };

  const label = format12h(time.hour, time.minute);

  return (
    <Screen scroll>
      <ScreenHeader title="Reminder" compact onBack={() => router.canGoBack() ? router.back() : router.replace('/')} />

      <View className="px-screen">
        <Card className="items-center px-5 py-6">
          <View className="w-14 h-14 rounded-full bg-accentSoft items-center justify-center mb-3">
            <IconSymbol name="bell" size={24} color={colors.accent} />
          </View>
          <AppText variant="title2">{label}</AppText>
          <AppText variant="footnote" color="text-textMuted" className="text-center mt-1.5">
            A gentle daily nudge to log how your day went, so your grid stays complete.
          </AppText>
        </Card>

        <SectionLabel className="mt-8">Daily reminder</SectionLabel>
        <Card>
          <ListRow
            icon="bell"
            label="Remind me every day"
            sublabel={enabled ? `Scheduled for ${label}` : 'Currently off'}
            showChevron={false}
            trailing={<Toggle value={enabled} onValueChange={toggleEnabled} disabled={busy} />}
            last
          />
        </Card>

        <SectionLabel className="mt-8">Time</SectionLabel>
        <Card className="px-4 py-5">
          <View className="flex-row items-start">
            <Stepper
              label="Hour"
              value={String(time.hour % 12 === 0 ? 12 : time.hour % 12)}
              onChange={changeHour}
            />
            <Stepper
              label="Minute"
              value={String(time.minute).padStart(2, '0')}
              onChange={changeMinute}
            />
            <Stepper
              label="AM / PM"
              value={time.hour < 12 ? 'AM' : 'PM'}
              hint={time.hour < 12 ? 'Morning' : 'Afternoon'}
              onChange={() => changeHour(12)}
            />
          </View>

          <AppText variant="caption" color="text-textFaint" className="text-center mt-3">
            Reminder at {label}
          </AppText>
        </Card>

        {dirty ? (
          <View className="mt-4">
            <Button title="Save time" leftIcon="check" fullWidth loading={busy} onPress={applyTime} />
          </View>
        ) : null}
      </View>
    </Screen>
  );
}
