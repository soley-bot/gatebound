import type { GameState } from './system';

export type CloudStateSyncAction = 'restore' | 'adopt_local' | 'prompt' | 'none';
export type CloudBackupSafety = 'allow' | 'block_after_keep_local';

export function shouldRestoreCloudState(localState: GameState, cloudState: GameState | null) {
  return getCloudStateSyncAction(localState, cloudState) === 'restore';
}

export function canBackupCloudState(state: GameState) {
  return Boolean(state.scanComplete && state.profile);
}

export function canImplicitlyBackupCloudState(state: GameState, safety: CloudBackupSafety = 'allow') {
  return canBackupCloudState(state) && safety === 'allow';
}

export function getCloudStateSyncAction(
  localState: GameState,
  cloudState: GameState | null,
): CloudStateSyncAction {
  if (!cloudState?.scanComplete || !cloudState.profile) {
    return localState.scanComplete && localState.profile ? 'adopt_local' : 'none';
  }

  if (!localState.scanComplete || !localState.profile) {
    return 'restore';
  }

  if (getCloudStateFingerprint(localState) !== getCloudStateFingerprint(cloudState)) {
    return 'prompt';
  }

  return 'none';
}

export function getCloudStateFingerprint(state: GameState) {
  return JSON.stringify({
    scanComplete: state.scanComplete,
    profile: state.profile,
    systemProtocol: state.systemProtocol,
    stats: state.stats,
    skills: state.skills,
    titles: state.titles,
    activeEffects: state.activeEffects,
    quests: state.quests,
    level: state.level,
    rank: state.rank,
    xp: state.xp,
    hp: state.hp,
    maxHp: state.maxHp,
    mp: state.mp,
    maxMp: state.maxMp,
    questCycle: state.questCycle,
    dailyResetHour: state.dailyResetHour,
    timezoneOffsetMinutes: state.timezoneOffsetMinutes,
    unallocatedStatPoints: state.unallocatedStatPoints,
    unallocatedSkillPoints: state.unallocatedSkillPoints,
    pendingAllocation: state.pendingAllocation,
    dailyStreak: state.dailyStreak,
    proofStreak: state.proofStreak,
    bossStreak: state.bossStreak,
    completedCycles: state.completedCycles,
    failedQuestCount: state.failedQuestCount,
    respecCredits: state.respecCredits,
    aiMemory: state.aiMemory,
    lastResetAt: state.lastResetAt,
    lastTickAt: state.lastTickAt,
    lastQuestGenAt: state.lastQuestGenAt,
    lastDailyClearAt: state.lastDailyClearAt,
    lastPenalty: state.lastPenalty,
    lastDirective: state.lastDirective,
  });
}
