import type { GameState } from './system';

export function shouldRestoreCloudState(localState: GameState, cloudState: GameState | null) {
  if (!cloudState?.scanComplete || !cloudState.profile) {
    return false;
  }

  return !localState.scanComplete || !localState.profile;
}
