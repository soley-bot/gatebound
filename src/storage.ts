import AsyncStorage from '@react-native-async-storage/async-storage';

import { GameState } from './system';

const storageKey = 'the-system.prototype-state.v1';

export async function loadSavedState() {
  const raw = await AsyncStorage.getItem(storageKey);

  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as GameState;
  } catch {
    await AsyncStorage.removeItem(storageKey);
    return null;
  }
}

export async function saveState(state: GameState) {
  await AsyncStorage.setItem(storageKey, JSON.stringify(state));
}

export async function clearSavedState() {
  await AsyncStorage.removeItem(storageKey);
}
