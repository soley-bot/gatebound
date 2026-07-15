import { AWAKENING_QUEST_ID, type GameState, type TabKey } from './system';

export type AwakeningFeatureKey =
  | 'profile_scan'
  | 'daily_quests'
  | 'proof_loop'
  | 'skills'
  | 'system_chat'
  | 'log_archive'
  | 'cloud_sync';

export type AwakeningFeatureLabel = {
  key: AwakeningFeatureKey;
  label: string;
  unlocked: boolean;
};

type AwakeningState = Pick<
  GameState,
  | 'profile'
  | 'scanComplete'
  | 'quests'
  | 'questCycle'
  | 'xp'
  | 'level'
  | 'skills'
  | 'titles'
  | 'logs'
  | 'dailyStreak'
  | 'proofStreak'
  | 'bossStreak'
  | 'completedCycles'
  | 'failedQuestCount'
  | 'unallocatedStatPoints'
  | 'unallocatedSkillPoints'
  | 'pendingAllocation'
  | 'lastQuestGenAt'
  | 'lastResetAt'
  | 'lastDailyClearAt'
>;

const AWAKENING_TABS: TabKey[] = ['Quests', 'Settings'];
const CANDIDATE_TABS: TabKey[] = ['Status', 'Quests', 'Chat', 'Log', 'Settings'];
const HUNTER_TABS: TabKey[] = ['Status', 'Quests', 'Skills', 'Chat', 'Log', 'Settings'];

export type AwakeningPhase = 'unregistered' | 'awakening' | 'candidate' | 'hunter';

export function getAwakeningQuestModalPresentation(questId: string) {
  const isAwakening = questId === AWAKENING_QUEST_ID;
  return {
    isAwakening,
    openProofInitially: isAwakening,
    showProofHeader: !isAwakening,
  };
}

export function isAwakeningStage(state: AwakeningState | null | undefined) {
  if (!state) {
    return true;
  }

  return !hasMeaningfulAwakeningProgress(state);
}

export function getAwakeningUnlockedTabs(state: AwakeningState | null | undefined): TabKey[] {
  if (!hasCompletedScan(state)) {
    return ['Settings'];
  }

  const phase = getAwakeningPhase(state);

  if (phase === 'awakening') {
    return [...AWAKENING_TABS];
  }

  if (phase === 'candidate') {
    return [...CANDIDATE_TABS];
  }

  return [...HUNTER_TABS];
}

export function getAwakeningFeatureLabels(
  state: AwakeningState | null | undefined,
): AwakeningFeatureLabel[] {
  const scanComplete = hasCompletedScan(state);
  const hasQuests = Boolean(state && state.quests.length > 0);
  const phase = getAwakeningPhase(state);
  const hasReviewedProof = Boolean(state && state.quests.some((quest) => quest.proofDecision !== 'not_submitted'));
  const hasUnlockedSkillTree = phase === 'hunter';
  const hasLogs = Boolean(state && state.logs.length > 0);

  return [
    { key: 'profile_scan', label: 'Profile scan', unlocked: scanComplete },
    { key: 'daily_quests', label: 'Daily quests', unlocked: scanComplete && phase !== 'awakening' && hasQuests },
    { key: 'proof_loop', label: 'Proof review', unlocked: scanComplete && hasReviewedProof },
    { key: 'skills', label: 'Skill tree', unlocked: scanComplete && hasUnlockedSkillTree },
    { key: 'system_chat', label: 'System chat', unlocked: scanComplete && phase !== 'awakening' },
    { key: 'log_archive', label: 'Log archive', unlocked: scanComplete && phase !== 'awakening' && hasLogs },
    { key: 'cloud_sync', label: 'Cloud sync', unlocked: scanComplete },
  ];
}

export function getAwakeningPhase(state: AwakeningState | null | undefined): AwakeningPhase {
  if (!hasCompletedScan(state)) {
    return 'unregistered';
  }

  const completedQuestCount = state.quests.filter((quest) => quest.status === 'complete').length;

  if (state.xp <= 0 && completedQuestCount === 0 && state.completedCycles === 0) {
    return 'awakening';
  }

  if (state.level >= 2 || state.completedCycles >= 2 || state.unallocatedSkillPoints > 0) {
    return 'hunter';
  }

  return 'candidate';
}

export function hasMeaningfulAwakeningProgress(state: AwakeningState | null | undefined) {
  if (!hasCompletedScan(state)) {
    return false;
  }

  return getAwakeningProgressScore(state) > 0;
}

export function getAwakeningProgressScore(state: AwakeningState) {
  const completedQuestCount = state.quests.filter((quest) => quest.status === 'complete').length;
  const failedQuestCount = state.quests.filter((quest) => quest.status === 'failed').length;
  const reviewedProofCount = state.quests.filter((quest) => quest.proofDecision !== 'not_submitted').length;
  const unlockedSkillLevels = state.skills.reduce(
    (sum, skill) => sum + (skill.unlocked ? Math.max(1, skill.level) : 0),
    0,
  );
  const unlockedTitleCount = state.titles.filter((title) => title.unlocked).length;

  return [
    state.questCycle > 0 ? 1 : 0,
    state.quests.length > 0 ? 1 : 0,
    state.lastQuestGenAt ? 1 : 0,
    state.xp > 0 ? 1 : 0,
    state.level > 1 ? 1 : 0,
    completedQuestCount,
    failedQuestCount,
    reviewedProofCount,
    unlockedSkillLevels,
    unlockedTitleCount,
    state.dailyStreak,
    state.proofStreak,
    state.bossStreak,
    state.completedCycles,
    state.failedQuestCount,
    state.unallocatedStatPoints,
    state.unallocatedSkillPoints,
    state.pendingAllocation ? 1 : 0,
    state.lastResetAt ? 1 : 0,
    state.lastDailyClearAt ? 1 : 0,
  ].reduce((sum, value) => sum + value, 0);
}

export const getUnlockedTabs = getAwakeningUnlockedTabs;
export const getFeatureUnlockLabels = getAwakeningFeatureLabels;
export const hasMeaningfulProgress = hasMeaningfulAwakeningProgress;

function hasCompletedScan(
  state: Pick<AwakeningState, 'profile' | 'scanComplete'> | null | undefined,
): state is AwakeningState {
  return Boolean(state?.scanComplete && state.profile);
}
