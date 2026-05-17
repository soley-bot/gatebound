import type { GameState } from './system';

export type CloudStateSyncAction = 'restore' | 'backup' | 'none';

export function shouldRestoreCloudState(localState: GameState, cloudState: GameState | null) {
  return getCloudStateSyncAction(localState, cloudState) === 'restore';
}

export function canBackupCloudState(state: GameState) {
  return Boolean(state.scanComplete && state.profile);
}

export function getCloudStateSyncAction(
  localState: GameState,
  cloudState: GameState | null,
): CloudStateSyncAction {
  if (!cloudState?.scanComplete || !cloudState.profile) {
    return localState.scanComplete && localState.profile ? 'backup' : 'none';
  }

  if (!localState.scanComplete || !localState.profile) {
    return 'restore';
  }

  const localScore = getProgressScore(localState);
  const cloudScore = getProgressScore(cloudState);

  if (cloudScore > localScore) {
    return 'restore';
  }

  if (localScore > cloudScore) {
    return 'backup';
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

function getProgressScore(state: GameState) {
  const completedQuestCount = state.quests.filter((quest) => quest.status === 'complete').length;
  const failedQuestCount = state.quests.filter((quest) => quest.status === 'failed').length;
  const reviewedProofCount = state.quests.filter((quest) => quest.proofDecision !== 'not_submitted').length;
  const unlockedSkillLevels = state.skills.reduce((sum, skill) => sum + (skill.unlocked ? Math.max(1, skill.level) : 0), 0);
  const unlockedTitleCount = state.titles.filter((title) => title.unlocked).length;
  const statTotal = state.stats.reduce((sum, stat) => sum + stat.value, 0);

  return [
    state.scanComplete ? 1_000_000 : 0,
    state.profile ? 500_000 : 0,
    state.questCycle * 50_000,
    state.completedCycles * 25_000,
    state.xp * 100,
    completedQuestCount * 1_000,
    failedQuestCount * 900,
    reviewedProofCount * 750,
    unlockedSkillLevels * 500,
    unlockedTitleCount * 300,
    state.unallocatedStatPoints * 200,
    state.unallocatedSkillPoints * 200,
    state.pendingAllocation ? 150 : 0,
    state.dailyStreak * 100,
    state.proofStreak * 100,
    state.bossStreak * 100,
    state.failedQuestCount * 80,
    statTotal,
    state.lastQuestGenAt ? Math.floor(state.lastQuestGenAt / 86_400_000) : 0,
    state.lastResetAt ? Math.floor(state.lastResetAt / 86_400_000) : 0,
    state.lastDailyClearAt ? Math.floor(state.lastDailyClearAt / 86_400_000) : 0,
  ].reduce((sum, value) => sum + value, 0);
}
