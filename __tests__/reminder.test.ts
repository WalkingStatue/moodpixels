import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import {
  DEFAULT_TIME,
  ENABLED_KEY,
  MINUTE_STEP,
  REMINDER_ID,
  TIME_KEY,
  format12h,
  isReminderResponse,
  reminderResponseKey,
  parseTime,
  reconcileReminder,
  serializeTime,
  stepHour,
  stepMinute,
  updateReminderTime,
} from '../lib/reminder';

jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DAILY: 'daily' },
  scheduleNotificationAsync: jest.fn(async () => REMINDER_IDENTIFIER),
  cancelScheduledNotificationAsync: jest.fn(async () => undefined),
  getAllScheduledNotificationsAsync: jest.fn(async () => []),
  getPermissionsAsync: jest.fn(async () => ({ granted: true })),
  setNotificationChannelAsync: jest.fn(async () => undefined),
  AndroidImportance: { DEFAULT: 3 },
}));

const REMINDER_IDENTIFIER = 'moodpixels-daily-reminder';

const mocked = Notifications as jest.Mocked<typeof Notifications>;

it('restores the previous schedule if changing time fails', async () => {
  mocked.scheduleNotificationAsync.mockRejectedValueOnce(new Error('schedule failed')).mockResolvedValue(REMINDER_ID);
  await AsyncStorage.setItem(ENABLED_KEY, 'true');
  await AsyncStorage.setItem(TIME_KEY, '21:00');
  await expect(updateReminderTime({ hour: 8, minute: 0 }, { hour: 21, minute: 0 }, true)).rejects.toThrow();
  expect(await AsyncStorage.getItem(TIME_KEY)).toBe('21:00');
  expect(await AsyncStorage.getItem(ENABLED_KEY)).toBe('true');
  expect(mocked.scheduleNotificationAsync).toHaveBeenLastCalledWith(expect.objectContaining({ trigger: expect.objectContaining({ hour: 21 }) }));
});

it('turns the reminder off if both the new and previous schedules fail', async () => {
  mocked.scheduleNotificationAsync.mockRejectedValueOnce(new Error('new')).mockRejectedValueOnce(new Error('old'));
  await AsyncStorage.setItem(ENABLED_KEY, 'true');
  await expect(updateReminderTime({ hour: 8, minute: 0 }, { hour: 21, minute: 0 }, true)).rejects.toThrow();
  expect(await AsyncStorage.getItem(ENABLED_KEY)).toBe('false');
});

/** A scheduled-notification request as `getAllScheduledNotificationsAsync` returns it. */
const scheduledRequest = (identifier: string) => ({ identifier }) as never;

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  mocked.getAllScheduledNotificationsAsync.mockResolvedValue([]);
  mocked.getPermissionsAsync.mockResolvedValue({ granted: true } as never);
});

describe('format12h', () => {
  it('renders a 24-hour time as 12-hour with a suffix', () => {
    expect(format12h(21, 0)).toBe('9:00 PM');
    expect(format12h(9, 5)).toBe('9:05 AM');
    expect(format12h(13, 30)).toBe('1:30 PM');
  });

  it('renders both midnights as 12, not 0', () => {
    expect(format12h(0, 0)).toBe('12:00 AM');
    expect(format12h(12, 0)).toBe('12:00 PM');
  });
});

describe('serializeTime / parseTime', () => {
  it('round-trips a time', () => {
    for (const time of [
      { hour: 0, minute: 0 },
      { hour: 9, minute: 5 },
      { hour: 21, minute: 45 },
      { hour: 23, minute: 59 },
    ]) {
      expect(parseTime(serializeTime(time))).toEqual(time);
    }
  });

  it('zero-pads for storage', () => {
    expect(serializeTime({ hour: 9, minute: 0 })).toBe('09:00');
  });

  it('still reads the unpadded values older builds wrote', () => {
    expect(parseTime('9:0')).toEqual({ hour: 9, minute: 0 });
    expect(parseTime('21:0')).toEqual({ hour: 21, minute: 0 });
  });

  it('falls back to the default for anything unusable', () => {
    for (const bad of [null, undefined, '', 'nine pm', '24:00', '-1:30', '12:60', '12', 'NaN:NaN']) {
      expect(parseTime(bad)).toEqual(DEFAULT_TIME);
    }
  });
});

describe('stepHour / stepMinute', () => {
  it('wraps the hour in both directions', () => {
    expect(stepHour(23, 1)).toBe(0);
    expect(stepHour(0, -1)).toBe(23);
    expect(stepHour(9, 12)).toBe(21);
    expect(stepHour(21, 12)).toBe(9);
  });

  it('wraps the minute by one step in both directions', () => {
    expect(stepMinute(45, 1)).toBe(0);
    expect(stepMinute(0, -1)).toBe(60 - MINUTE_STEP);
    expect(stepMinute(15, 1)).toBe(30);
  });
});

describe('isReminderResponse', () => {
  const response = (data: unknown) =>
    ({ notification: { request: { content: { data } } } }) as never;

  it('recognises our own reminder', () => {
    expect(isReminderResponse(response({ type: 'daily-reminder' }))).toBe(true);
  });

  it('ignores anything else', () => {
    expect(isReminderResponse(null)).toBe(false);
    expect(isReminderResponse(response(undefined))).toBe(false);
    expect(isReminderResponse(response({}))).toBe(false);
    expect(isReminderResponse(response({ type: 'something-else' }))).toBe(false);
  });
});

describe('reminderResponseKey', () => {
  it('changes for separate deliveries of the same scheduled reminder', () => {
    const response = (date: string) => ({
      actionIdentifier: 'expo.modules.notifications.actions.DEFAULT',
      notification: { date, request: { identifier: REMINDER_ID, content: { data: { type: 'daily-reminder' } } } },
    }) as never;
    expect(reminderResponseKey(response('2026-09-27T09:00:00Z'))).not.toBe(
      reminderResponseKey(response('2026-09-28T09:00:00Z')),
    );
  });
});

// B4: the stored flag was trusted forever, so a schedule the OS had dropped —
// or a permission revoked in system settings — left the screen promising a
// nudge that would never arrive.
describe('reconcileReminder', () => {
  it('does nothing when the reminder is off, but clears any stale schedule', async () => {
    const result = await reconcileReminder();

    expect(result).toEqual({ status: 'disabled' });
    expect(mocked.cancelScheduledNotificationAsync).toHaveBeenCalledWith(REMINDER_ID);
    expect(mocked.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('leaves an already-scheduled reminder alone', async () => {
    await AsyncStorage.setItem(ENABLED_KEY, 'true');
    await AsyncStorage.setItem(TIME_KEY, '21:00');
    mocked.getAllScheduledNotificationsAsync.mockResolvedValue([
      scheduledRequest(REMINDER_ID),
    ] as never);

    const result = await reconcileReminder();

    expect(result).toEqual({ status: 'ok', time: { hour: 21, minute: 0 } });
    expect(mocked.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('re-schedules when the OS dropped the schedule', async () => {
    await AsyncStorage.setItem(ENABLED_KEY, 'true');
    await AsyncStorage.setItem(TIME_KEY, '08:30');
    mocked.getAllScheduledNotificationsAsync.mockResolvedValue([]);

    const result = await reconcileReminder();

    expect(result).toEqual({ status: 'rescheduled', time: { hour: 8, minute: 30 } });
    expect(mocked.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
    expect(mocked.scheduleNotificationAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        identifier: REMINDER_ID,
        trigger: expect.objectContaining({ hour: 8, minute: 30 }),
      }),
    );
  });

  it('ignores an unrelated scheduled notification', async () => {
    await AsyncStorage.setItem(ENABLED_KEY, 'true');
    mocked.getAllScheduledNotificationsAsync.mockResolvedValue([
      scheduledRequest('some-other-notification'),
    ] as never);

    expect(await reconcileReminder()).toMatchObject({ status: 'rescheduled' });
  });

  it('turns the setting off when permission was revoked outside the app', async () => {
    await AsyncStorage.setItem(ENABLED_KEY, 'true');
    mocked.getPermissionsAsync.mockResolvedValue({ granted: false } as never);

    const result = await reconcileReminder();

    expect(result).toEqual({ status: 'permission-revoked' });
    expect(await AsyncStorage.getItem(ENABLED_KEY)).toBe('false');
    expect(mocked.cancelScheduledNotificationAsync).toHaveBeenCalledWith(REMINDER_ID);
    expect(mocked.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('schedules the default time when none was ever stored', async () => {
    await AsyncStorage.setItem(ENABLED_KEY, 'true');

    expect(await reconcileReminder()).toEqual({ status: 'rescheduled', time: DEFAULT_TIME });
  });
});
