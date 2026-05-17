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
  sumStatSpend,
} from './systemProgression';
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
  applyBossGateFlavor,
  getBossGateFlavorCandidates,
} from './systemBossGate';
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

export type StatKey = 'STR' | 'AGI' | 'VIT' | 'INT' | 'SNS' | 'CHA';

export type QuestStatus = 'pending' | 'complete' | 'failed';

export type QuestDifficulty = 'easy' | 'normal' | 'hard' | 'boss';

export type ProofDecision = 'accepted' | 'rejected' | 'needs_more_evidence' | 'not_submitted';

export type LogType = 'SYS' | 'ACK' | 'ERR' | 'AI' | 'RANK' | 'USER';

export type TabKey = 'Status' | 'Quests' | 'Skills' | 'Log' | 'Chat' | 'Settings';

export type SkillKey = string;

export type SystemPersonaKey = 'MONARCH' | 'TACTICIAN' | 'MENTOR' | 'RIVAL';
export type BaselineKey = 'beginner' | 'intermediate' | 'advanced';
export type PressureLevel = 'low' | 'standard' | 'hard';
export type ProofStyle = 'note' | 'photo' | 'timer' | 'mixed';
export type ProofType = 'note' | 'photo' | 'timer' | 'screenshot';
export type MotivatingTone = 'firm' | 'steady' | 'recovery' | 'urgent';
export type FailureReason = 'proof_rejected' | 'missed_reset' | 'quest_too_large' | 'boss_gate';

export type Profile = {
  name: string;
  focus: string;
  goals: string[];
  systemPersona: SystemPersonaKey;
  baseline: BaselineKey;
  pressureLevel: PressureLevel;
  dailyMinutes: number;
  proofStyle: ProofStyle;
};

export type Stat = {
  key: StatKey;
  label: string;
  value: number;
};

export type Quest = {
  id: string;
  title: string;
  description: string;
  statKey: StatKey;
  xpReward: number;
  stake: number;
  verify: string;
  penalty: string;
  reasoning: string;
  status: QuestStatus;
  difficulty: QuestDifficulty;
  dueAt: number;
  proofDecision: ProofDecision;
  proofNote?: string;
  timerSeconds?: number;
  breakdown?: string[];
};

export type GeneratedQuestInput = {
  id?: string;
  title: string;
  description: string;
  stat_key: StatKey;
  difficulty: QuestDifficulty;
  xp_reward: number;
  stake: number;
  verification_requirements: string[];
  ai_reasoning: string;
  due_at?: string;
};

export type Skill = {
  key: SkillKey;
  name: string;
  icon: string;
  level: number;
  maxLevel: number;
  unlocked: boolean;
  type: 'active' | 'passive';
  mpCost: number;
  cd: string;
  cooldownHours: number;
  cooldownUntil: number | null;
  unlockRequirement: string;
  desc: string;
  origin?: 'core' | 'system' | 'ai';
};

export type SystemPersona = {
  key: SystemPersonaKey;
  name: string;
  archetype: string;
  tone: string;
  chatDirective: string;
  questDirective: string;
};

export type SystemProtocol = {
  version: 1;
  playerClass: string;
  currentArc: string;
  hiddenTrial: string;
  statDoctrine: string;
  rankPath: string[];
  questDoctrine: string[];
  rewardDoctrine: string[];
  penaltyDoctrine: string[];
  proofRules: string[];
  skillTreeFocus: string[];
  systemVoice: string;
  safetyLimits: string[];
  tokenBudget: {
    protocolMaxBytes: number;
    snapshotMaxBytes: number;
    eventMaxBytes: number;
    totalMaxBytes: number;
  };
  updatedAt: number;
};

export type SystemEventType =
  | 'quest_completed'
  | 'level_up'
  | 'title_unlocked'
  | 'daily_reset'
  | 'proof_reviewed'
  | 'daily_clear';

export type SystemProtocolPatch = Partial<Pick<
  SystemProtocol,
  'currentArc' | 'hiddenTrial' | 'questDoctrine' | 'skillTreeFocus' | 'systemVoice'
>>;

export type SystemDirective = {
  notificationTitle: string;
  systemMessage: string;
  nextAction: string;
  unlockHint: string;
  protocolPatch?: SystemProtocolPatch;
};

export type SystemRewardFlavor = {
  kind: 'title' | 'skill';
  key: string;
  name?: string;
  icon?: string;
  desc?: string;
  effect?: string;
};

export type SystemEvolutionFlavor = {
  kind: 'class' | 'skill';
  key: string;
  name?: string;
  icon?: string;
  desc?: string;
  effect?: string;
  branch?: string;
};

export type SystemEvolutionCandidate = {
  kind: 'class' | 'skill';
  key: string;
  trigger: string;
  fallback: {
    name: string;
    icon?: string;
    desc: string;
    effect?: string;
    branch?: string;
  };
};

export type BossGateFlavor = {
  key: string;
  title?: string;
  description?: string;
  verify?: string;
  reasoning?: string;
};

export type BossGateFlavorCandidate = {
  key: string;
  trigger: string;
  fallback: {
    title: string;
    description: string;
    verify: string;
    reasoning: string;
  };
};

export type AiPayloadTask = 'generate_quests' | 'chat' | 'review_proof' | 'director_update';

export type AiPayloadEvent = {
  type: string | SystemEventType;
  summary: string;
  questId?: string;
  proofDecision?: ProofDecision;
  xpDelta?: number;
};

export type StatBand = {
  label: 'Dormant' | 'Novice' | 'Trained' | 'Adept' | 'Elite' | 'Master';
  range: string;
  description: string;
};

export type TitleKey = string;

export type Title = {
  key: TitleKey;
  name: string;
  icon?: string;
  unlocked: boolean;
  desc: string;
  effect: string;
  origin?: 'core' | 'system' | 'ai';
};

export type TitleProgress = {
  current: number;
  target: number;
  label: string;
  complete: boolean;
};

export type ActiveEffects = {
  shieldCharges: number;
  overdriveCharges: number;
};

export type LevelAllocation = {
  id: string;
  level: number;
  statPoints: number;
  skillPoints: number;
  completed: boolean;
};

export type AllocationInput = {
  stats: Partial<Record<StatKey, number>>;
  skillKey?: SkillKey;
  skillKeys?: SkillKey[];
};

export type PenaltyDetails = {
  questCount: number;
  xpLost: number;
  statLosses: Array<{ key: StatKey; amount: number }>;
  reason: 'daily_reset' | 'quest_failed';
  at: number;
};

export type AiMemory = {
  bestCompletionHour: number | null;
  repeatedFailures: string[];
  preferredQuestStats: StatKey[];
  avoidedQuestStats: StatKey[];
  preferredProofTypes: ProofType[];
  motivatingTone: MotivatingTone;
  failureReasons: FailureReason[];
  proofQualityTrend: 'unknown' | 'weak' | 'steady' | 'strong';
  strongestStat: StatKey;
  weakestStat: StatKey;
  blockers: string[];
  completedHours: number[];
};

export type SystemMemorySummary = {
  bestCompletionTime: string;
  strongestHabit: string;
  repeatedBlocker: string;
  preferredProof: string;
};

export type LogEntry = {
  id: string;
  type: LogType;
  text: string;
  timestamp: number;
};

export type GameState = {
  profile: Profile | null;
  systemProtocol: SystemProtocol;
  stats: Stat[];
  skills: Skill[];
  titles: Title[];
  activeEffects: ActiveEffects;
  quests: Quest[];
  logs: LogEntry[];
  level: number;
  rank: string;
  xp: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  activeTab: TabKey;
  scanComplete: boolean;
  questCycle: number;
  dailyResetHour: number;
  timezoneOffsetMinutes: number;
  unallocatedStatPoints: number;
  unallocatedSkillPoints: number;
  pendingAllocation: LevelAllocation | null;
  dailyStreak: number;
  proofStreak: number;
  bossStreak: number;
  completedCycles: number;
  failedQuestCount: number;
  respecCredits: number;
  aiMemory: AiMemory;
  lastResetAt: number | null;
  lastTickAt: number | null;
  lastQuestGenAt: number | null;
  bootShown: boolean;
  lastPenalty: PenaltyDetails | null;
  lastDirective: SystemDirective | null;
};

function capLogs(logs: LogEntry[]): LogEntry[] {
  return logs.length > LOG_CAP ? logs.slice(0, LOG_CAP) : logs;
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
    bootShown: false,
    lastPenalty: null,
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

  return {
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
  };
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
  const dueAt = calculateCycleDeadline();
  const quests = generatedQuests.map((quest, index) => createQuestFromGeneratedInput(quest, 1, index, dueAt));

  return recalculateDerivedState({
    ...base,
    profile: normalizedProfile,
    systemProtocol,
    stats,
    quests,
    scanComplete: true,
    questCycle: 1,
    lastQuestGenAt: Date.now(),
    logs: [
      createLog('AI', `AI quests created. ${quests.length} quest(s) received from The System.`),
      createLog('SYS', 'PROFILE SCAN COMPLETE. Remote parameters recorded.'),
    ],
  });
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
  };
}

export function regenerateQuests(state: GameState): GameState {
  if (!state.profile) {
    return state;
  }

  const nextCycle = state.questCycle + 1;
  const quests = generateQuests(state.profile, nextCycle, state.stats);

  return recalculateDerivedState({
    ...state,
    activeTab: 'Quests',
    questCycle: nextCycle,
    quests,
    lastQuestGenAt: Date.now(),
    logs: [
      createLog('SYS', `QUEST CYCLE ${nextCycle} GENERATED. Previous pending data archived locally.`),
      ...state.logs,
    ],
  });
}

export function completeQuest(state: GameState, questId: string): GameState {
  const quest = state.quests.find((item) => item.id === questId);

  if (!quest || quest.status !== 'pending') {
    return state;
  }

  const titleMultiplier = hasTitle(state, 'THE_PERSISTENT') ? 1.05 : 1;
  const overdriveMultiplier = state.activeEffects.overdriveCharges > 0 ? 1.5 : 1;
  const xpReward = Math.round(clampXp(quest.difficulty, quest.xpReward) * titleMultiplier * overdriveMultiplier);
  const nextXp = state.xp + xpReward;
  const nextLevel = calculateLevel(nextXp);
  const rankedUp = calculateRank({ ...state, level: nextLevel }) !== state.rank;
  const allocation = calculateAllocationReward(state.level, nextLevel);
  const allQuestsComplete = state.quests.every((item) =>
    item.id === questId ? true : item.status === 'complete',
  );
  const pendingAllocation = mergePendingAllocation(state.pendingAllocation, nextLevel, allocation);
  const logs = [
    createLog('ACK', `${quest.title} complete. +${xpReward} XP. ${quest.statKey} discipline recorded.`),
    createLog('AI', `RESULT ACCEPTED. ${quest.statKey} growth path reinforced. Continue until resistance becomes baseline.`),
    ...(allocation.statPoints > 0 ? [createLog('RANK', `LEVEL UP READY. Choose points for level ${nextLevel}.`)] : []),
    ...(rankedUp ? [createLog('RANK', 'Rank up ready.')] : []),
    ...state.logs,
  ];
  const completionHour = new Date().getHours();

  return recalculateDerivedState({
    ...state,
    quests: state.quests.map((item) =>
      item.id === questId ? { ...item, status: 'complete', proofDecision: 'accepted' } : item,
    ),
    xp: nextXp,
    level: nextLevel,
    hp: Math.min(state.maxHp, state.hp + 3),
    mp: Math.max(0, state.mp - 4),
    activeEffects: {
      ...state.activeEffects,
      overdriveCharges: Math.max(0, state.activeEffects.overdriveCharges - 1),
    },
    unallocatedStatPoints: state.unallocatedStatPoints + allocation.statPoints,
    unallocatedSkillPoints: state.unallocatedSkillPoints + allocation.skillPoints,
    pendingAllocation,
    dailyStreak: allQuestsComplete ? state.dailyStreak + 1 : state.dailyStreak,
    proofStreak: state.proofStreak + 1,
    bossStreak: quest.difficulty === 'boss' ? state.bossStreak + 1 : state.bossStreak,
    completedCycles: allQuestsComplete ? state.completedCycles + 1 : state.completedCycles,
    aiMemory: {
      ...state.aiMemory,
      completedHours: [...state.aiMemory.completedHours, completionHour].slice(-30),
    },
    logs,
  });
}

export function failQuest(state: GameState, questId: string): GameState {
  const quest = state.quests.find((item) => item.id === questId);

  if (!quest || quest.status !== 'pending') {
    return state;
  }

  if (state.activeEffects.shieldCharges > 0) {
    return recalculateDerivedState({
      ...state,
      quests: state.quests.map((item) =>
        item.id === questId ? { ...item, status: 'failed', proofDecision: 'rejected' } : item,
      ),
      activeEffects: {
        ...state.activeEffects,
        shieldCharges: state.activeEffects.shieldCharges - 1,
      },
      dailyStreak: 0,
      proofStreak: 0,
      bossStreak: quest.difficulty === 'boss' ? 0 : state.bossStreak,
      failedQuestCount: state.failedQuestCount + 1,
      logs: [
        createLog('ERR', `${quest.title} failed. SHIELD consumed. Penalty blocked.`),
        createLog('AI', 'Failure recorded. Shield blocked the penalty, but proof was still missing.'),
        ...state.logs,
      ],
    });
  }

  const xpLoss = calculateQuestPenalty(state, quest);
  const statLoss = calculateStatLoss(state, quest);
  const nextXp = Math.max(0, state.xp - xpLoss);
  const nextLevel = calculateLevel(nextXp);
  const nextAllocation = clearAllocationAfterLevelDrop(state, nextLevel);

  return recalculateDerivedState({
    ...state,
    quests: state.quests.map((item) =>
      item.id === questId ? { ...item, status: 'failed', proofDecision: 'rejected' } : item,
    ),
    stats: adjustStat(state.stats, quest.statKey, -statLoss),
    xp: nextXp,
    level: nextLevel,
    unallocatedStatPoints: nextAllocation.unallocatedStatPoints,
    unallocatedSkillPoints: nextAllocation.unallocatedSkillPoints,
    pendingAllocation: nextAllocation.pendingAllocation,
    hp: Math.max(1, state.hp - quest.stake * 7),
    mp: Math.max(0, state.mp - quest.stake * 5),
    dailyStreak: 0,
    proofStreak: 0,
    bossStreak: quest.difficulty === 'boss' ? 0 : state.bossStreak,
    failedQuestCount: state.failedQuestCount + 1,
    lastPenalty: {
      questCount: 1,
      xpLost: xpLoss,
      statLosses: [{ key: quest.statKey, amount: statLoss }],
      reason: 'quest_failed',
      at: Date.now(),
    },
    logs: [
      createLog('ERR', `${quest.title} failed. -${xpLoss} XP. ${quest.statKey} -${statLoss}.`),
      createLog('AI', 'Failure recorded. Penalty applied. The System needs proof, not only intention.'),
      ...state.logs,
    ],
  });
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

  return recalculateDerivedState({
    ...state,
    quests: state.quests.map((quest) =>
      quest.status === 'pending' && quest.dueAt <= timestamp
        ? { ...quest, status: 'failed', proofDecision: 'rejected' }
        : quest,
    ),
    stats: penalizedStats,
    xp: nextXp,
    level: nextLevel,
    unallocatedStatPoints: nextAllocation.unallocatedStatPoints,
    unallocatedSkillPoints: nextAllocation.unallocatedSkillPoints,
    pendingAllocation: nextAllocation.pendingAllocation,
    hp: Math.max(1, state.hp - pendingQuests.length * 8),
    mp: Math.max(0, state.mp - pendingQuests.length * 6),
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
    logs: [
      createLog('ERR', `DAILY RESET CONSEQUENCE: ${pendingQuests.length} unfinished quest(s) failed. -${appliedPenaltyXp} XP.`),
      createLog('AI', 'Daily cycle closed. Penalties have been applied.'),
      ...state.logs,
    ],
  });
}

export function allocateLevelUp(state: GameState, input: AllocationInput): GameState {
  const statSpend = sumStatSpend(input.stats);
  const skillKeys = getAllocationSkillKeys(input);
  const skillSpend = skillKeys.length;
  const expectedStatSpend = state.pendingAllocation?.statPoints ?? state.unallocatedStatPoints;
  const expectedSkillSpend = state.pendingAllocation?.skillPoints ?? 0;

  if (statSpend !== expectedStatSpend) {
    throw new Error(`Allocation requires exactly ${expectedStatSpend} stat point(s).`);
  }

  if (new Set(skillKeys).size !== skillKeys.length) {
    throw new Error('Allocation cannot include duplicate skill keys.');
  }

  const unknownSkillKey = skillKeys.find((skillKey) => !state.skills.some((skill) => skill.key === skillKey));

  if (unknownSkillKey) {
    throw new Error(`Unknown skill key: ${unknownSkillKey}.`);
  }

  if (skillSpend !== expectedSkillSpend) {
    throw new Error(`Allocation requires exactly ${expectedSkillSpend} skill point(s).`);
  }

  if (statSpend > state.unallocatedStatPoints || skillSpend > state.unallocatedSkillPoints) {
    throw new Error('Allocation exceeds available points.');
  }

  const nextStats = (Object.entries(input.stats) as Array<[StatKey, number]>).reduce(
    (stats, [statKey, amount]) => adjustStat(stats, statKey, amount),
    state.stats,
  );
  const nextSkills = skillKeys.reduce(
    (skills, skillKey) => unlockOrUpgradeSkill(skills, skillKey),
    state.skills,
  );

  return recalculateDerivedState({
    ...state,
    stats: nextStats,
    skills: nextSkills,
    unallocatedStatPoints: state.unallocatedStatPoints - statSpend,
    unallocatedSkillPoints: state.unallocatedSkillPoints - skillSpend,
    pendingAllocation: null,
    logs: [
      createLog('SYS', `ALLOCATION COMPLETE. ${statSpend} stat point(s) and ${skillSpend} skill point(s) assigned.`),
      ...state.logs,
    ],
  });
}

function getAllocationSkillKeys(input: AllocationInput): SkillKey[] {
  return [
    ...(input.skillKeys ?? []),
    ...(input.skillKey ? [input.skillKey] : []),
  ];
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

export function useSkill(state: GameState, skillKey: SkillKey, questId?: string, timestamp = Date.now()): GameState {
  const skill = state.skills.find((item) => item.key === skillKey);

  if (!skill || !skill.unlocked) {
    throw new Error(`${skillKey} is locked.`);
  }

  if (skill.cooldownUntil && skill.cooldownUntil > timestamp) {
    throw new Error(`${skillKey} is cooling down.`);
  }

  const mpCost = calculateSkillMpCost(state, skill);
  const cooldownHours = calculateSkillCooldownHours(state, skill);

  if (state.mp < mpCost) {
    throw new Error(`Not enough MP for ${skillKey}.`);
  }

  const cooldownUntil = timestamp + cooldownHours * 60 * 60 * 1000;
  let nextState: GameState = {
    ...state,
    mp: state.mp - mpCost,
    skills: state.skills.map((item) =>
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
        shieldCharges: nextState.activeEffects.shieldCharges + skill.level,
      },
      logs: [createLog('SYS', 'SHIELD ACTIVE. Next failure penalty will be blocked.'), ...nextState.logs],
    };
  }

  if (skillKey === 'TIME_EXTEND') {
    nextState = {
      ...nextState,
      quests: nextState.quests.map((quest) =>
        quest.status === 'pending' ? { ...quest, dueAt: quest.dueAt + 2 * 60 * 60 * 1000 } : quest,
      ),
      logs: [createLog('SYS', 'TIME EXTEND ACCEPTED. Active deadlines moved by +2 hours.'), ...nextState.logs],
    };
  }

  if (skillKey === 'BREAKDOWN') {
    const targetId = questId ?? nextState.quests.find((quest) => quest.status === 'pending')?.id;
    nextState = {
      ...nextState,
      quests: nextState.quests.map((quest) =>
        quest.id === targetId
          ? {
              ...quest,
              breakdown: [
                `Prepare the environment for ${quest.title}.`,
                'Execute one focused block with distractions removed.',
                'Submit proof before the failure window closes.',
              ],
            }
          : quest,
      ),
      logs: [createLog('AI', 'Breakdown complete. The quest is now split into smaller steps.'), ...nextState.logs],
    };
  }

  if (skillKey === 'REROLL') {
    const targetId = questId ?? nextState.quests.find((quest) => quest.status === 'pending')?.id;
    nextState = {
      ...nextState,
      quests: nextState.quests.map((quest) =>
        quest.id === targetId ? createRerollQuest(quest, nextState.questCycle) : quest,
      ),
      logs: [createLog('AI', 'Reroll complete. One quest was replaced with a smaller quest.'), ...nextState.logs],
    };
  }

  return recalculateDerivedState(nextState);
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
  const merged = {
    ...empty,
    ...state,
    stats: state.stats ? mergeStats(state.stats) : empty.stats,
    skills: state.skills ? mergeSkills(state.skills) : empty.skills,
    titles: state.titles ? mergeTitles(state.titles) : empty.titles,
    quests: Array.isArray(state.quests) ? state.quests.map(sanitizeSavedQuestText) : empty.quests,
    activeEffects: {
      ...empty.activeEffects,
      ...state.activeEffects,
    },
    activeTab,
    profile: state.profile ? normalizeProfile(state.profile as Profile) : null,
    systemProtocol: normalizeSystemProtocol(state.systemProtocol, state.profile ? normalizeProfile(state.profile as Profile) : null, state.stats ? mergeStats(state.stats) : empty.stats),
    pendingAllocation: state.pendingAllocation ?? null,
    aiMemory: {
      ...empty.aiMemory,
      ...state.aiMemory,
    },
  } as GameState;

  return recalculateDerivedState(merged);
}

function sanitizeSavedQuestText(quest: Quest): Quest {
  return {
    ...quest,
    title: replaceHardStarterText(quest.title),
    description: replaceHardStarterText(quest.description),
    verify: replaceHardStarterText(quest.verify),
    penalty: replaceHardStarterText(quest.penalty),
    reasoning: replaceHardStarterText(quest.reasoning),
    breakdown: quest.breakdown?.map(replaceHardStarterText),
  };
}

function replaceHardStarterText(text: string) {
  return text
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

  if (skillKey === 'SHIELD') parts.push('VIT improves failure resistance.');
  if (skillKey === 'OVERDRIVE') parts.push('STR improves execution pressure rewards.');
  if (skillKey === 'BREAKDOWN') parts.push('SNS improves breakdown clarity.');
  if (skillKey === 'TIME_EXTEND') parts.push('SNS improves deadline control.');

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
    title: state.titles.find((title) => title.unlocked)?.name ?? 'UNRANKED HUNTER',
    statScale: '0-100',
    stats: state.stats.map((stat) => ({
      ...stat,
      band: getStatBand(stat.value).label,
    })),
    skillEffects: state.skills.map((skill) => ({
      key: skill.key,
      cost: calculateSkillMpCost(state, skill),
      cooldownHours: calculateSkillCooldownHours(state, skill),
    })),
    activeQuests: state.quests.filter((quest) => quest.status === 'pending'),
  };
}

export function getSystemMemorySummary(state: GameState): SystemMemorySummary {
  const memory = state.aiMemory;
  const preferredStat = memory.preferredQuestStats[0];
  const failedStat = memory.repeatedFailures[0];
  const preferredProof = memory.proofQualityTrend === 'strong'
    ? 'proof streak is strong'
    : memory.proofQualityTrend === 'steady'
    ? 'proof notes are becoming steady'
    : memory.proofQualityTrend === 'weak'
    ? 'proof needs clearer detail'
    : 'waiting for more proof';

  return {
    bestCompletionTime: memory.bestCompletionHour === null
      ? 'learning your best time'
      : `around ${formatHour(memory.bestCompletionHour)}`,
    strongestHabit: preferredStat
      ? `${preferredStat} quests are your strongest signal`
      : `${memory.strongestStat} is your strongest stat`,
    repeatedBlocker: failedStat
      ? `${failedStat} quests need smaller steps`
      : 'no repeated block found yet',
    preferredProof,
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
  return Math.max(1, skill.mpCost - discount);
}

function calculateSkillCooldownHours(state: GameState, skill: Skill) {
  const agility = getStatValue(state, 'AGI');
  const reduction = Math.min(8, Math.floor(agility / 12));
  return Math.max(1, skill.cooldownHours - reduction);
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

function generateQuests(profile: Profile, cycle: number, stats: Stat[]): Quest[] {
  const goals = profile.goals.filter(Boolean);
  const firstGoal = goals[0] ?? profile.focus;
  const secondGoal = goals[1] ?? 'daily discipline';
  const thirdGoal = goals[2] ?? 'visible progress';
  const strongest = getStrongestStat(stats);
  const weakest = getWeakestStat(stats);
  const dueAt = calculateCycleDeadline();

  const questBank: Array<Omit<Quest, 'id' | 'status' | 'dueAt' | 'proofDecision'>> = [
    {
      title: 'Silent Execution',
      description: `Spend 45 minutes advancing ${firstGoal}. No switching tasks.`,
      statKey: 'INT',
      xpReward: 120,
      stake: 3,
      verify: 'Submit proof note and optional timer record.',
      penalty: 'XP decay and focus stat reduction.',
      reasoning: `Main goal found: ${firstGoal}. Start with a smaller step.`,
      difficulty: strongest === 'INT' ? 'hard' : 'normal',
    },
    {
      title: 'Body Tune-Up',
      description: 'Complete a 20 minute walk, workout, or mobility block.',
      statKey: 'VIT',
      xpReward: 100,
      stake: 2,
      verify: 'Submit note, optional photo, or timer record.',
      penalty: 'HP reduction and vitality decay.',
      reasoning: 'Body energy supports every long-term goal.',
      difficulty: weakest === 'VIT' ? 'normal' : 'easy',
    },
    {
      title: 'Proof Check',
      description: `Create one visible proof for ${secondGoal}. Screenshot, photo, or note it.`,
      statKey: 'SNS',
      xpReward: 110,
      stake: 3,
      verify: 'Submit a note and optional photo proof.',
      penalty: 'Sense stat reduction for missing proof.',
      reasoning: `The System prioritizes proof over mood for ${secondGoal}.`,
      difficulty: 'normal',
    },
    {
      title: 'Social Signal',
      description: `Send one update, ask, or commitment related to ${thirdGoal}.`,
      statKey: 'CHA',
      xpReward: 90,
      stake: 2,
      verify: 'Submit proof note. Screenshot optional.',
      penalty: 'Charisma growth reduced for today.',
      reasoning: 'Private effort compounds slower without external signal.',
      difficulty: 'normal',
    },
    {
      title: 'Boss Quest',
      description: `Move ${profile.focus} forward with one 90 minute focused work block and proof.`,
      statKey: strongest,
      xpReward: 360,
      stake: 5,
      verify: 'Submit note, timer record, and strongest available proof.',
      penalty: 'Heavy XP loss and trained stat reduction.',
      reasoning: 'Weekly boss quests connect daily work to the long-term target.',
      difficulty: 'boss',
    },
  ];

  const dailyQuests = questBank.slice(0, 4);
  const includeBossPreview = cycle % 7 === 0;
  const selected = includeBossPreview ? [...dailyQuests, questBank[4]] : dailyQuests;

  return selected.map((quest, index) => ({
    ...quest,
    xpReward: clampXp(quest.difficulty, quest.xpReward),
    id: `cycle-${cycle}-quest-${index + 1}`,
    status: 'pending',
    dueAt,
    proofDecision: 'not_submitted',
  }));
}

function createRerollQuest(previous: Quest, cycle: number): Quest {
  return {
    ...previous,
    id: `${previous.id}-reroll-${Date.now()}`,
    title: 'Smaller Quest',
    description: `Replace ${previous.title} with a smaller action with proof before reset.`,
    xpReward: clampXp('normal', Math.max(80, Math.round(previous.xpReward * 0.8))),
    stake: Math.max(1, previous.stake - 1),
    reasoning: 'The System rerolled the quest while keeping the pressure fair.',
    status: 'pending',
    difficulty: 'normal',
    proofDecision: 'not_submitted',
    breakdown: undefined,
    dueAt: previous.dueAt,
  };
}

function unlockOrUpgradeSkill(skills: Skill[], skillKey: SkillKey) {
  return skills.map((skill) => {
    if (skill.key !== skillKey) {
      return skill;
    }

    if (skill.unlocked && skill.level >= skill.maxLevel) {
      throw new Error(`${skill.name} is already at max level.`);
    }

    return {
      ...skill,
      unlocked: true,
      level: skill.unlocked ? skill.level + 1 : 1,
    };
  });
}

function recalculateDerivedState(state: GameState): GameState {
  const rank = calculateRank(state);
  const unlockedTitles = unlockTitles(state);
  const rewardState = applySystemRewardDrops({ ...state, rank, titles: unlockedTitles }, createLog);
  const nextMemory = createMemoryFromState({ ...rewardState, rank });

  return {
    ...rewardState,
    rank,
    aiMemory: nextMemory,
  };
}

function createDefaultMemory(stats: Stat[]): AiMemory {
  return {
    bestCompletionHour: null,
    repeatedFailures: [],
    preferredQuestStats: [],
    avoidedQuestStats: [],
    preferredProofTypes: [],
    motivatingTone: 'firm',
    failureReasons: [],
    proofQualityTrend: 'unknown',
    strongestStat: getStrongestStat(stats),
    weakestStat: getWeakestStat(stats),
    blockers: [],
    completedHours: [],
  };
}

function createMemoryFromState(state: GameState): AiMemory {
  const failedQuests = state.quests.filter((quest) => quest.status === 'failed');
  const completedQuests = state.quests.filter((quest) => quest.status === 'complete');
  const failedStats = failedQuests.map((quest) => quest.statKey);
  const completedStats = completedQuests.map((quest) => quest.statKey);

  const completedHours = state.aiMemory.completedHours.slice(-30);
  const avoidedQuestStats = rankStatKeys([
    ...failedStats,
    ...(state.aiMemory.avoidedQuestStats ?? []),
  ]).slice(0, 3);
  const preferredProofTypes = rankProofTypes([
    ...completedQuests.flatMap((quest) => inferProofTypes(quest, state.profile?.proofStyle)),
    ...(state.aiMemory.preferredProofTypes ?? []),
  ]).slice(0, 3);
  const failureReasons = unique([
    ...deriveFailureReasons(failedQuests, state.lastPenalty),
    ...(state.aiMemory.failureReasons ?? []),
  ]).slice(0, 4) as FailureReason[];

  return {
    ...state.aiMemory,
    repeatedFailures: unique(failedStats).slice(0, 3),
    preferredQuestStats: unique(completedStats).slice(0, 3),
    avoidedQuestStats,
    preferredProofTypes,
    motivatingTone: deriveMotivatingTone(state, failedQuests, completedQuests),
    failureReasons,
    proofQualityTrend: state.proofStreak >= 10 ? 'strong' : state.proofStreak >= 3 ? 'steady' : state.failedQuestCount > 2 ? 'weak' : state.aiMemory.proofQualityTrend,
    strongestStat: getStrongestStat(state.stats),
    weakestStat: getWeakestStat(state.stats),
    bestCompletionHour: getMostFrequentHour(completedHours),
    completedHours,
  };
}

function rankStatKeys(values: StatKey[]) {
  return rankByFrequency(values, ['STR', 'AGI', 'VIT', 'INT', 'SNS', 'CHA']);
}

function rankProofTypes(values: ProofType[]) {
  return rankByFrequency(values, ['note', 'photo', 'timer', 'screenshot']);
}

function rankByFrequency<T extends string>(values: T[], fallbackOrder: T[]) {
  const firstIndex = new Map<T, number>();
  const counts = values.reduce<Map<T, number>>((acc, value, index) => {
    if (!firstIndex.has(value)) {
      firstIndex.set(value, index);
    }
    acc.set(value, (acc.get(value) ?? 0) + 1);
    return acc;
  }, new Map<T, number>());

  return Array.from(counts.keys()).sort((a, b) => {
    const countDiff = (counts.get(b) ?? 0) - (counts.get(a) ?? 0);
    if (countDiff !== 0) return countDiff;
    const firstDiff = (firstIndex.get(a) ?? 0) - (firstIndex.get(b) ?? 0);
    if (firstDiff !== 0) return firstDiff;
    return fallbackOrder.indexOf(a) - fallbackOrder.indexOf(b);
  });
}

function inferProofTypes(quest: Quest, profileProofStyle?: ProofStyle): ProofType[] {
  const source = `${quest.verify} ${quest.description}`.toLowerCase();
  const types: ProofType[] = [];

  if (/\bphoto|image|camera\b/.test(source)) types.push('photo');
  if (/\bscreenshot|screen shot|screen\b/.test(source)) types.push('screenshot');
  if (/\btimer|time record|minute|focused work block\b/.test(source) || (quest.timerSeconds ?? 0) > 0) types.push('timer');
  if (/\bnote|write|summary\b/.test(source) || quest.proofNote !== undefined) types.push('note');

  if (types.length === 0 && profileProofStyle && profileProofStyle !== 'mixed') {
    types.push(profileProofStyle);
  }

  return unique(types).slice(0, 3) as ProofType[];
}

function deriveFailureReasons(failedQuests: Quest[], lastPenalty: PenaltyDetails | null): FailureReason[] {
  const reasons: FailureReason[] = [];

  if (lastPenalty?.reason === 'daily_reset') {
    reasons.push('missed_reset');
  }

  failedQuests.forEach((quest) => {
    if (quest.proofDecision === 'rejected' || quest.proofDecision === 'needs_more_evidence') {
      reasons.push('proof_rejected');
    }
    if (quest.stake >= 4 || quest.difficulty === 'hard') {
      reasons.push('quest_too_large');
    }
    if (quest.difficulty === 'boss') {
      reasons.push('boss_gate');
    }
  });

  return unique(reasons) as FailureReason[];
}

function deriveMotivatingTone(state: GameState, failedQuests: Quest[], completedQuests: Quest[]): MotivatingTone {
  if (failedQuests.length > 0 || (state.failedQuestCount > 0 && state.proofStreak === 0)) {
    return 'recovery';
  }
  if (state.hp <= Math.ceil(state.maxHp * 0.35)) {
    return 'urgent';
  }
  if (state.proofStreak >= 3 || completedQuests.length > 1) {
    return 'steady';
  }
  return completedQuests.length > 0 ? 'firm' : state.aiMemory.motivatingTone ?? 'firm';
}

function getMostFrequentHour(hours: number[]) {
  if (hours.length === 0) return null;

  const counts = hours.reduce<Record<number, number>>((acc, hour) => {
    acc[hour] = (acc[hour] ?? 0) + 1;
    return acc;
  }, {});

  return Number(Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? hours[hours.length - 1]);
}

function formatHour(hour: number) {
  const hour12 = hour % 12 || 12;
  return `${hour12}${hour >= 12 ? 'PM' : 'AM'}`;
}

function hasTitle(state: GameState, titleKey: TitleKey) {
  return state.titles.some((title) => title.key === titleKey && title.unlocked);
}

function getStrongestStat(stats: Stat[]) {
  return [...stats].sort((a, b) => b.value - a.value)[0]?.key ?? 'INT';
}

function getWeakestStat(stats: Stat[]) {
  return [...stats].sort((a, b) => a.value - b.value)[0]?.key ?? 'SNS';
}

function mergeStats(stats: Stat[]) {
  return defaultStats.map((defaultStat) => ({
    ...defaultStat,
    ...stats.find((stat) => stat.key === defaultStat.key),
  }));
}

function mergeSkills(skills: Skill[]) {
  const coreSkills = skillCatalog.map((defaultSkill) => ({
    ...defaultSkill,
    ...skills.find((skill) => skill.key === defaultSkill.key),
  }));
  const generatedSkills = skills.filter((skill) =>
    !skillCatalog.some((defaultSkill) => defaultSkill.key === skill.key) &&
    typeof skill.key === 'string' &&
    typeof skill.name === 'string',
  );

  return [...coreSkills, ...generatedSkills];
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
  );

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
