import AsyncStorage from '@react-native-async-storage/async-storage';

import { GameState } from './system';

const storageKey = 'the-system.prototype-state.v1';
const remoteCacheStorageKeyPrefix = 'gatebound.remote-state-cache.v1.';
const reminderPreferenceKey = 'gatebound.reminder-preference.v1';

export type ReminderPreference = {
  enabled: boolean;
  hour: number;
  minute: number;
};

export const defaultReminderPreference: ReminderPreference = {
  enabled: false,
  hour: 20,
  minute: 0,
};

async function loadStateFromKey(key: string) {
  const raw = await AsyncStorage.getItem(key);

  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as GameState;
  } catch {
    await AsyncStorage.removeItem(key);
    return null;
  }
}

function remoteCacheStorageKey(userId: string) {
  return `${remoteCacheStorageKeyPrefix}${userId}`;
}

export async function loadSavedState() {
  return loadStateFromKey(storageKey);
}

export async function saveState(state: GameState) {
  await AsyncStorage.setItem(storageKey, JSON.stringify(state));
}

export async function clearSavedState() {
  await AsyncStorage.removeItem(storageKey);
}

export async function loadRemoteStateCache(userId: string) {
  return loadStateFromKey(remoteCacheStorageKey(userId));
}

export async function saveRemoteStateCache(userId: string, state: GameState) {
  await AsyncStorage.setItem(remoteCacheStorageKey(userId), JSON.stringify(state));
}

export async function clearRemoteStateCache(userId: string) {
  await AsyncStorage.removeItem(remoteCacheStorageKey(userId));
}

export async function loadReminderPreference(): Promise<ReminderPreference> {
  const raw = await AsyncStorage.getItem(reminderPreferenceKey);

  if (!raw) {
    return defaultReminderPreference;
  }

  try {
    return normalizeReminderPreference(JSON.parse(raw) as Partial<ReminderPreference>);
  } catch {
    await AsyncStorage.removeItem(reminderPreferenceKey);
    return defaultReminderPreference;
  }
}

export async function saveReminderPreference(preference: ReminderPreference) {
  await AsyncStorage.setItem(
    reminderPreferenceKey,
    JSON.stringify(normalizeReminderPreference(preference)),
  );
}

function normalizeReminderPreference(preference: Partial<ReminderPreference>): ReminderPreference {
  const hour = Number.isFinite(preference.hour)
    ? Math.max(0, Math.min(23, Math.trunc(preference.hour ?? defaultReminderPreference.hour)))
    : defaultReminderPreference.hour;
  const minute = Number.isFinite(preference.minute)
    ? Math.max(0, Math.min(59, Math.trunc(preference.minute ?? defaultReminderPreference.minute)))
    : defaultReminderPreference.minute;

  return {
    enabled: Boolean(preference.enabled),
    hour,
    minute,
  };
}
