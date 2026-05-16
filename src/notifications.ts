import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

const DAILY_REMINDER_ID = 'gatebound.daily-reminder';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function requestNotificationAccess() {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return { granted: true, error: null };

  const next = await Notifications.requestPermissionsAsync();
  return {
    granted: next.granted,
    error: next.granted ? null : 'Notifications were not allowed.',
  };
}

export async function scheduleDailyQuestReminder(hour = 20, minute = 0) {
  const access = await requestNotificationAccess();
  if (!access.granted) return access;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('daily-quests', {
      name: 'Daily quests',
      importance: Notifications.AndroidImportance.DEFAULT,
      vibrationPattern: [0, 180, 90, 180],
      lightColor: '#38BDF8',
    });
  }

  await Notifications.cancelScheduledNotificationAsync(DAILY_REMINDER_ID).catch(() => undefined);
  await Notifications.scheduleNotificationAsync({
    identifier: DAILY_REMINDER_ID,
    content: {
      title: 'Gate Opened',
      body: "The System has prepared today's trial. Clear 1 quest before reset.",
      sound: true,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
      channelId: Platform.OS === 'android' ? 'daily-quests' : undefined,
    },
  });

  return { granted: true, error: null };
}

export async function cancelDailyQuestReminder() {
  await Notifications.cancelScheduledNotificationAsync(DAILY_REMINDER_ID).catch(() => undefined);
}

export async function sendSystemLocalNotice(title: string, body: string) {
  const access = await requestNotificationAccess();
  if (!access.granted) return access;

  await Notifications.scheduleNotificationAsync({
    content: { title, body, sound: true },
    trigger: null,
  });

  return { granted: true, error: null };
}
