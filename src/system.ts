import type {
  ActiveEffects,
  AiMemory,
  AiPayloadEvent,
  AiPayloadTask,
  AiRewardProfile,
  AllocationInput,
  BaselineKey,
  BossGateFlavor,
  BossGateFlavorCandidate,
  FailureReason,
  GameState,
  GeneratedQuestInput,
  LevelAllocation,
  LogEntry,
  LogType,
  MotivatingTone,
  PenaltyDetails,
  PressureLevel,
  Profile,
  ProofEvidenceItem,
  ProofDecision,
  ProofMode,
  ProofReviewMode,
  ProofStyle,
  ProofType,
  Quest,
  QuestCompletionProof,
  QuestDifficulty,
  QuestProofPolicy,
  QuestStatus,
  RecoveryPlan,
  Skill,
  SkillKey,
  Stat,
  StatBand,
  StatKey,
  StoredProofQuality,
  SystemDirective,
  SystemEventType,
  SystemEvolutionCandidate,
  SystemEvolutionFlavor,
  SystemMemorySummary,
  SystemPersona,
  SystemPersonaKey,
  SystemProtocol,
  SystemProtocolPatch,
  SystemRewardFlavor,
  TabKey,
  Title,
  TitleKey,
  TitleProgress,
} from './systemTypes';
import { createQuestProofPolicy, normalizeQuestProofPolicy } from './proofPolicy';
import { selectContinuityQuest } from './questRecency';

import {
  LOG_CAP,
  baselineStats,
  defaultStats,
  defaultTitles,
  skillCatalog,
  statBands,
  systemPersonas,
} from './systemCatalog';
import {
  calculateAllocationReward,
  calculateCycleDeadline,
  calculateLevel,
  calculateQuestPenalty,
  calculateRank,
  calculateStatLoss,
  clampXp,
  mergePendingAllocation,
} from './systemProgression';
import {
  getCompletionStaminaCost,
  getDailyClearRestore,
  getHpDamageReduction,
  getMechanicModifiers,
  getQuestCompletionRestore,
  getQuestXpMultiplier,
  getShieldBonusCharges,
  getSkillCooldownHours,
  getSkillMpCost,
  getStaminaRecoveryBonusPerHour,
} from './systemMechanics';
import {
  allocateLevelUp as applyLevelAllocation,
} from './levelAllocation';
import {
  createDefaultMemory,
  createMemoryFromState,
  normalizeAiMemory,
} from './systemMemory';
import {
  createStarterProfile,
  createSystemProtocol,
  normalizeProfile,
  normalizeSystemProtocol,
} from './systemProfile';
import {
  applySystemEvolutionFlavor,
  applySystemRewardDrops,
  applySystemRewardFlavor,
  getNewlyUnlockedTitles,
  getSystemEvolutionCandidates,
  getSkillUnlockClue,
  getTitleUnlockClue,
  getTitleProgress,
  unlockTitles,
} from './systemRewards';
import {
  buildLocalQuestDrafts,
  type LocalQuestDraft,
} from './localQuestLibrary';
import {
  buildBossGateOpenLogDrafts,
  buildBossGateResultLogDrafts,
} from './bossGateLadder';
import {
  advanceRecoveryPlan,
  createRecoveryPlan,
  normalizeRecoveryPlan,
} from './systemRecovery';

export {
  defaultStats,
  skillCatalog,
  statBands,
  systemPersonas,
} from './systemCatalog';
export {
  calculateCycleDeadline,
  calculateLevel,
} from './systemProgression';
export {
  canAllocateSkillPoint,
} from './levelAllocation';
export {
  getSystemMemoryPanelItems,
  getSystemMemorySummary,
} from './systemMemory';
export {
  applyBossGateFlavor,
  getBossGateFlavorCandidates,
} from './systemBossGate';
export {
  getBossGateHistory,
  getBossGateLadder,
  getBossGateUnlockClue,
} from './bossGateLadder';
export {
  createStarterProfile,
  createSystemProtocol,
  normalizeProfile,
  normalizeSystemProtocol,
} from './systemProfile';
export {
  applySystemEvolutionFlavor,
  applySystemRewardFlavor,
  getNewlyUnlockedTitles,
  getSystemEvolutionCandidates,
  getSkillUnlockClue,
  getTitleUnlockClue,
  getTitleProgress,
} from './systemRewards';
export {
  getClassPathSignal,
  isClassFoundationReady,
} from './classPath';
export {
  getLivingArcSignal,
} from './livingArc';
export {
  getCompletionStaminaCost,
  getMechanicModifiers,
  getQuestCompletionRestore,
  getQuestXpMultiplier,
} from './systemMechanics';

export type {
  ActiveEffects,
  AiMemory,
  AiPayloadEvent,
  AiPayloadTask,
  AiRewardProfile,
  AllocationInput,
  BaselineKey,
  BossGateFlavor,
  BossGateFlavorCandidate,
  FailureReason,
  GameState,
  GeneratedQuestInput,
  LevelAllocation,
  LogEntry,
  LogType,
  MotivatingTone,
  PenaltyDetails,
  PressureLevel,
  Profile,
  ProofEvidenceItem,
  ProofDecision,
  ProofMode,
  ProofReviewMode,
  ProofStyle,
  ProofType,
  Quest,
  QuestCompletionProof,
  QuestDifficulty,
  QuestProofPolicy,
  QuestStatus,
  RecoveryPlan,
  Skill,
  SkillKey,
  Stat,
  StatBand,
  StatKey,
  StoredProofQuality,
  SystemDirective,
  SystemEventType,
  SystemEvolutionCandidate,
  SystemEvolutionFlavor,
  SystemMemorySummary,
  SystemPersona,
  SystemPersonaKey,
  SystemProtocol,
  SystemProtocolPatch,
  SystemRewardFlavor,
  TabKey,
  Title,
  TitleKey,
  TitleProgress,
} from './systemTypes';


export const AWAKENING_QUEST_ID = 'awakening-trial-declare-gate';
const BASE_RESOURCE_MAX = 100;
const HP_PER_VIT = 5;
const MP_PER_INT = 3;
const STAMINA_PER_AGI = 3;
const STAMINA_PER_STR = 2;
const STAMINA_RECOVERY_PER_HOUR = 12;
const COMPLETION_STAMINA_COST = 6;

function capLogs(logs: LogEntry[]): LogEntry[] {
  return logs.length > LOG_CAP ? logs.slice(0, LOG_CAP) : logs;
}

function getResourceCaps(stateOrStats: Pick<GameState, 'stats'> | Stat[]) {
  const stats = Array.isArray(stateOrStats) ? stateOrStats : stateOrStats.stats;
  const value = (key: StatKey) => stats.find((stat) => stat.key === key)?.value ?? 0;

  return {
    maxHp: BASE_RESOURCE_MAX + Math.max(0, value('VIT') - 1) * HP_PER_VIT,
    maxMp: BASE_RESOURCE_MAX + Math.max(0, value('INT') - 1) * MP_PER_INT,
    maxStamina: BASE_RESOURCE_MAX
      + Math.max(0, value('AGI') - 1) * STAMINA_PER_AGI
      + Math.max(0, value('STR') - 1) * STAMINA_PER_STR,
  };
}

function applyFreshResourceCaps<T extends Pick<GameState, 'stats'>>(state: T) {
  const caps = getResourceCaps(state.stats);

  return {
    ...state,
    ...caps,
    hp: caps.maxHp,
    mp: caps.maxMp,
    stamina: caps.maxStamina,
  };
}

function calculateHpDamage(state: GameState, baseDamage: number) {
  const vitality = getStatValue(state, 'VIT');
  const titleReduction = state.equippedTitleKey === 'IRON_WILL' ? 1 : 0;
  const reduction = Math.min(
    Math.max(0, baseDamage - 1),
    Math.floor(vitality / 10) + titleReduction + getHpDamageReduction(state),
  );

  return Math.max(1, baseDamage - reduction);
}

function spendStamina(state: GameState, amount: number) {
  return Math.max(0, state.stamina - Math.max(0, amount));
}

function requireStaminaForCompletion(state: GameState, cost: number) {
  if (state.stamina < cost) {
    throw new Error(`LOW STAMINA / NEED ${cost}`);
  }
}

export function createEmptyState(): GameState {
  const stats = cloneStats(defaultStats);

  return {
    profile: null,
    systemProtocol: createSystemProtocol(null, stats),
    stats,
    skills: cloneSkills(skillCatalog),
    titles: cloneTitles(defaultTitles),
    activeEffects: { shieldCharges: 0, overdriveCharges: 0 },
    quests: [],
    logs: [createLog('SYS', 'SYSTEM SHELL ACTIVE. Awaiting profile scan.')],
    level: 1,
    rank: 'E',
    xp: 0,
    hp: 100,
    maxHp: 100,
    mp: 100,
    maxMp: 100,
    stamina: 100,
    maxStamina: 100,
    equippedTitleKey: null,
    activeTab: 'Status',
    scanComplete: false,
    questCycle: 0,
    dailyResetHour: 4,
    timezoneOffsetMinutes: new Date().getTimezoneOffset(),
    unallocatedStatPoints: 0,
    unallocatedSkillPoints: 0,
    pendingAllocation: null,
    dailyStreak: 0,
    proofStreak: 0,
    bossStreak: 0,
    completedCycles: 0,
    failedQuestCount: 0,
    respecCredits: 0,
    aiMemory: createDefaultMemory(stats),
    lastResetAt: null,
    lastTickAt: null,
    lastQuestGenAt: null,
    lastDailyClearAt: null,
    bootShown: false,
    lastPenalty: null,
    recoveryPlan: null,
    lastDirective: null,
  };
}

export function initializeProfile(profile: Profile): GameState {
  const base = createEmptyState();
  const now = Date.now();
  const normalizedProfile = normalizeProfile(profile);
  const stats = cloneStats(baselineStats[normalizedProfile.baseline]);
  const systemProtocol = createSystemProtocol(normalizedProfile, stats);
  const quests = generateQuests(normalizedProfile, 1, stats);

  return recalculateDerivedState(applyFreshResourceCaps({
    ...base,
    profile: normalizedProfile,
    systemProtocol,
    stats,
    quests,
    scanComplete: true,
    questCycle: 1,
    lastQuestGenAt: now,
    logs: capLogs([
      createLog('SYS', 'PROFILE SCAN COMPLETE. Parameters recorded.'),
      createLog('AI', `User ${normalizedProfile.name}. First quests created for ${normalizedProfile.focus}.`),
    ]),
  }));
}

export function createAwakeningState(profile: Profile): GameState {
  const base = createEmptyState();
  const normalizedProfile = normalizeProfile(profile);
  const stats = cloneStats(baselineStats[normalizedProfile.baseline]);
  const systemProtocol = {
    ...createSystemProtocol(normalizedProfile, stats),
    playerClass: 'Unawakened Candidate',
    currentArc: 'Awakening Gate',
    hiddenTrial: 'Declare your first gate with one sentence of proof.',
    questDoctrine: [
      'Start with one tiny proof quest.',
      'Reveal the full daily quest loop only after proof exists.',
      'Keep the first action simple enough to finish today.',
    ],
    skillTreeFocus: [
      'Skills are locked until The System observes proof.',
      'Proof quality decides the first path clue.',
      'Daily quests unlock after the first gate is declared.',
    ],
    updatedAt: Date.now(),
  };
  const dueAt = calculateCycleDeadline(Date.now(), normalizedProfile.dailyMinutes);
  const quest: Quest = {
    id: AWAKENING_QUEST_ID,
    title: 'Awakening Trial',
    description: 'Write one sentence about the thing you want The System to train you toward.',
    statKey: 'SNS',
    xpReward: 50,
    stake: 1,
    verify: 'Submit one sentence. Example: I want to build my app, fix my body, study daily, control my time, or stop avoiding work.',
    penalty: 'No real penalty. The gate simply stays locked.',
    reasoning: 'Assigned because The System needs one real signal before creating your path.',
    status: 'pending',
    difficulty: 'easy',
    dueAt,
    proofDecision: 'not_submitted',
    proofPolicy: normalizeQuestProofPolicy({ mode: 'declaration' }),
    rewardProfile: {
      statAllocation: { SNS: 1, INT: 1, VIT: 1 },
      skillFocus: 'BREAKDOWN',
      titleSignal: 'first gate declared',
      rewardStyle: 'focus',
      reason: 'The first proof reveals the path.',
    },
  };

  return recalculateDerivedState(applyFreshResourceCaps({
    ...base,
    profile: normalizedProfile,
    systemProtocol,
    stats,
    quests: [quest],
    scanComplete: true,
    activeTab: 'Quests',
    questCycle: 0,
    lastQuestGenAt: Date.now(),
    logs: [
      createLog('SYS', 'AWAKENING TRIAL OPENED. Submit one proof to declare your gate.'),
      createLog('AI', 'The System will not assign a full quest load until it observes the first signal.'),
    ],
  }));
}

export function initializeProfileWithQuests(
  profile: Profile,
  generatedQuests: GeneratedQuestInput[],
  generatedProtocol?: Partial<SystemProtocol>,
): GameState {
  const base = createEmptyState();
  const normalizedProfile = normalizeProfile(profile);
  const stats = cloneStats(baselineStats[normalizedProfile.baseline]);
  const systemProtocol = generatedProtocol
    ? normalizeSystemProtocol(generatedProtocol, normalizedProfile, stats)
    : createSystemProtocol(normalizedProfile, stats);
  const dueAt = calculateCycleDeadline(Date.now(), normalizedProfile.dailyMinutes);
  const quests = generatedQuests.map((quest, index) => createQuestFromGeneratedInput(quest, 1, index, dueAt));

  return recalculateDerivedState(applyFreshResourceCaps({
    ...base,
    profile: normalizedProfile,
    systemProtocol,
    stats,
    quests,
    scanComplete: true,
    questCycle: 1,
    lastQuestGenAt: Date.now(),
    logs: [
      createLog('AI', `System Gate created. ${quests.length} active quest(s) received from The System.`),
      createLog('SYS', 'PROFILE SCAN COMPLETE. Remote parameters recorded.'),
    ],
  }));
}

export function createQuestFromGeneratedInput(
  quest: GeneratedQuestInput,
  cycle: number,
  index: number,
  fallbackDueAt = calculateCycleDeadline(),
): Quest {
  return {
    id: quest.id ?? `ai-cycle-${cycle}-quest-${index + 1}`,
    title: quest.title,
    description: quest.description,
    statKey: quest.stat_key,
    xpReward: clampXp(quest.difficulty, quest.xp_reward),
    stake: Math.max(1, Math.min(10, quest.stake)),
    verify: quest.verification_requirements.join(' / '),
    penalty: 'In-app XP loss, stat decay, and streak interruption.',
    reasoning: quest.ai_reasoning,
    status: 'pending',
    difficulty: quest.difficulty,
    dueAt: fallbackDueAt,
    proofDecision: 'not_submitted',
    proofPolicy: normalizeQuestProofPolicy(quest.proof_policy, {
      title: quest.title,
      verificationRequirements: quest.verification_requirements,
      difficulty: quest.difficulty,
    }),
    rewardProfile: normalizeAiRewardProfile(quest.reward_profile),
  };
}

export function regenerateQuests(state: GameState, timestamp = Date.now()): GameState {
  if (!state.profile) {
    return state;
  }

  const closedState = closeOverduePendingQuests(state, timestamp);
  const nextCycle = closedState.questCycle + 1;
  const profile = closedState.profile ?? state.profile;
  const continuityQuest = selectContinuityQuest(closedState.quests);
  const quests = generateQuests(
    profile,
    nextCycle,
    closedState.stats,
    closedState.questCycle === 0,
    closedState.aiMemory,
    timestamp,
    continuityQuest,
  );
  const bossGateLogs = buildBossGateOpenLogDrafts(quests, nextCycle).map((log) => createLog(log.type, log.text));

  return recalculateDerivedState({
    ...closedState,
    activeTab: 'Quests',
    questCycle: nextCycle,
    quests,
    lastQuestGenAt: timestamp,
    logs: [
      createLog('SYS', `QUEST CYCLE ${nextCycle} GENERATED. Previous pending data archived locally.`),
      ...bossGateLogs,
      ...closedState.logs,
    ],
  });
}

export function completeQuest(state: GameState, questId: string, proof?: QuestCompletionProof): GameState {
  const quest = state.quests.find((item) => item.id === questId);

  if (!quest || quest.status !== 'pending') {
    return state;
  }

  if (proof?.decision === 'rejected' || proof?.decision === 'needs_more_evidence') {
    return recordProofReview(state, questId, proof);
  }

  if (!hasAcceptedProofForCompletion(quest.id, proof)) {
    return recordProofReview(state, questId, {
      ...proof,
      decision: 'needs_more_evidence',
      quality: proof?.quality ?? 'needs_more_detail',
      suggestedNextProof: isRemoteQuestId(quest.id)
        ? 'System review must return an accepted proof record before reward can be granted.'
        : 'Submit accepted proof before claiming the reward.',
      reviewSource: proof?.reviewSource,
      hasLocalPhoto: proof?.hasLocalPhoto,
    });
  }

  const staminaCost = getCompletionStaminaCost(state, COMPLETION_STAMINA_COST, quest);
  requireStaminaForCompletion(state, staminaCost);

  const completedAt = Date.now();
  const overdriveMultiplier = state.activeEffects.overdriveCharges > 0 ? 1.5 : 1;
  const xpReward = Math.round(clampXp(quest.difficulty, quest.xpReward) * getQuestXpMultiplier(state, quest, proof) * overdriveMultiplier);
  const nextXp = state.xp + xpReward;
  const nextLevel = calculateLevel(nextXp);
  const rankedUp = calculateRank({ ...state, level: nextLevel }) !== state.rank;
  const allocation = calculateAllocationReward(state.level, nextLevel);
  const allQuestsComplete = state.quests.every((item) =>
    item.id === questId ? true : item.status === 'complete',
  );
  const dailyClearAdvances = allQuestsComplete && canAdvanceDailyClear(state, completedAt);
  const questRestore = getQuestCompletionRestore(state, quest);
  const dailyClearRestore = dailyClearAdvances ? getDailyClearRestore(state) : 0;
  const resourceRestore = questRestore + dailyClearRestore;
  const pendingAllocation = mergePendingAllocation(state.pendingAllocation, nextLevel, allocation);
  const declaredGate = quest.id === AWAKENING_QUEST_ID
    ? getDeclaredGateFromProof(proof?.note, state.profile?.focus)
    : null;
  const nextProfile = declaredGate && state.profile
    ? {
        ...state.profile,
        name: state.profile.name === 'Unawakened Candidate' ? 'Awakened Candidate' : state.profile.name,
        focus: shouldAdoptDeclaredGateAsFocus(state.profile.focus) ? declaredGate : state.profile.focus,
        goals: [declaredGate, ...state.profile.goals.filter((goal) => goal !== declaredGate)].slice(0, 3),
      }
    : state.profile;
  const logs = [
    createLog('ACK', `${quest.title} complete. +${xpReward} XP. ${quest.statKey} discipline recorded.`),
    ...buildBossGateResultLogDrafts(quest, 'cleared', state.bossStreak + 1).map((log) => createLog(log.type, log.text)),
    ...(declaredGate ? [createLog('SYS', `GATE DECLARED: ${declaredGate}. Daily quests are now available.`)] : []),
    createLog('AI', `RESULT ACCEPTED. ${quest.statKey} growth path reinforced. Continue until resistance becomes baseline.`),
    ...(allocation.statPoints > 0 ? [createLog('RANK', `LEVEL UP READY. Choose points for level ${nextLevel}.`)] : []),
    ...(rankedUp ? [createLog('RANK', 'Rank up ready.')] : []),
    ...state.logs,
  ];
  const completionHour = new Date().getHours();
  const recoveryProgress = advanceRecoveryPlan(state.recoveryPlan, questId);

  const completedState: GameState = {
    ...state,
    profile: nextProfile,
    systemProtocol: nextProfile && declaredGate
      ? createSystemProtocol({ ...nextProfile, focus: declaredGate }, state.stats)
      : state.systemProtocol,
    activeTab: declaredGate ? 'Status' : state.activeTab,
    quests: state.quests.map((item) =>
      item.id === questId
        ? applyProofToQuest({ ...item, status: 'complete' }, proof, 'accepted', completedAt)
        : item,
    ),
    xp: nextXp,
    level: nextLevel,
    hp: Math.min(state.maxHp, state.hp + 3 + resourceRestore),
    mp: Math.min(state.maxMp, state.mp + resourceRestore),
    stamina: Math.min(state.maxStamina, spendStamina(state, staminaCost) + resourceRestore),
    activeEffects: {
      ...state.activeEffects,
      overdriveCharges: Math.max(0, state.activeEffects.overdriveCharges - 1),
    },
    unallocatedStatPoints: state.unallocatedStatPoints + allocation.statPoints,
    unallocatedSkillPoints: state.unallocatedSkillPoints + allocation.skillPoints,
    pendingAllocation,
    dailyStreak: dailyClearAdvances ? state.dailyStreak + 1 : state.dailyStreak,
    proofStreak: state.proofStreak + 1,
    bossStreak: quest.difficulty === 'boss' ? state.bossStreak + 1 : state.bossStreak,
    completedCycles: dailyClearAdvances ? state.completedCycles + 1 : state.completedCycles,
    lastDailyClearAt: dailyClearAdvances ? completedAt : state.lastDailyClearAt,
    recoveryPlan: recoveryProgress.recoveryPlan,
    aiMemory: {
      ...state.aiMemory,
      completedHours: [...state.aiMemory.completedHours, completionHour].slice(-30),
    },
    logs: recoveryProgress.cleared
      ? [createLog('SYS', 'RECOVERY LOOP CLEARED. Accepted proof restored forward momentum.'), ...logs]
      : logs,
  };
  return recalculateDerivedState(completedState);
}

function getDeclaredGateFromProof(note: string | undefined, fallback: string | undefined) {
  const source = note?.trim() || fallback?.trim() || 'first gate declared';
  const cleaned = source
    .replace(/^i\s+(want|need|will|am going)\s+to\s+/i, '')
    .replace(/^my\s+goal\s+is\s+to\s+/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  const words = cleaned.split(/\s+/).filter(Boolean).slice(0, 8).join(' ');

  return words || 'first gate declared';
}

function shouldAdoptDeclaredGateAsFocus(focus: string | undefined) {
  const normalized = focus?.trim().toLowerCase();
  return !normalized || normalized === 'first gate undeclared' || normalized === 'no gate declared';
}

function hasAcceptedProofForCompletion(questId: string, proof?: QuestCompletionProof) {
  if (proof?.decision !== 'accepted') return false;
  if (proof.reviewSource === 'local_rule') return true;
  if (proof.proofSubmissionId) return true;
  return !isRemoteQuestId(questId) && proof.reviewSource === 'ai';
}

function isRemoteQuestId(id: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
}

export function recordProofReview(
  state: GameState,
  questId: string,
  proof: QuestCompletionProof,
  timestamp = Date.now(),
): GameState {
  const quest = state.quests.find((item) => item.id === questId);

  if (!quest || quest.status !== 'pending') {
    return state;
  }

  return {
    ...state,
    quests: state.quests.map((item) =>
      item.id === questId ? applyProofToQuest(item, proof, proof.decision ?? 'needs_more_evidence', timestamp) : item,
    ),
    logs: [
      createLog('AI', `${quest.title} proof reviewed. ${proof.decision ?? 'needs_more_evidence'}.`),
      ...state.logs,
    ],
  };
}

function normalizeProofEvidenceItems(
  input: unknown,
  legacyPhotoPath?: string,
  legacyHasLocalPhoto?: boolean,
): ProofEvidenceItem[] {
  const source = Array.isArray(input) ? input : [];
  const items = source
    .map((raw, index) => normalizeProofEvidenceItem(raw, index))
    .filter((item): item is ProofEvidenceItem => item !== null)
    .slice(0, 3);

  if (items.length > 0) return items;

  const trimmedPath = typeof legacyPhotoPath === 'string' ? legacyPhotoPath.trim() : '';
  if (!trimmedPath && !legacyHasLocalPhoto) return [];

  return [{
    id: trimmedPath ? `legacy-${trimmedPath}` : `legacy-local-${Date.now()}`,
    type: 'image',
    storage_path: trimmedPath || undefined,
    uploaded: Boolean(trimmedPath),
    local_only: !trimmedPath,
    upload_status: trimmedPath ? 'uploaded' : 'local',
    source: 'library',
    picked_at: Date.now(),
  }];
}

function normalizeProofEvidenceItem(raw: unknown, index: number): ProofEvidenceItem | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const item = raw as Partial<ProofEvidenceItem> & Record<string, unknown>;
  const localUri = typeof item.local_uri === 'string' && item.local_uri.trim().length > 0
    ? item.local_uri.trim()
    : undefined;
  const storagePath = typeof item.storage_path === 'string' && item.storage_path.trim().length > 0
    ? item.storage_path.trim()
    : undefined;

  if (!localUri && !storagePath) return null;

  const uploadStatus = item.upload_status === 'uploaded'
    || item.upload_status === 'uploading'
    || item.upload_status === 'failed'
    || item.upload_status === 'local'
    ? item.upload_status
    : storagePath
    ? 'uploaded'
    : 'local';

  return {
    id: typeof item.id === 'string' && item.id.trim().length > 0
      ? item.id.trim()
      : `${Date.now()}-${index}`,
    type: 'image',
    ...(localUri ? { local_uri: localUri } : {}),
    ...(storagePath ? { storage_path: storagePath } : {}),
    uploaded: typeof item.uploaded === 'boolean' ? item.uploaded : Boolean(storagePath),
    local_only: typeof item.local_only === 'boolean' ? item.local_only : !storagePath,
    upload_status: uploadStatus,
    source: item.source === 'camera' || item.source === 'library' ? item.source : 'library',
    picked_at: Number.isFinite(item.picked_at) ? Number(item.picked_at) : Date.now(),
    ...(Number.isFinite(item.width) ? { width: Math.max(0, Math.trunc(Number(item.width))) } : {}),
    ...(Number.isFinite(item.height) ? { height: Math.max(0, Math.trunc(Number(item.height))) } : {}),
    ...(typeof item.file_name === 'string' ? { file_name: item.file_name.slice(0, 120) } : {}),
    ...(Number.isFinite(item.file_size) ? { file_size: Math.max(0, Math.trunc(Number(item.file_size))) } : {}),
    ...(typeof item.mime_type === 'string' ? { mime_type: item.mime_type.slice(0, 80) } : {}),
    ...(typeof item.upload_error === 'string' ? { upload_error: item.upload_error.slice(0, 180) } : {}),
  };
}

function applyProofToQuest(
  quest: Quest,
  proof: QuestCompletionProof | undefined,
  fallbackDecision: ProofDecision,
  timestamp: number,
): Quest {
  if (!proof) {
    return {
      ...quest,
      proofDecision: fallbackDecision,
      proofReviewedAt: timestamp,
    };
  }

  const evidenceItems = normalizeProofEvidenceItems(
    proof.evidenceItems,
    proof.photoPath ?? quest.proofPhotoPath,
    proof.hasLocalPhoto ?? quest.hasLocalPhoto,
  );
  const proofPhotoPath = proof.photoPath?.trim()
    || evidenceItems.find((item) => item.storage_path)?.storage_path
    || quest.proofPhotoPath;
  const hasLocalPhoto = proof.hasLocalPhoto
    ?? (evidenceItems.length > 0
      ? evidenceItems.some((item) => item.local_only || item.upload_status !== 'uploaded')
      : quest.hasLocalPhoto);

  return {
    ...quest,
    proofDecision: proof.decision ?? fallbackDecision,
    proofNote: proof.note?.trim() || quest.proofNote,
    timerSeconds: proof.timerSeconds ?? quest.timerSeconds,
    proofQuality: proof.quality ?? quest.proofQuality,
    suggestedNextProof: proof.suggestedNextProof?.trim() || quest.suggestedNextProof,
    proofSource: proof.reviewSource ?? quest.proofSource,
    proofSubmissionId: proof.proofSubmissionId ?? quest.proofSubmissionId,
    proofAttemptCount: proof.attemptNumber ?? quest.proofAttemptCount,
    proofPhotoPath,
    hasLocalPhoto,
    proofEvidenceItems: evidenceItems.length > 0 ? evidenceItems : quest.proofEvidenceItems,
    proofEvidenceCount: proof.evidenceCount ?? (evidenceItems.length > 0 ? evidenceItems.length : quest.proofEvidenceCount),
    proofReviewedAt: proof.reviewedAt ?? timestamp,
  };
}

export function failQuest(state: GameState, questId: string): GameState {
  const quest = state.quests.find((item) => item.id === questId);

  if (!quest || quest.status !== 'pending') {
    return state;
  }

  const timestamp = Date.now();

  if (state.activeEffects.shieldCharges > 0) {
    const nextState: GameState = {
      ...state,
      quests: state.quests.map((item) =>
        item.id === questId
          ? { ...item, status: 'failed', proofDecision: 'rejected', proofReviewedAt: timestamp }
          : item,
      ),
      activeEffects: {
        ...state.activeEffects,
        shieldCharges: state.activeEffects.shieldCharges - 1,
      },
      dailyStreak: 0,
      proofStreak: 0,
      bossStreak: quest.difficulty === 'boss' ? 0 : state.bossStreak,
      failedQuestCount: state.failedQuestCount + 1,
      recoveryPlan: createRecoveryPlan(state, {
        reason: 'quest_failed',
        failedQuests: [quest],
        timestamp,
      }),
      logs: [
        createLog('ERR', `${quest.title} failed. SHIELD consumed. Penalty blocked.`),
        ...buildBossGateResultLogDrafts(quest, 'failed', 0).map((log) => createLog(log.type, log.text)),
        createLog('AI', 'Failure recorded. Shield blocked the penalty, but proof was still missing.'),
        ...state.logs,
      ],
    };

    return recalculateDerivedState(nextState);
  }

  const xpLoss = calculateQuestPenalty(state, quest);
  const statLoss = calculateStatLoss(state, quest);
  const nextXp = Math.max(0, state.xp - xpLoss);
  const nextLevel = calculateLevel(nextXp);
  const nextAllocation = clearAllocationAfterLevelDrop(state, nextLevel);

  const nextHp = Math.max(1, state.hp - calculateHpDamage(state, quest.stake * 7));
  const nextStamina = spendStamina(state, quest.stake * 4);
  const nextState: GameState = {
    ...state,
    quests: state.quests.map((item) =>
      item.id === questId
        ? { ...item, status: 'failed', proofDecision: 'rejected', proofReviewedAt: timestamp }
        : item,
    ),
    stats: adjustStat(state.stats, quest.statKey, -statLoss),
    xp: nextXp,
    level: nextLevel,
    unallocatedStatPoints: nextAllocation.unallocatedStatPoints,
    unallocatedSkillPoints: nextAllocation.unallocatedSkillPoints,
    pendingAllocation: nextAllocation.pendingAllocation,
    hp: nextHp,
    stamina: nextStamina,
    dailyStreak: 0,
    proofStreak: 0,
    bossStreak: quest.difficulty === 'boss' ? 0 : state.bossStreak,
    failedQuestCount: state.failedQuestCount + 1,
    lastPenalty: {
      questCount: 1,
      xpLost: xpLoss,
      statLosses: [{ key: quest.statKey, amount: statLoss }],
      reason: 'quest_failed',
      at: timestamp,
    },
    recoveryPlan: createRecoveryPlan({ ...state, hp: nextHp, stamina: nextStamina }, {
      reason: 'quest_failed',
      failedQuests: [quest],
      timestamp,
    }),
    logs: [
      createLog('ERR', `${quest.title} failed. -${xpLoss} XP. ${quest.statKey} -${statLoss}.`),
      ...buildBossGateResultLogDrafts(quest, 'failed', 0).map((log) => createLog(log.type, log.text)),
      createLog('AI', 'Failure recorded. Penalty applied. The System needs proof, not only intention.'),
      ...state.logs,
    ],
  };

  return recalculateDerivedState(nextState);
}

export function runDailyReset(state: GameState, timestamp = Date.now()): GameState {
  const pendingQuests = state.quests.filter((quest) => quest.status === 'pending' && quest.dueAt <= timestamp);

  if (pendingQuests.length === 0) {
    return {
      ...state,
      lastResetAt: timestamp,
      lastPenalty: null,
      logs: [createLog('SYS', 'Daily reset complete. No unfinished quests found.'), ...state.logs],
    };
  }

  const shieldedCount = Math.min(state.activeEffects.shieldCharges, pendingQuests.length);
  const unshieldedQuests = pendingQuests.slice(shieldedCount);
  const failedBossQuest = pendingQuests.some((quest) => quest.difficulty === 'boss');
  const appliedPenaltyXp = unshieldedQuests.reduce((sum, quest) => sum + calculateQuestPenalty(state, quest), 0);
  const hpDamage = unshieldedQuests.reduce((sum) => sum + calculateHpDamage(state, 8), 0);
  const staminaDamage = unshieldedQuests.length * 5;
  const nextXp = Math.max(0, state.xp - appliedPenaltyXp);
  const nextLevel = calculateLevel(nextXp);
  const nextAllocation = clearAllocationAfterLevelDrop(state, nextLevel);
  const penalizedStats = pendingQuests.reduce((stats, quest, index) => {
    const shielded = index < shieldedCount;
    return shielded ? stats : adjustStat(stats, quest.statKey, -calculateStatLoss(state, quest));
  }, state.stats);
  const statLossMap = pendingQuests.reduce<Record<StatKey, number>>((acc, quest, index) => {
    const shielded = index < shieldedCount;
    if (shielded) return acc;
    const amount = calculateStatLoss(state, quest);
    acc[quest.statKey] = (acc[quest.statKey] ?? 0) + amount;
    return acc;
  }, {} as Record<StatKey, number>);
  const lastPenalty: PenaltyDetails = {
    questCount: pendingQuests.length,
    xpLost: appliedPenaltyXp,
    statLosses: (Object.entries(statLossMap) as Array<[StatKey, number]>).map(([key, amount]) => ({ key, amount })),
    reason: 'daily_reset',
    at: timestamp,
  };
  const bossResultLogs = pendingQuests
    .flatMap((quest) => buildBossGateResultLogDrafts(quest, 'failed', 0))
    .map((log) => createLog(log.type, log.text));
  const nextHp = hpDamage > 0 ? Math.max(1, state.hp - hpDamage) : state.hp;
  const nextStamina = spendStamina(state, staminaDamage);

  const nextState: GameState = {
    ...state,
    quests: state.quests.map((quest) =>
      quest.status === 'pending' && quest.dueAt <= timestamp
        ? { ...quest, status: 'failed', proofDecision: 'rejected', proofReviewedAt: timestamp }
        : quest,
    ),
    stats: penalizedStats,
    xp: nextXp,
    level: nextLevel,
    unallocatedStatPoints: nextAllocation.unallocatedStatPoints,
    unallocatedSkillPoints: nextAllocation.unallocatedSkillPoints,
    pendingAllocation: nextAllocation.pendingAllocation,
    hp: nextHp,
    stamina: nextStamina,
    activeEffects: {
      ...state.activeEffects,
      shieldCharges: Math.max(0, state.activeEffects.shieldCharges - pendingQuests.length),
    },
    dailyStreak: 0,
    proofStreak: 0,
    bossStreak: failedBossQuest ? 0 : state.bossStreak,
    failedQuestCount: state.failedQuestCount + pendingQuests.length,
    lastResetAt: timestamp,
    lastPenalty,
    recoveryPlan: createRecoveryPlan({ ...state, hp: nextHp, stamina: nextStamina }, {
      reason: 'daily_reset',
      failedQuests: pendingQuests,
      timestamp,
    }),
    logs: [
      createLog('ERR', `DAILY RESET CONSEQUENCE: ${pendingQuests.length} unfinished quest(s) failed. -${appliedPenaltyXp} XP.`),
      ...bossResultLogs,
      createLog('AI', 'Daily cycle closed. Penalties have been applied.'),
      ...state.logs,
    ],
  };

  return recalculateDerivedState(nextState);
}

export function allocateLevelUp(state: GameState, input: AllocationInput): GameState {
  return applyLevelAllocation(state, input, {
    adjustStat,
    createLog,
    recalculateDerivedState,
  });
}

function clearAllocationAfterLevelDrop(state: GameState, nextLevel: number) {
  if (!state.pendingAllocation || nextLevel >= state.pendingAllocation.level) {
    return {
      unallocatedStatPoints: state.unallocatedStatPoints,
      unallocatedSkillPoints: state.unallocatedSkillPoints,
      pendingAllocation: state.pendingAllocation,
    };
  }

  return {
    unallocatedStatPoints: 0,
    unallocatedSkillPoints: 0,
    pendingAllocation: null,
  };
}

function closeOverduePendingQuests(state: GameState, timestamp: number): GameState {
  return state.quests.some((quest) => quest.status === 'pending' && quest.dueAt <= timestamp)
    ? runDailyReset(state, timestamp)
    : state;
}

export function useSkill(state: GameState, skillKey: SkillKey, questId?: string, timestamp = Date.now()): GameState {
  const settledState = recoverResources(closeOverduePendingQuests(state, timestamp), timestamp);
  const skill = settledState.skills.find((item) => item.key === skillKey);

  if (!skill || !skill.unlocked) {
    throw new Error(`${skillKey} is locked.`);
  }

  if (skill.type !== 'active') {
    throw new Error(`${skillKey} is passive.`);
  }

  if (!hasActiveSkillHandler(skill.key)) {
    throw new Error(`${skillKey} has no active handler.`);
  }

  if (skill.cooldownUntil && skill.cooldownUntil > timestamp) {
    throw new Error(`${skillKey} is cooling down.`);
  }

  const mpCost = calculateSkillMpCost(settledState, skill);
  const cooldownHours = calculateSkillCooldownHours(settledState, skill);
  const targetQuest = skillKey === 'BREAKDOWN' || skillKey === 'REROLL'
    ? getPendingSkillTarget(settledState, questId)
    : undefined;

  if ((skillKey === 'BREAKDOWN' || skillKey === 'REROLL') && !targetQuest) {
    return settledState;
  }

  if (skillKey === 'TIME_EXTEND' && !settledState.quests.some((quest) => quest.status === 'pending')) {
    return settledState;
  }

  if (settledState.mp < mpCost) {
    throw new Error(`Not enough MP for ${skillKey}.`);
  }

  const cooldownUntil = timestamp + cooldownHours * 60 * 60 * 1000;
  let nextState: GameState = {
    ...settledState,
    mp: settledState.mp - mpCost,
    skills: settledState.skills.map((item) =>
      item.key === skillKey ? { ...item, cooldownUntil } : item,
    ),
  };

  if (skillKey === 'OVERDRIVE') {
    nextState = {
      ...nextState,
      activeEffects: {
        ...nextState.activeEffects,
        overdriveCharges: nextState.activeEffects.overdriveCharges + skill.level,
      },
      logs: [createLog('SYS', 'OVERDRIVE ACTIVE. Next accepted quest EXP will be amplified.'), ...nextState.logs],
    };
  }

  if (skillKey === 'SHIELD') {
    nextState = {
      ...nextState,
      activeEffects: {
        ...nextState.activeEffects,
        shieldCharges: nextState.activeEffects.shieldCharges + skill.level + getShieldBonusCharges(nextState),
      },
      logs: [createLog('SYS', 'SHIELD ACTIVE. Next failure penalty will be blocked.'), ...nextState.logs],
    };
  }

  if (skillKey === 'TIME_EXTEND') {
    const extendHours = getTimeExtendHours(skill);
    nextState = {
      ...nextState,
      quests: nextState.quests.map((quest) =>
        quest.status === 'pending' ? { ...quest, dueAt: quest.dueAt + extendHours * 60 * 60 * 1000 } : quest,
      ),
      logs: [createLog('SYS', `TIME EXTEND ACCEPTED. Active deadlines moved by +${extendHours} hours.`), ...nextState.logs],
    };
  }

  if (skillKey === 'BREAKDOWN') {
    const targetId = targetQuest?.id;
    nextState = {
      ...nextState,
      quests: nextState.quests.map((quest) =>
        quest.id === targetId && quest.status === 'pending'
          ? {
              ...quest,
              breakdown: buildBreakdownSteps(quest, skill.level),
            }
          : quest,
      ),
      logs: [createLog('AI', 'Breakdown complete. The quest is now split into smaller steps.'), ...nextState.logs],
    };
  }

  if (skillKey === 'REROLL') {
    const targetId = targetQuest?.id;
    nextState = {
      ...nextState,
      quests: nextState.quests.map((quest) =>
        quest.id === targetId && quest.status === 'pending' ? createRerollQuest(quest, nextState.questCycle, skill.level) : quest,
      ),
      logs: [createLog('AI', 'Reroll complete. One quest was replaced with a smaller quest.'), ...nextState.logs],
    };
  }

  return recalculateDerivedState(nextState);
}

function getPendingSkillTarget(state: GameState, questId?: string) {
  if (questId) {
    return state.quests.find((quest) => quest.id === questId && quest.status === 'pending');
  }

  return state.quests.find((quest) => quest.status === 'pending');
}

function buildBreakdownSteps(quest: Quest, level: number) {
  const steps = [
    `Prepare the environment for ${quest.title}.`,
    'Execute one focused block with distractions removed.',
    'Submit proof before the failure window closes.',
  ];

  if (level >= 2) {
    steps.splice(2, 0, 'Capture the finish state before moving to the next task.');
  }

  if (level >= 3) {
    steps.splice(1, 0, 'Name the blocker and the smallest fallback action.');
  }

  return steps;
}

function getTimeExtendHours(skill: Skill) {
  return Math.max(1, skill.level) * 2;
}

function recoverResources(state: GameState, timestamp: number): GameState {
  const recoveredMp = getRecoveredMp(state, timestamp);
  const recoveredStamina = getRecoveredStamina(state, timestamp);

  if (recoveredMp === state.mp && recoveredStamina === state.stamina) {
    return { ...state, lastTickAt: timestamp };
  }

  return {
    ...state,
    mp: recoveredMp,
    stamina: recoveredStamina,
    lastTickAt: timestamp,
  };
}

export function getRecoveredMp(state: Pick<GameState, 'mp' | 'maxMp' | 'lastTickAt'>, timestamp = Date.now()) {
  const lastTickAt = state.lastTickAt ?? timestamp;
  const elapsedHours = Math.floor(Math.max(0, timestamp - lastTickAt) / (60 * 60 * 1000));
  return Math.min(state.maxMp, state.mp + elapsedHours * 8);
}

export function getRecoveredStamina(state: Pick<GameState, 'stamina' | 'maxStamina' | 'lastTickAt'>, timestamp = Date.now()) {
  const lastTickAt = state.lastTickAt ?? timestamp;
  const elapsedHours = Math.floor(Math.max(0, timestamp - lastTickAt) / (60 * 60 * 1000));
  const bonus = 'stats' in state && 'titles' in state && 'skills' in state
    ? getStaminaRecoveryBonusPerHour(state as GameState)
    : 0;
  return Math.min(state.maxStamina, state.stamina + elapsedHours * (STAMINA_RECOVERY_PER_HOUR + bonus));
}

function hasActiveSkillHandler(skillKey: SkillKey) {
  return ['OVERDRIVE', 'SHIELD', 'TIME_EXTEND', 'BREAKDOWN', 'REROLL'].includes(skillKey);
}

export function updateActiveTab(state: GameState, activeTab: TabKey): GameState {
  return { ...state, activeTab };
}

export function normalizeSavedState(state: Partial<GameState>): GameState {
  const empty = createEmptyState();
  const validTabs: TabKey[] = ['Status', 'Quests', 'Skills', 'Log', 'Chat', 'Settings'];
  const activeTab = state.activeTab && validTabs.includes(state.activeTab as TabKey)
    ? (state.activeTab as TabKey)
    : 'Status';
  const stats = Array.isArray(state.stats) ? mergeStats(state.stats) : empty.stats;
  const profile = state.profile ? normalizeProfile(state.profile as Profile) : null;
  const merged = {
    ...empty,
    ...state,
    stats,
    skills: Array.isArray(state.skills) ? mergeSkills(state.skills) : empty.skills,
    titles: Array.isArray(state.titles) ? mergeTitles(state.titles) : empty.titles,
    quests: Array.isArray(state.quests)
      ? state.quests.map(normalizeSavedQuest).filter((quest): quest is Quest => quest !== null)
      : empty.quests,
    activeEffects: {
      ...empty.activeEffects,
      ...state.activeEffects,
    },
    activeTab,
    profile,
    systemProtocol: normalizeSystemProtocol(state.systemProtocol, profile, stats),
    pendingAllocation: state.pendingAllocation ?? null,
    aiMemory: normalizeAiMemory(state.aiMemory, stats),
    recoveryPlan: normalizeRecoveryPlan(state.recoveryPlan),
  } as GameState;

  return recalculateDerivedState(merged);
}

function normalizeSavedQuest(raw: unknown, index: number): Quest | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }

  const quest = raw as Partial<Quest> & Record<string, unknown>;
  const difficulty = normalizeQuestDifficulty(quest.difficulty);
  const verify = normalizeQuestVerify(quest);
  const dueAt = normalizeQuestDueAt(quest.dueAt ?? quest.due_at);
  const legacyProofPhotoPath = typeof quest.proofPhotoPath === 'string'
    ? quest.proofPhotoPath
    : typeof quest.proof_photo_path === 'string'
    ? quest.proof_photo_path
    : undefined;
  const legacyHasLocalPhoto = typeof quest.hasLocalPhoto === 'boolean'
    ? quest.hasLocalPhoto
    : typeof quest.has_local_photo === 'boolean'
    ? quest.has_local_photo
    : undefined;
  const evidenceItems = normalizeProofEvidenceItems(
    quest.proofEvidenceItems ?? quest.proof_evidence_items ?? quest.evidence_items,
    legacyProofPhotoPath,
    legacyHasLocalPhoto,
  );

  return {
    id: normalizeText(quest.id, `restored-quest-${index + 1}`),
    title: replaceHardStarterText(quest.title, 'Restored quest'),
    description: replaceHardStarterText(quest.description, 'Complete this quest and submit proof.'),
    statKey: normalizeStatKey(quest.statKey ?? quest.stat_key),
    xpReward: clampXp(difficulty, normalizeNumber(quest.xpReward ?? quest.xp_reward, 100)),
    stake: Math.max(1, Math.min(10, normalizeNumber(quest.stake, 1))),
    verify: replaceHardStarterText(verify, 'Submit a short proof note.'),
    penalty: replaceHardStarterText(quest.penalty, 'In-app XP loss, stat decay, and streak interruption.'),
    reasoning: replaceHardStarterText(quest.reasoning ?? quest.ai_reasoning, 'Restored from account backup.'),
    status: normalizeQuestStatus(quest.status),
    difficulty,
    dueAt,
    proofDecision: normalizeProofDecision(quest.proofDecision ?? quest.proof_decision),
    proofPolicy: normalizeQuestProofPolicy(quest.proofPolicy ?? quest.proof_policy, {
      title: quest.title,
      verificationRequirements: quest.verification_requirements ?? verify,
      difficulty,
    }),
    ...(typeof quest.proofNote === 'string' ? { proofNote: quest.proofNote } : {}),
    ...(Number.isFinite(quest.timerSeconds) ? { timerSeconds: Math.max(0, Math.trunc(Number(quest.timerSeconds))) } : {}),
    ...(normalizeProofQuality(quest.proofQuality) ? { proofQuality: normalizeProofQuality(quest.proofQuality) } : {}),
    ...(typeof quest.suggestedNextProof === 'string' ? { suggestedNextProof: quest.suggestedNextProof } : {}),
    ...(quest.proofSource === 'ai' || quest.proofSource === 'local' || quest.proofSource === 'local_rule' || quest.proofSource === 'legacy' ? { proofSource: quest.proofSource } : {}),
    ...(typeof quest.proofSubmissionId === 'string' ? { proofSubmissionId: quest.proofSubmissionId } : {}),
    ...(Number.isFinite(quest.proofAttemptCount) ? { proofAttemptCount: Math.max(0, Math.trunc(Number(quest.proofAttemptCount))) } : {}),
    ...(legacyProofPhotoPath ? { proofPhotoPath: legacyProofPhotoPath } : {}),
    ...(typeof legacyHasLocalPhoto === 'boolean' ? { hasLocalPhoto: legacyHasLocalPhoto } : {}),
    ...(evidenceItems.length > 0 ? { proofEvidenceItems: evidenceItems, proofEvidenceCount: evidenceItems.length } : {}),
    ...(Number.isFinite(quest.proofReviewedAt) ? { proofReviewedAt: Number(quest.proofReviewedAt) } : {}),
    ...(Array.isArray(quest.breakdown)
      ? { breakdown: quest.breakdown.map((item) => replaceHardStarterText(item)).filter(Boolean).slice(0, 6) }
      : {}),
    ...(normalizeAiRewardProfile((quest.rewardProfile ?? quest.reward_profile) as GeneratedQuestInput['reward_profile'])
      ? { rewardProfile: normalizeAiRewardProfile((quest.rewardProfile ?? quest.reward_profile) as GeneratedQuestInput['reward_profile']) }
      : {}),
  };
}

function normalizeQuestVerify(quest: Partial<Quest> & Record<string, unknown>) {
  if (typeof quest.verify === 'string') {
    return quest.verify;
  }

  if (Array.isArray(quest.verification_requirements)) {
    return quest.verification_requirements.filter((item) => typeof item === 'string').join(' / ');
  }

  return 'Submit a short proof note.';
}

function normalizeQuestDueAt(input: unknown) {
  if (typeof input === 'number' && Number.isFinite(input)) {
    return input;
  }

  if (typeof input === 'string') {
    const parsed = Date.parse(input);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  return calculateCycleDeadline();
}

function normalizeQuestStatus(input: unknown): QuestStatus {
  return input === 'pending' || input === 'complete' || input === 'failed' ? input : 'pending';
}

function normalizeQuestDifficulty(input: unknown): QuestDifficulty {
  return input === 'easy' || input === 'normal' || input === 'hard' || input === 'boss' ? input : 'normal';
}

function normalizeProofDecision(input: unknown): ProofDecision {
  return input === 'accepted' || input === 'rejected' || input === 'needs_more_evidence' || input === 'not_submitted'
    ? input
    : 'not_submitted';
}

function normalizeProofQuality(input: unknown): StoredProofQuality | undefined {
  return input === 'accepted_strong' || input === 'accepted_weak' || input === 'needs_more_detail' || input === 'rejected'
    ? input
    : undefined;
}

function normalizeText(input: unknown, fallback: string) {
  return typeof input === 'string' && input.trim().length > 0 ? input.trim() : fallback;
}

function normalizeNumber(input: unknown, fallback: number) {
  const value = Number(input);
  return Number.isFinite(value) ? value : fallback;
}

function normalizeStatKey(input: unknown): StatKey {
  return input === 'STR' || input === 'AGI' || input === 'VIT' || input === 'INT' || input === 'SNS' || input === 'CHA'
    ? input
    : 'INT';
}

function replaceHardStarterText(input: unknown, fallback = '') {
  return normalizeText(input, fallback)
    .replace(/observe and calibrate/gi, 'build discipline')
    .replace(/calibration/gi, 'setup')
    .replace(/calibrate/gi, 'learn')
    .replace(/calibrating/gi, 'learning')
    .replace(/objective/gi, 'quest')
    .replace(/artifact/gi, 'proof');
}

export function getStatBand(value: number): StatBand {
  return statBands.find(({ min, max }) => value >= min && value <= max)?.band ?? statBands[statBands.length - 1].band;
}

export function getSystemPersona(key: SystemPersonaKey): SystemPersona {
  return systemPersonas.find((persona) => persona.key === key) ?? systemPersonas[1];
}

export function getSkillEffectSummary(state: GameState, skillKey: SkillKey) {
  const skill = state.skills.find((item) => item.key === skillKey);

  if (!skill) return 'Skill unavailable.';

  const cost = calculateSkillMpCost(state, skill);
  const cooldown = calculateSkillCooldownHours(state, skill);
  const parts = [
    `INT lowers MP cost (${cost}/${skill.mpCost} MP).`,
    `AGI lowers cooldown (${cooldown}/${skill.cooldownHours}h).`,
  ];

  if (skillKey === 'SHIELD') parts.push(`Level ${skill.level} adds ${Math.max(1, skill.level)} shield charge(s). VIT lowers HP damage.`);
  if (skillKey === 'OVERDRIVE') parts.push(`Level ${skill.level} stores ${Math.max(1, skill.level)} boosted completion charge(s).`);
  if (skillKey === 'BREAKDOWN') parts.push(`Level ${skill.level} creates ${buildBreakdownSteps({ title: 'the quest' } as Quest, skill.level).length} execution step(s).`);
  if (skillKey === 'TIME_EXTEND') parts.push(`Level ${skill.level} adds +${getTimeExtendHours(skill)} hours to pending deadlines.`);
  if (skillKey === 'REROLL') parts.push(`Level ${skill.level} lowers replacement stake by ${Math.max(1, skill.level)}.`);

  return parts.join(' ');
}

export function buildSystemContext(state: GameState) {
  const profile = normalizeProfile(state.profile ?? {});
  const persona = getSystemPersona(profile.systemPersona);
  const protocol = normalizeSystemProtocol(state.systemProtocol, profile, state.stats);

  return {
    persona,
    profile,
    protocol,
    rank: state.rank,
    level: state.level,
    title: state.titles.find((title) => title.key === state.equippedTitleKey && title.unlocked)?.name
      ?? state.titles.find((title) => title.unlocked)?.name
      ?? 'UNRANKED HUNTER',
    statScale: '0-100',
    resources: {
      hp: state.hp,
      maxHp: state.maxHp,
      mp: state.mp,
      maxMp: state.maxMp,
      stamina: state.stamina,
      maxStamina: state.maxStamina,
    },
    stats: state.stats.map((stat) => ({
      ...stat,
      band: getStatBand(stat.value).label,
    })),
    skillEffects: state.skills.map((skill) => ({
      key: skill.key,
      cost: calculateSkillMpCost(state, skill),
      cooldownHours: calculateSkillCooldownHours(state, skill),
    })),
    mechanicModifiers: getMechanicModifiers(state),
    activeQuests: state.quests.filter((quest) => quest.status === 'pending'),
  };
}

export function createLog(type: LogType, text: string): LogEntry {
  return {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    type,
    text,
    timestamp: Date.now(),
  };
}

function calculateSkillMpCost(state: GameState, skill: Skill) {
  const intellect = getStatValue(state, 'INT');
  const discount = Math.min(8, Math.floor(intellect / 10));
  return getSkillMpCost(state, skill, discount);
}

function calculateSkillCooldownHours(state: GameState, skill: Skill) {
  const agility = getStatValue(state, 'AGI');
  const reduction = Math.min(8, Math.floor(agility / 12));
  return getSkillCooldownHours(state, skill, reduction);
}

function getStatValue(state: Pick<GameState, 'stats'>, key: StatKey) {
  return state.stats.find((stat) => stat.key === key)?.value ?? 0;
}

function adjustStat(stats: Stat[], statKey: StatKey, delta: number) {
  return stats.map((stat) =>
    stat.key === statKey
      ? { ...stat, value: Math.max(0, Math.min(100, stat.value + delta)) }
      : stat,
  );
}

function generateQuests(
  profile: Profile,
  cycle: number,
  stats: Stat[],
  introCycle = false,
  memory?: AiMemory,
  timestamp = Date.now(),
  recentPath?: Pick<Quest, 'title' | 'description'>,
): Quest[] {
  const dueAt = calculateCycleDeadline(timestamp, profile.dailyMinutes);

  return buildLocalQuestDrafts({
    profile,
    cycle,
    stats,
    introCycle,
    questCount: 1,
    bossInterval: 7,
    recentPath: recentPath?.title,
    recentPathDescription: recentPath?.description,
    memory: memory ? {
      strongestStat: memory.strongestStat,
      weakestStat: memory.weakestStat,
      preferredQuestStats: memory.preferredQuestStats,
      avoidedQuestStats: memory.avoidedQuestStats,
      preferredProofTypes: memory.preferredProofTypes,
      proofQualityTrend: memory.proofQualityTrend,
      motivatingTone: memory.motivatingTone,
      failureReasons: memory.failureReasons,
      blockers: memory.blockers,
    } : {
      strongestStat: getHighestStatKey(stats),
      weakestStat: getLowestStatKey(stats),
    },
  }).map((quest, index) => createQuestFromLocalDraft(quest, cycle, index, dueAt));
}

function getHighestStatKey(stats: Stat[]) {
  return [...stats].sort((a, b) => b.value - a.value)[0]?.key ?? 'INT';
}

function getLowestStatKey(stats: Stat[]) {
  return [...stats].sort((a, b) => a.value - b.value)[0]?.key ?? 'SNS';
}

function createQuestFromLocalDraft(quest: LocalQuestDraft, cycle: number, index: number, dueAt: number): Quest {
  return {
    title: quest.title,
    description: quest.description,
    statKey: quest.statKey,
    xpReward: clampXp(quest.difficulty, quest.xpReward),
    stake: quest.stake,
    verify: quest.verify,
    penalty: quest.penalty,
    reasoning: quest.reasoning,
    difficulty: quest.difficulty,
    ...(quest.breakdown?.length ? { breakdown: quest.breakdown } : {}),
    ...(quest.rewardProfile ? { rewardProfile: {
      statAllocation: quest.rewardProfile.statAllocation,
      skillFocus: quest.rewardProfile.skillFocus,
      titleSignal: quest.rewardProfile.titleSignal,
      rewardStyle: quest.rewardProfile.rewardStyle,
      reason: quest.rewardProfile.reason,
    } } : {}),
    id: `cycle-${cycle}-quest-${index + 1}`,
    status: 'pending',
    dueAt,
    proofDecision: 'not_submitted',
    proofPolicy: createQuestProofPolicy(quest.proofTypes, quest.difficulty),
  };
}

function createRerollQuest(previous: Quest, cycle: number, level: number): Quest {
  const scale = Math.max(1, level);
  const xpMultiplier = Math.max(0.55, 0.85 - scale * 0.1);

  return {
    ...previous,
    id: `${previous.id}-reroll-${Date.now()}`,
    title: 'Smaller Quest',
    description: `Replace ${previous.title} with a smaller level ${scale} action with proof before reset.`,
    xpReward: clampXp('normal', Math.max(80, Math.round(previous.xpReward * xpMultiplier))),
    stake: Math.max(1, previous.stake - scale),
    reasoning: `The System rerolled the quest with level ${scale} pressure reduction.`,
    status: 'pending',
    difficulty: 'normal',
    proofDecision: 'not_submitted',
    breakdown: undefined,
    dueAt: previous.dueAt,
  };
}

function recalculateDerivedState(state: GameState): GameState {
  const rank = calculateRank(state);
  const unlockedTitles = unlockTitles(state);
  const rewardState = applySystemRewardDrops({ ...state, rank, titles: unlockedTitles }, createLog);
  const resourceCaps = getResourceCaps(rewardState);
  const equippedTitle = getNormalizedEquippedTitleKey(rewardState);
  const resourceState = {
    ...rewardState,
    ...resourceCaps,
    hp: clampResource(rewardState.hp, resourceCaps.maxHp),
    mp: clampResource(rewardState.mp, resourceCaps.maxMp, 0),
    stamina: clampResource(rewardState.stamina, resourceCaps.maxStamina, 0),
    equippedTitleKey: equippedTitle,
  };
  const nextMemory = createMemoryFromState({ ...resourceState, rank });

  return {
    ...resourceState,
    rank,
    aiMemory: nextMemory,
  };
}

function clampResource(value: unknown, max: number, min = 1) {
  const numeric = Number(value);
  const safe = Number.isFinite(numeric) ? numeric : max;
  return Math.max(min, Math.min(max, Math.round(safe)));
}

function getNormalizedEquippedTitleKey(state: Pick<GameState, 'titles' | 'equippedTitleKey'>) {
  if (state.equippedTitleKey && state.titles.some((title) => title.key === state.equippedTitleKey && title.unlocked)) {
    return state.equippedTitleKey;
  }

  return state.titles.find((title) => title.unlocked)?.key ?? null;
}

export function equipTitle(state: GameState, titleKey: TitleKey): GameState {
  const title = state.titles.find((item) => item.key === titleKey);
  if (!title || !title.unlocked) {
    throw new Error('Title is locked.');
  }

  return recalculateDerivedState({
    ...state,
    equippedTitleKey: titleKey,
    logs: [
      createLog('SYS', `TITLE EQUIPPED. ${title.name} is now the active identity signal.`),
      ...state.logs,
    ],
  });
}

function hasTitle(state: GameState, titleKey: TitleKey) {
  return state.titles.some((title) => title.key === titleKey && title.unlocked);
}

function canAdvanceDailyClear(state: GameState, timestamp: number) {
  return state.lastDailyClearAt === null || timestamp - state.lastDailyClearAt >= 24 * 60 * 60 * 1000;
}

function normalizeAiRewardProfile(input: GeneratedQuestInput['reward_profile']): AiRewardProfile | undefined {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return undefined;
  }

  const statAllocation = normalizeRewardStatAllocation(input.stat_allocation);
  const skillFocus = normalizeRewardSkillFocus(input.skill_focus);
  const titleSignal = clampRewardProfileText(input.title_signal, 36);
  const rewardStyle = clampRewardProfileText(input.reward_style, 32);
  const reason = clampRewardProfileText(input.reason, 140);

  if (!statAllocation && !skillFocus && !titleSignal && !rewardStyle && !reason) {
    return undefined;
  }

  return {
    ...(statAllocation ? { statAllocation } : {}),
    ...(skillFocus ? { skillFocus } : {}),
    ...(titleSignal ? { titleSignal } : {}),
    ...(rewardStyle ? { rewardStyle } : {}),
    ...(reason ? { reason } : {}),
  };
}

function normalizeRewardStatAllocation(input: unknown): Partial<Record<StatKey, number>> | undefined {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return undefined;
  }

  const validStatKeys: StatKey[] = ['STR', 'AGI', 'VIT', 'INT', 'SNS', 'CHA'];
  const allocation: Partial<Record<StatKey, number>> = {};

  for (const key of validStatKeys) {
    const value = (input as Partial<Record<StatKey, unknown>>)[key];
    if (value === undefined || value === null) {
      continue;
    }

    const amount = Number(value);
    if (Number.isInteger(amount) && amount >= 0 && amount <= 3) {
      allocation[key] = amount;
    }
  }

  return Object.keys(allocation).length > 0 ? allocation : undefined;
}

function normalizeRewardSkillFocus(input: unknown): SkillKey | undefined {
  if (typeof input !== 'string') {
    return undefined;
  }

  const skillKey = input.trim().toUpperCase();
  return skillCatalog.some((skill) => skill.key === skillKey) ? skillKey : undefined;
}

function clampRewardProfileText(input: unknown, maxLength: number): string | undefined {
  if (typeof input !== 'string') {
    return undefined;
  }

  const value = input.trim();
  if (!value) {
    return undefined;
  }

  return value.length <= maxLength ? value : value.slice(0, maxLength).trim();
}

function mergeStats(stats: Stat[]) {
  return defaultStats.map((defaultStat) => ({
    ...defaultStat,
    ...stats.find((stat) => stat.key === defaultStat.key),
  }));
}

function mergeSkills(skills: Partial<Skill>[]) {
  const coreSkills = skillCatalog.map((defaultSkill) => {
    const savedSkill = skills.find((skill) => skill.key === defaultSkill.key);
    const originAllowsFlavor = savedSkill?.origin === 'ai' || savedSkill?.origin === 'system';
    const level = Math.max(0, Math.min(defaultSkill.maxLevel, Math.trunc(normalizeNumber(savedSkill?.level, defaultSkill.level))));
    const cooldownUntil = typeof savedSkill?.cooldownUntil === 'number' && Number.isFinite(savedSkill.cooldownUntil)
      ? savedSkill.cooldownUntil
      : null;

    return {
      ...defaultSkill,
      level,
      unlocked: typeof savedSkill?.unlocked === 'boolean' ? savedSkill.unlocked : defaultSkill.unlocked,
      cooldownUntil,
      ...(originAllowsFlavor && typeof savedSkill?.name === 'string' ? { name: savedSkill.name } : {}),
      ...(originAllowsFlavor && typeof savedSkill?.icon === 'string' ? { icon: savedSkill.icon } : {}),
      ...(originAllowsFlavor && typeof savedSkill?.desc === 'string' ? { desc: savedSkill.desc } : {}),
      ...(originAllowsFlavor ? { origin: savedSkill.origin } : {}),
    };
  });
  const generatedSkills = skills
    .filter((skill) => !skillCatalog.some((defaultSkill) => defaultSkill.key === skill.key))
    .map(normalizeGeneratedSkill)
    .filter((skill): skill is Skill => skill !== null);

  return [...coreSkills, ...generatedSkills];
}

function normalizeGeneratedSkill(skill: Partial<Skill>): Skill | null {
  if (
    typeof skill.key !== 'string' ||
    typeof skill.name !== 'string' ||
    (skill.type !== 'active' && skill.type !== 'passive') ||
    !Number.isFinite(skill.level) ||
    !Number.isFinite(skill.maxLevel) ||
    !Number.isFinite(skill.mpCost) ||
    !Number.isFinite(skill.cooldownHours)
  ) {
    return null;
  }

  const maxLevel = Math.max(1, Math.trunc(Number(skill.maxLevel)));
  const level = Math.max(0, Math.min(maxLevel, Math.trunc(Number(skill.level))));

  return {
    key: skill.key,
    name: skill.name,
    icon: typeof skill.icon === 'string' ? skill.icon : '✦',
    level,
    maxLevel,
    unlocked: Boolean(skill.unlocked),
    type: skill.type,
    mpCost: Math.max(0, Math.trunc(Number(skill.mpCost))),
    cd: typeof skill.cd === 'string' ? skill.cd : `${Math.max(0, Math.trunc(Number(skill.cooldownHours)))}h`,
    cooldownHours: Math.max(0, Math.trunc(Number(skill.cooldownHours))),
    cooldownUntil: typeof skill.cooldownUntil === 'number' && Number.isFinite(skill.cooldownUntil)
      ? skill.cooldownUntil
      : null,
    unlockRequirement: typeof skill.unlockRequirement === 'string' ? skill.unlockRequirement : 'System reward.',
    desc: typeof skill.desc === 'string' ? skill.desc : 'A restored System skill.',
    origin: skill.origin === 'ai' || skill.origin === 'system' || skill.origin === 'core' ? skill.origin : 'system',
  };
}

function mergeTitles(titles: Title[]) {
  const coreTitles = defaultTitles.map((defaultTitle) => ({
    ...defaultTitle,
    ...titles.find((title) => title.key === defaultTitle.key),
  }));
  const generatedTitles = titles.filter((title) =>
    !defaultTitles.some((defaultTitle) => defaultTitle.key === title.key) &&
    typeof title.key === 'string' &&
    typeof title.name === 'string',
  ).map((title) => ({
    ...title,
    effectType: title.effectType ?? 'flavor' as const,
  }));

  return [...coreTitles, ...generatedTitles];
}

function cloneStats(stats: Stat[]) {
  return stats.map((stat) => ({ ...stat }));
}

function cloneSkills(skills: Skill[]) {
  return skills.map((skill) => ({ ...skill }));
}

function cloneTitles(titles: Title[]) {
  return titles.map((title) => ({ ...title }));
}

function unique<T>(items: T[]) {
  return Array.from(new Set(items));
}
