export type StatKey = 'STR' | 'AGI' | 'VIT' | 'INT' | 'SNS' | 'CHA';

export type QuestStatus = 'pending' | 'complete' | 'failed';

export type QuestDifficulty = 'easy' | 'normal' | 'hard' | 'boss';

export type ProofDecision = 'accepted' | 'rejected' | 'needs_more_evidence' | 'not_submitted';

export type LogType = 'SYS' | 'ACK' | 'ERR' | 'AI' | 'RANK' | 'USER';

export type TabKey = 'Status' | 'Quests' | 'Skills' | 'Log' | 'Chat' | 'Settings';

export type SkillKey = 'REROLL' | 'SHIELD' | 'OVERDRIVE' | 'TIME_EXTEND' | 'BREAKDOWN';

export type SystemPersonaKey = 'MONARCH' | 'TACTICIAN' | 'MENTOR' | 'RIVAL';
export type BaselineKey = 'beginner' | 'intermediate' | 'advanced';
export type PressureLevel = 'low' | 'standard' | 'hard';
export type ProofStyle = 'note' | 'photo' | 'timer' | 'mixed';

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
};

export type SystemPersona = {
  key: SystemPersonaKey;
  name: string;
  archetype: string;
  tone: string;
  chatDirective: string;
  questDirective: string;
};

export type StatBand = {
  label: 'Dormant' | 'Novice' | 'Trained' | 'Adept' | 'Elite' | 'Master';
  range: string;
  description: string;
};

export type TitleKey = 'THE_PERSISTENT' | 'IRON_WILL' | 'NIGHT_HUNTER' | 'PROOF_BEARER';

export type Title = {
  key: TitleKey;
  name: string;
  unlocked: boolean;
  desc: string;
  effect: string;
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
  proofQualityTrend: 'unknown' | 'weak' | 'steady' | 'strong';
  strongestStat: StatKey;
  weakestStat: StatKey;
  blockers: string[];
  completedHours: number[];
};

export type LogEntry = {
  id: string;
  type: LogType;
  text: string;
  timestamp: number;
};

export type GameState = {
  profile: Profile | null;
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
};

const LOG_CAP = 100;

function capLogs(logs: LogEntry[]): LogEntry[] {
  return logs.length > LOG_CAP ? logs.slice(0, LOG_CAP) : logs;
}

const rankMilestones = [
  { rank: 'S', level: 50, completedCycles: 180, bossStreak: 12 },
  { rank: 'A', level: 35, completedCycles: 100, bossStreak: 8 },
  { rank: 'B', level: 22, completedCycles: 55, bossStreak: 5 },
  { rank: 'C', level: 12, completedCycles: 25, bossStreak: 3 },
  { rank: 'D', level: 5, completedCycles: 7, bossStreak: 1 },
  { rank: 'E', level: 1, completedCycles: 0, bossStreak: 0 },
];

const difficultyXpRanges: Record<QuestDifficulty, { min: number; max: number; penaltyRatio: number }> = {
  easy: { min: 40, max: 70, penaltyRatio: 0.25 },
  normal: { min: 80, max: 140, penaltyRatio: 0.4 },
  hard: { min: 150, max: 240, penaltyRatio: 0.55 },
  boss: { min: 300, max: 600, penaltyRatio: 0.7 },
};

export const defaultStats: Stat[] = [
  { key: 'STR', label: 'Strength', value: 12 },
  { key: 'AGI', label: 'Agility', value: 14 },
  { key: 'VIT', label: 'Vitality', value: 18 },
  { key: 'INT', label: 'Intellect', value: 16 },
  { key: 'SNS', label: 'Sense', value: 10 },
  { key: 'CHA', label: 'Charisma', value: 11 },
];

export const statBands: Array<{ min: number; max: number; band: StatBand }> = [
  { min: 0, max: 9, band: { label: 'Dormant', range: '0-9', description: 'Untrained. The System sees this as unstable.' } },
  { min: 10, max: 19, band: { label: 'Novice', range: '10-19', description: 'Early control. Usable, but easy to disrupt.' } },
  { min: 20, max: 39, band: { label: 'Trained', range: '20-39', description: 'Reliable under normal pressure.' } },
  { min: 40, max: 59, band: { label: 'Adept', range: '40-59', description: 'Strong enough to alter skill efficiency.' } },
  { min: 60, max: 79, band: { label: 'Elite', range: '60-79', description: 'High performance. The System adapts around it.' } },
  { min: 80, max: 100, band: { label: 'Master', range: '80-100', description: 'Rare control. Major mechanical advantage.' } },
];

export const systemPersonas: SystemPersona[] = [
  {
    key: 'MONARCH',
    name: 'Monarch',
    archetype: 'cold ruler',
    tone: 'commanding, severe, concise',
    chatDirective: 'Issue orders, name the weakness, and end with one non-negotiable next action.',
    questDirective: 'Generate ambitious quests with visible proof and high accountability.',
  },
  {
    key: 'TACTICIAN',
    name: 'Tactician',
    archetype: 'battle strategist',
    tone: 'analytical, precise, tactical',
    chatDirective: 'Diagnose the situation, give a short plan, and explain why the next move matters.',
    questDirective: 'Generate practical quests with clear sequencing and measurable outcomes.',
  },
  {
    key: 'MENTOR',
    name: 'Mentor',
    archetype: 'strict teacher',
    tone: 'firm, calm, protective',
    chatDirective: 'Correct gently, reduce confusion, and give one achievable next step.',
    questDirective: 'Generate sustainable quests that build discipline without overwhelming the user.',
  },
  {
    key: 'RIVAL',
    name: 'Rival',
    archetype: 'provoking challenger',
    tone: 'competitive, sharp, energetic',
    chatDirective: 'Challenge excuses, keep it safe, and turn the answer into a dare with a clear finish line.',
    questDirective: 'Generate quests that feel like direct challenges with fast feedback.',
  },
];

export const skillCatalog: Skill[] = [
  {
    key: 'REROLL',
    name: 'REROLL',
    icon: '↻',
    level: 0,
    maxLevel: 3,
    unlocked: false,
    type: 'active',
    mpCost: 15,
    cd: '12h',
    cooldownHours: 12,
    cooldownUntil: null,
    unlockRequirement: 'Spend 1 skill point.',
    desc: 'Replace one active quest with a recalibrated objective.',
  },
  {
    key: 'SHIELD',
    name: 'SHIELD',
    icon: '◇',
    level: 0,
    maxLevel: 3,
    unlocked: false,
    type: 'active',
    mpCost: 25,
    cd: '24h',
    cooldownHours: 24,
    cooldownUntil: null,
    unlockRequirement: 'Spend 1 skill point.',
    desc: 'Block the next failed-quest penalty. The failure is still recorded.',
  },
  {
    key: 'OVERDRIVE',
    name: 'OVERDRIVE',
    icon: '⚡',
    level: 0,
    maxLevel: 3,
    unlocked: false,
    type: 'active',
    mpCost: 20,
    cd: '24h',
    cooldownHours: 24,
    cooldownUntil: null,
    unlockRequirement: 'Spend 1 skill point.',
    desc: 'The next accepted quest grants bonus EXP.',
  },
  {
    key: 'TIME_EXTEND',
    name: 'TIME EXTEND',
    icon: '⌛',
    level: 0,
    maxLevel: 2,
    unlocked: false,
    type: 'active',
    mpCost: 40,
    cd: '48h',
    cooldownHours: 48,
    cooldownUntil: null,
    unlockRequirement: 'Reach level 3 and spend 1 skill point.',
    desc: 'Add two hours to today\'s remaining quest deadlines.',
  },
  {
    key: 'BREAKDOWN',
    name: 'BREAKDOWN',
    icon: '✦',
    level: 1,
    maxLevel: 3,
    unlocked: true,
    type: 'active',
    mpCost: 10,
    cd: '6h',
    cooldownHours: 6,
    cooldownUntil: null,
    unlockRequirement: 'Starter System utility.',
    desc: 'Split one quest into smaller execution steps.',
  },
];

const baselineStats: Record<BaselineKey, Stat[]> = {
  beginner: [
    { key: 'STR', label: 'Strength', value: 9 },
    { key: 'AGI', label: 'Agility', value: 9 },
    { key: 'VIT', label: 'Vitality', value: 10 },
    { key: 'INT', label: 'Intellect', value: 12 },
    { key: 'SNS', label: 'Sense', value: 8 },
    { key: 'CHA', label: 'Charisma', value: 8 },
  ],
  intermediate: defaultStats,
  advanced: [
    { key: 'STR', label: 'Strength', value: 22 },
    { key: 'AGI', label: 'Agility', value: 24 },
    { key: 'VIT', label: 'Vitality', value: 26 },
    { key: 'INT', label: 'Intellect', value: 28 },
    { key: 'SNS', label: 'Sense', value: 21 },
    { key: 'CHA', label: 'Charisma', value: 21 },
  ],
};

const defaultTitles: Title[] = [
  {
    key: 'THE_PERSISTENT',
    name: 'THE PERSISTENT',
    unlocked: false,
    desc: 'Granted by a 7-day completion streak.',
    effect: '+5% EXP on accepted quests.',
  },
  {
    key: 'IRON_WILL',
    name: 'IRON WILL',
    unlocked: false,
    desc: 'Granted after recovering from repeated failed quests.',
    effect: 'Small resistance to in-app penalties.',
  },
  {
    key: 'NIGHT_HUNTER',
    name: 'NIGHT HUNTER',
    unlocked: false,
    desc: 'Granted by completing late-night quest cycles.',
    effect: 'Improves time-related skill tuning.',
  },
  {
    key: 'PROOF_BEARER',
    name: 'PROOF BEARER',
    unlocked: false,
    desc: 'Granted by a strong proof acceptance streak.',
    effect: 'Improves proof leniency slightly.',
  },
];

export function createEmptyState(): GameState {
  const stats = cloneStats(defaultStats);

  return {
    profile: null,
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
  };
}

export function initializeProfile(profile: Profile): GameState {
  const base = createEmptyState();
  const now = Date.now();
  const normalizedProfile = normalizeProfile(profile);
  const stats = cloneStats(baselineStats[normalizedProfile.baseline]);
  const quests = generateQuests(normalizedProfile, 1, stats);

  return {
    ...base,
    profile: normalizedProfile,
    stats,
    quests,
    scanComplete: true,
    questCycle: 1,
    lastQuestGenAt: now,
    logs: capLogs([
      createLog('SYS', 'PROFILE SCAN COMPLETE. Parameters recorded.'),
      createLog('AI', `USER ${normalizedProfile.name.toUpperCase()}. Initial quest cycle generated for ${normalizedProfile.focus}.`),
    ]),
  };
}

export function initializeProfileWithQuests(profile: Profile, generatedQuests: GeneratedQuestInput[]): GameState {
  const base = createEmptyState();
  const normalizedProfile = normalizeProfile(profile);
  const stats = cloneStats(baselineStats[normalizedProfile.baseline]);
  const dueAt = calculateCycleDeadline();
  const quests = generatedQuests.map((quest, index) => createQuestFromGeneratedInput(quest, 1, index, dueAt));

  return recalculateDerivedState({
    ...base,
    profile: normalizedProfile,
    stats,
    quests,
    scanComplete: true,
    questCycle: 1,
    lastQuestGenAt: Date.now(),
    logs: [
      createLog('AI', `AI QUEST CYCLE GENERATED. ${quests.length} objective(s) received from The System.`),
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
  const parsedDueAt = quest.due_at ? Date.parse(quest.due_at) : Number.NaN;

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
    dueAt: Number.isFinite(parsedDueAt) ? parsedDueAt : fallbackDueAt,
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
  const allOtherQuestsComplete = state.quests.every((item) =>
    item.id === questId ? true : item.status !== 'pending',
  );
  const pendingAllocation = mergePendingAllocation(state.pendingAllocation, nextLevel, allocation);
  const logs = [
    createLog('ACK', `${quest.title} complete. +${xpReward} XP. ${quest.statKey} discipline recorded.`),
    createLog('AI', `RESULT ACCEPTED. ${quest.statKey} growth path reinforced. Continue until resistance becomes baseline.`),
    ...(allocation.statPoints > 0 ? [createLog('RANK', `LEVEL THRESHOLD REACHED. Allocation required for level ${nextLevel}.`)] : []),
    ...(rankedUp ? [createLog('RANK', `RANK RECALIBRATION COMPLETE. Rank promotion available.`)] : []),
    ...state.logs,
  ];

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
    dailyStreak: allOtherQuestsComplete ? state.dailyStreak + 1 : state.dailyStreak,
    proofStreak: state.proofStreak + 1,
    bossStreak: quest.difficulty === 'boss' ? state.bossStreak + 1 : state.bossStreak,
    completedCycles: allOtherQuestsComplete ? state.completedCycles + 1 : state.completedCycles,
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
      failedQuestCount: state.failedQuestCount + 1,
      logs: [
        createLog('ERR', `${quest.title} failed. SHIELD consumed. Penalty blocked.`),
        createLog('AI', 'FAILURE RECORDED. Protection prevented decay; evidence discipline still broke.'),
        ...state.logs,
      ],
    });
  }

  const xpLoss = calculateQuestPenalty(state, quest);
  const statLoss = calculateStatLoss(state, quest);
  const nextXp = Math.max(0, state.xp - xpLoss);
  const nextLevel = calculateLevel(nextXp);

  return recalculateDerivedState({
    ...state,
    quests: state.quests.map((item) =>
      item.id === questId ? { ...item, status: 'failed', proofDecision: 'rejected' } : item,
    ),
    stats: adjustStat(state.stats, quest.statKey, -statLoss),
    xp: nextXp,
    level: nextLevel,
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
      createLog('AI', 'FAILURE RECORDED. Penalty applied. The System does not accept intention as evidence.'),
      ...state.logs,
    ],
  });
}

export function runDailyReset(state: GameState, timestamp = Date.now()): GameState {
  const pendingQuests = state.quests.filter((quest) => quest.status === 'pending');

  if (pendingQuests.length === 0) {
    return {
      ...state,
      lastResetAt: timestamp,
      lastPenalty: null,
      logs: [createLog('SYS', 'DAILY RESET COMPLETE. No unfinished objectives detected.'), ...state.logs],
    };
  }

  const penaltyXp = pendingQuests.reduce((sum, quest) => sum + calculateQuestPenalty(state, quest), 0);
  const penalizedStats = pendingQuests.reduce((stats, quest) => {
    const shielded = state.activeEffects.shieldCharges > 0;
    return shielded ? stats : adjustStat(stats, quest.statKey, -calculateStatLoss(state, quest));
  }, state.stats);
  const shieldedCount = Math.min(state.activeEffects.shieldCharges, pendingQuests.length);
  const appliedPenaltyXp = shieldedCount > 0 ? Math.max(0, penaltyXp - pendingQuests.slice(0, shieldedCount).reduce((sum, quest) => sum + calculateQuestPenalty(state, quest), 0)) : penaltyXp;
  const statLossMap = pendingQuests.reduce<Record<StatKey, number>>((acc, quest) => {
    const shielded = state.activeEffects.shieldCharges > 0;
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
      quest.status === 'pending' ? { ...quest, status: 'failed', proofDecision: 'rejected' } : quest,
    ),
    stats: penalizedStats,
    xp: Math.max(0, state.xp - appliedPenaltyXp),
    level: calculateLevel(Math.max(0, state.xp - appliedPenaltyXp)),
    hp: Math.max(1, state.hp - pendingQuests.length * 8),
    mp: Math.max(0, state.mp - pendingQuests.length * 6),
    activeEffects: {
      ...state.activeEffects,
      shieldCharges: Math.max(0, state.activeEffects.shieldCharges - pendingQuests.length),
    },
    dailyStreak: 0,
    proofStreak: 0,
    failedQuestCount: state.failedQuestCount + pendingQuests.length,
    lastResetAt: timestamp,
    lastPenalty,
    logs: [
      createLog('ERR', `DAILY RESET CONSEQUENCE: ${pendingQuests.length} unfinished quest(s) failed. -${appliedPenaltyXp} XP.`),
      createLog('AI', 'NO PAUSE MODE EXISTS. The cycle closed at 04:00. Consequences have been applied.'),
      ...state.logs,
    ],
  });
}

export function allocateLevelUp(state: GameState, input: AllocationInput): GameState {
  const statSpend = sumStatSpend(input.stats);
  const skillSpend = input.skillKey ? 1 : 0;
  const expectedStatSpend = state.pendingAllocation?.statPoints ?? state.unallocatedStatPoints;
  const expectedSkillSpend = state.pendingAllocation?.skillPoints ?? 0;

  if (statSpend !== expectedStatSpend) {
    throw new Error(`Allocation requires exactly ${expectedStatSpend} stat point(s).`);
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
  const nextSkills = input.skillKey ? unlockOrUpgradeSkill(state.skills, input.skillKey) : state.skills;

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
      logs: [createLog('AI', 'BREAKDOWN COMPLETE. The objective has been reduced into executable steps.'), ...nextState.logs],
    };
  }

  if (skillKey === 'REROLL') {
    const targetId = questId ?? nextState.quests.find((quest) => quest.status === 'pending')?.id;
    nextState = {
      ...nextState,
      quests: nextState.quests.map((quest) =>
        quest.id === targetId ? createRerollQuest(quest, nextState.questCycle) : quest,
      ),
      logs: [createLog('AI', 'REROLL COMPLETE. One objective has been recalibrated.'), ...nextState.logs],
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
    activeEffects: {
      ...empty.activeEffects,
      ...state.activeEffects,
    },
    activeTab,
    profile: state.profile ? normalizeProfile(state.profile as Profile) : null,
    pendingAllocation: state.pendingAllocation ?? null,
    aiMemory: {
      ...empty.aiMemory,
      ...state.aiMemory,
    },
  } as GameState;

  return recalculateDerivedState(merged);
}

export function normalizeProfile(profile: Partial<Profile>): Profile {
  return {
    name: profile.name?.trim() || 'Unknown User',
    focus: profile.focus?.trim() || 'build discipline',
    goals: Array.isArray(profile.goals) ? profile.goals.filter(Boolean) : [],
    systemPersona: isSystemPersona(profile.systemPersona) ? profile.systemPersona : 'TACTICIAN',
    baseline: isBaseline(profile.baseline) ? profile.baseline : 'intermediate',
    pressureLevel: isPressureLevel(profile.pressureLevel) ? profile.pressureLevel : 'standard',
    dailyMinutes: Number.isFinite(profile.dailyMinutes) ? Math.max(15, Math.min(240, Math.round(profile.dailyMinutes ?? 60))) : 60,
    proofStyle: isProofStyle(profile.proofStyle) ? profile.proofStyle : 'mixed',
  };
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

  return {
    persona,
    profile,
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

export function createLog(type: LogType, text: string): LogEntry {
  return {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    type,
    text,
    timestamp: Date.now(),
  };
}

export function calculateLevel(xp: number) {
  return Math.floor(xp / 200) + 1;
}

export function calculateCycleDeadline(timestamp = Date.now(), resetHour = 4) {
  const date = new Date(timestamp);
  const deadline = new Date(date);
  deadline.setHours(resetHour, 0, 0, 0);

  if (timestamp >= deadline.getTime()) {
    deadline.setDate(deadline.getDate() + 1);
  }

  return deadline.getTime();
}

function calculateRank(state: Pick<GameState, 'level' | 'completedCycles' | 'bossStreak'>) {
  return rankMilestones.find((threshold) =>
    state.level >= threshold.level &&
    state.completedCycles >= threshold.completedCycles &&
    state.bossStreak >= threshold.bossStreak
  )?.rank ?? 'E';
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
      reasoning: `Primary objective detected: ${firstGoal}. Resistance must be reduced.`,
      difficulty: strongest === 'INT' ? 'hard' : 'normal',
    },
    {
      title: 'Body Calibration',
      description: 'Complete a 20 minute walk, workout, or mobility block.',
      statKey: 'VIT',
      xpReward: 100,
      stake: 2,
      verify: 'Submit note, optional photo, or timer record.',
      penalty: 'HP reduction and vitality decay.',
      reasoning: 'Physical baseline affects every long-term objective.',
      difficulty: weakest === 'VIT' ? 'normal' : 'easy',
    },
    {
      title: 'Proof Artifact',
      description: `Create one visible artifact for ${secondGoal}. Screenshot, photo, or note it.`,
      statKey: 'SNS',
      xpReward: 110,
      stake: 3,
      verify: 'Submit note and optional photo evidence.',
      penalty: 'Sense stat reduction for unverifiable effort.',
      reasoning: `The System prioritizes evidence over mood for ${secondGoal}.`,
      difficulty: 'normal',
    },
    {
      title: 'Social Signal',
      description: `Send one update, ask, or commitment related to ${thirdGoal}.`,
      statKey: 'CHA',
      xpReward: 90,
      stake: 2,
      verify: 'Submit proof note. Screenshot optional.',
      penalty: 'Charisma growth suppressed for this cycle.',
      reasoning: 'Private effort compounds slower without external signal.',
      difficulty: 'normal',
    },
    {
      title: 'Boss Objective',
      description: `Move ${profile.focus} forward with one 90 minute proof-backed execution block.`,
      statKey: strongest,
      xpReward: 360,
      stake: 5,
      verify: 'Submit note, timer record, and strongest available proof.',
      penalty: 'Heavy XP decay and trained stat reduction.',
      reasoning: 'Weekly boss objectives connect daily pressure to the long-term target.',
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
    title: 'Recalibrated Objective',
    description: `Replace ${previous.title} with a smaller proof-backed action before reset.`,
    xpReward: clampXp('normal', Math.max(80, Math.round(previous.xpReward * 0.8))),
    stake: Math.max(1, previous.stake - 1),
    reasoning: 'The System rerolled the objective while preserving accountability pressure.',
    status: 'pending',
    difficulty: 'normal',
    proofDecision: 'not_submitted',
    breakdown: undefined,
    dueAt: calculateCycleDeadline(),
  };
}

function calculateAllocationReward(previousLevel: number, nextLevel: number) {
  let statPoints = 0;
  let skillPoints = 0;

  for (let level = previousLevel + 1; level <= nextLevel; level += 1) {
    statPoints += 3;
    if (level % 3 === 0) {
      skillPoints += 1;
    }
  }

  return { statPoints, skillPoints };
}

function mergePendingAllocation(
  current: LevelAllocation | null,
  level: number,
  reward: { statPoints: number; skillPoints: number },
): LevelAllocation | null {
  if (reward.statPoints === 0 && reward.skillPoints === 0) {
    return current;
  }

  return {
    id: current?.id ?? `allocation-${Date.now()}`,
    level,
    statPoints: (current?.statPoints ?? 0) + reward.statPoints,
    skillPoints: (current?.skillPoints ?? 0) + reward.skillPoints,
    completed: false,
  };
}

function calculateQuestPenalty(state: GameState, quest: Quest) {
  const range = difficultyXpRanges[quest.difficulty];
  const vitality = state.stats.find((stat) => stat.key === 'VIT')?.value ?? 0;
  const titleResistance = hasTitle(state, 'IRON_WILL') ? 0.9 : 1;
  const vitalityResistance = Math.max(0.75, 1 - vitality / 500);

  return Math.ceil(quest.xpReward * range.penaltyRatio * titleResistance * vitalityResistance);
}

function calculateStatLoss(state: GameState, quest: Quest) {
  const vitality = state.stats.find((stat) => stat.key === 'VIT')?.value ?? 0;
  const resistance = Math.max(0, Math.floor(vitality / 25));
  return Math.max(1, quest.stake - resistance);
}

function clampXp(difficulty: QuestDifficulty, xp: number) {
  const range = difficultyXpRanges[difficulty];
  return Math.max(range.min, Math.min(range.max, xp));
}

function sumStatSpend(stats: Partial<Record<StatKey, number>>) {
  return Object.values(stats).reduce((sum, amount) => {
    const value = amount ?? 0;
    if (!Number.isInteger(value) || value < 0) {
      throw new Error('Stat allocation values must be non-negative integers.');
    }
    return sum + value;
  }, 0);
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
  const nextTitles = unlockTitles(state);
  const nextMemory = createMemoryFromState({ ...state, rank, titles: nextTitles });

  return {
    ...state,
    rank,
    titles: nextTitles,
    aiMemory: nextMemory,
  };
}

function unlockTitles(state: GameState) {
  return state.titles.map((title) => {
    if (title.key === 'THE_PERSISTENT' && state.dailyStreak >= 7) {
      return { ...title, unlocked: true };
    }
    if (title.key === 'IRON_WILL' && state.failedQuestCount >= 3) {
      return { ...title, unlocked: true };
    }
    if (title.key === 'NIGHT_HUNTER' && state.completedCycles >= 5) {
      return { ...title, unlocked: true };
    }
    if (title.key === 'PROOF_BEARER' && state.proofStreak >= 10) {
      return { ...title, unlocked: true };
    }
    return title;
  });
}

function createDefaultMemory(stats: Stat[]): AiMemory {
  return {
    bestCompletionHour: null,
    repeatedFailures: [],
    preferredQuestStats: [],
    proofQualityTrend: 'unknown',
    strongestStat: getStrongestStat(stats),
    weakestStat: getWeakestStat(stats),
    blockers: [],
    completedHours: [],
  };
}

function createMemoryFromState(state: GameState): AiMemory {
  const failedStats = state.quests
    .filter((quest) => quest.status === 'failed')
    .map((quest) => quest.statKey);
  const completedStats = state.quests
    .filter((quest) => quest.status === 'complete')
    .map((quest) => quest.statKey);

  return {
    ...state.aiMemory,
    repeatedFailures: unique(failedStats).slice(0, 3),
    preferredQuestStats: unique(completedStats).slice(0, 3),
    proofQualityTrend: state.proofStreak >= 10 ? 'strong' : state.proofStreak >= 3 ? 'steady' : state.failedQuestCount > 2 ? 'weak' : state.aiMemory.proofQualityTrend,
    strongestStat: getStrongestStat(state.stats),
    weakestStat: getWeakestStat(state.stats),
  };
}

function isSystemPersona(value: unknown): value is SystemPersonaKey {
  return typeof value === 'string' && systemPersonas.some((persona) => persona.key === value);
}

function isBaseline(value: unknown): value is BaselineKey {
  return value === 'beginner' || value === 'intermediate' || value === 'advanced';
}

function isPressureLevel(value: unknown): value is PressureLevel {
  return value === 'low' || value === 'standard' || value === 'hard';
}

function isProofStyle(value: unknown): value is ProofStyle {
  return value === 'note' || value === 'photo' || value === 'timer' || value === 'mixed';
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
  return skillCatalog.map((defaultSkill) => ({
    ...defaultSkill,
    ...skills.find((skill) => skill.key === defaultSkill.key),
  }));
}

function mergeTitles(titles: Title[]) {
  return defaultTitles.map((defaultTitle) => ({
    ...defaultTitle,
    ...titles.find((title) => title.key === defaultTitle.key),
  }));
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
