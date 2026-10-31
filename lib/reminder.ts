import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

/**
 * The daily reminder: storage, formatting, scheduling, and the launch-time
 * reconciliation that keeps the toggle honest.
 *
 * Two problems shaped this module:
 *
 *  - The stored `enabled` flag was treated as the truth forever. If the OS
 *    dropped the schedule (a reboot on some Android OEMs, a force-stop, an app
 *    update) or the user revoked notification permission in system settings,
 *    the screen still read "Scheduled for 9:00 PM" and nothing ever fired.
 *    `reconcileReminder()` re-checks both on launch.
 *  - Scheduling used `cancelAllScheduledNotificationsAsync()`, which is only
 *    correct while the reminder is the app's *only* notification. Everything
 *    here is keyed on one stable identifier instead.
 */

export const ENABLED_KEY = 'moodpixels_reminder_enabled';
export const TIME_KEY = 'moodpixels_reminder_time';

/** Stable identifier, so scheduling replaces rather than stacks. */
export const REMINDER_ID = 'moodpixels-daily-reminder';
export const REMINDER_CHANNEL_ID = 'moodpixels-daily-reminders';

export const DEFAULT_HOUR = 21;
export const DEFAULT_MINUTE = 0;

/** Minute granularity of the time stepper. */
export const MINUTE_STEP = 15;

export type ReminderTime = { hour: number; minute: number };

export const DEFAULT_TIME: ReminderTime = { hour: DEFAULT_HOUR, minute: DEFAULT_MINUTE };

// ─── Pure helpers ───────────────────────────────────────────────────────────

/** "9:00 PM" for a 24-hour hour/minute pair. */
export function format12h(hour: number, minute: number): string {
  const suffix = hour < 12 ? 'AM' : 'PM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12}:${String(minute).padStart(2, '0')} ${suffix}`;
}

/** Zero-padded "HH:MM" for storage. */
export function serializeTime({ hour, minute }: ReminderTime): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

/**
 * Read back a stored time, falling back to the default for anything
 * unparseable or out of range. Older builds wrote unpadded values like "9:0",
 * which parse fine here.
 */
export function parseTime(value: string | null | undefined): ReminderTime {
  if (!value) return DEFAULT_TIME;
  const [rawHour, rawMinute] = value.split(':');
  const hour = Number(rawHour);
  const minute = Number(rawMinute);
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) return DEFAULT_TIME;
  if (!Number.isInteger(minute) || minute < 0 || minute > 59) return DEFAULT_TIME;
  return { hour, minute };
}

/** Wrap an hour by `delta`, staying in 0-23. */
export function stepHour(hour: number, delta: number): number {
  return (hour + delta + 24) % 24;
}

/** Wrap a minute by `delta` steps of `MINUTE_STEP`, staying in 0-59. */
export function stepMinute(minute: number, delta: number): number {
  return (minute + delta * MINUTE_STEP + 60) % 60;
}

// ─── Storage ────────────────────────────────────────────────────────────────

export async function loadReminderSettings(): Promise<{ enabled: boolean; time: ReminderTime }> {
  const [enabled, time] = await Promise.all([
    AsyncStorage.getItem(ENABLED_KEY),
    AsyncStorage.getItem(TIME_KEY),
  ]);
  return { enabled: enabled === 'true', time: parseTime(time) };
}

export async function saveReminderEnabled(enabled: boolean): Promise<void> {
  await AsyncStorage.setItem(ENABLED_KEY, String(enabled));
}

export async function saveReminderTime(time: ReminderTime): Promise<void> {
  await AsyncStorage.setItem(TIME_KEY, serializeTime(time));
}

// ─── Scheduling ─────────────────────────────────────────────────────────────

/**
 * Content of the daily nudge.
 *
 * Deliberately carries no date: the trigger repeats daily, so a date captured
 * at scheduling time would be stale by the second firing. The tap handler reads
 * today's date when the tap happens instead.
 */
const REMINDER_CONTENT = {
  title: 'How was your day?',
  body: 'Tap to log your mood for today.',
  data: { type: 'daily-reminder' as const },
};

/** Android 13 does not present notification permission until a channel exists. */
export async function ensureReminderChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
    name: 'Daily reminders',
    description: 'MoodPixels daily mood logging reminders',
    importance: Notifications.AndroidImportance.DEFAULT,
    vibrationPattern: [0, 150],
    lightColor: '#C46484',
  });
}

/** Replace the scheduled reminder with one at `time`. */
export async function scheduleReminder(time: ReminderTime): Promise<void> {
  await ensureReminderChannel();
  await cancelReminder();
  await Notifications.scheduleNotificationAsync({
    identifier: REMINDER_ID,
    content: REMINDER_CONTENT,
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: time.hour,
      minute: time.minute,
      ...(Platform.OS === 'android' ? { channelId: REMINDER_CHANNEL_ID } : {}),
    },
  });
}

/** Change an enabled reminder without silently leaving a stale enabled setting. */
export async function updateReminderTime(time: ReminderTime, previous: ReminderTime, enabled: boolean): Promise<void> {
  if (!enabled) {
    await saveReminderTime(time);
    return;
  }
  try {
    await scheduleReminder(time);
    await saveReminderTime(time);
  } catch (error) {
    try {
      await scheduleReminder(previous);
      await saveReminderTime(previous);
    } catch {
      await saveReminderEnabled(false);
      await cancelReminder();
    }
    throw error;
  }
}

export async function cancelReminder(): Promise<void> {
  // Cancelling a notification that isn't scheduled is a no-op, but a hostile
  // OS state shouldn't take the caller down with it.
  try {
    await Notifications.cancelScheduledNotificationAsync(REMINDER_ID);
  } catch {
    // ignored
  }
}

/** Whether our reminder is currently in the OS's schedule. */
export async function isReminderScheduled(): Promise<boolean> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  return scheduled.some((request) => request.identifier === REMINDER_ID);
}

export type ReconcileResult =
  /** The reminder is off and nothing was scheduled. Nothing to do. */
  | { status: 'disabled' }
  /** Enabled and already scheduled. Nothing to do. */
  | { status: 'ok'; time: ReminderTime }
  /** Enabled but missing from the OS schedule; re-scheduled just now. */
  | { status: 'rescheduled'; time: ReminderTime }
  /** Permission was revoked outside the app; the setting has been turned off. */
  | { status: 'permission-revoked' };

/**
 * Reconcile the stored setting with what the OS actually has scheduled.
 *
 * Called on launch. The stored flag is a *statement of intent* — the OS holds
 * the truth, and the two drift.
 */
export async function reconcileReminder(): Promise<ReconcileResult> {
  const { enabled, time } = await loadReminderSettings();
  if (!enabled) {
    // Turned off, but a schedule may survive from before: clear it so a stale
    // notification cannot fire against a disabled setting.
    await cancelReminder();
    return { status: 'disabled' };
  }

  await ensureReminderChannel();

  const permissions = await Notifications.getPermissionsAsync();
  if (!permissions.granted) {
    await saveReminderEnabled(false);
    await cancelReminder();
    return { status: 'permission-revoked' };
  }

  if (await isReminderScheduled()) return { status: 'ok', time };

  await scheduleReminder(time);
  return { status: 'rescheduled', time };
}

// ─── Tap handling ───────────────────────────────────────────────────────────

/** Whether a notification response came from our daily reminder. */
export function isReminderResponse(response: Notifications.NotificationResponse | null): boolean {
  const data = response?.notification.request.content.data;
  return !!data && (data as { type?: string }).type === 'daily-reminder';
}

/** A response identifier must vary by delivery; the scheduled request id does not. */
export function reminderResponseKey(response: Notifications.NotificationResponse): string {
  const deliveredAt = String(response.notification.date ?? 'unknown');
  return `${response.notification.request.identifier}:${response.actionIdentifier}:${deliveredAt}`;
}
