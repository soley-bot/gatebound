import type {
  AiMemory,
  FailureReason,
  GameState,
  MotivatingTone,
  PenaltyDetails,
  ProofStyle,
  ProofType,
  Quest,
  Stat,
  StatKey,
  SystemMemorySummary,
} from './system';

export type SystemMemoryPanelItem = {
  label: 'BEST WINDOW' | 'STRONG SIGNAL' | 'WATCHED RISK' | 'PROOF PATTERN';
  value: string;
};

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

export function getSystemMemoryPanelItems(state: GameState): SystemMemoryPanelItem[] {
  const summary = getSystemMemorySummary(state);

  return [
    { label: 'BEST WINDOW', value: summary.bestCompletionTime },
    { label: 'STRONG SIGNAL', value: summary.strongestHabit },
    { label: 'WATCHED RISK', value: summary.repeatedBlocker },
    { label: 'PROOF PATTERN', value: summary.preferredProof },
  ];
}

export function createDefaultMemory(stats: Stat[]): AiMemory {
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

export function normalizeAiMemory(input: unknown, stats: Stat[]): AiMemory {
  const base = createDefaultMemory(stats);
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return base;
  }

  const memory = input as Partial<Record<keyof AiMemory, unknown>>;
  const completedHours = Array.isArray(memory.completedHours)
    ? memory.completedHours
        .map((hour) => Number(hour))
        .filter((hour) => Number.isInteger(hour) && hour >= 0 && hour <= 23)
        .slice(-30)
    : base.completedHours;

  return {
    bestCompletionHour: Number.isInteger(memory.bestCompletionHour) &&
      Number(memory.bestCompletionHour) >= 0 &&
      Number(memory.bestCompletionHour) <= 23
      ? Number(memory.bestCompletionHour)
      : base.bestCompletionHour,
    repeatedFailures: normalizeStatKeyList(memory.repeatedFailures),
    preferredQuestStats: normalizeStatKeyList(memory.preferredQuestStats),
    avoidedQuestStats: normalizeStatKeyList(memory.avoidedQuestStats),
    preferredProofTypes: normalizeProofTypeList(memory.preferredProofTypes),
    motivatingTone: normalizeMotivatingTone(memory.motivatingTone),
    failureReasons: normalizeFailureReasonList(memory.failureReasons),
    proofQualityTrend: normalizeProofQualityTrend(memory.proofQualityTrend),
    strongestStat: normalizeStatKey(memory.strongestStat),
    weakestStat: normalizeStatKey(memory.weakestStat),
    blockers: Array.isArray(memory.blockers)
      ? memory.blockers.filter((item): item is string => typeof item === 'string' && item.trim().length > 0).slice(0, 6)
      : base.blockers,
    completedHours,
  };
}

export function createMemoryFromState(state: GameState): AiMemory {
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

function normalizeStatKeyList(input: unknown): StatKey[] {
  return Array.isArray(input)
    ? unique(input.filter((item): item is StatKey =>
        item === 'STR' || item === 'AGI' || item === 'VIT' || item === 'INT' || item === 'SNS' || item === 'CHA',
      )).slice(0, 4)
    : [];
}

function normalizeProofTypeList(input: unknown): ProofType[] {
  return Array.isArray(input)
    ? unique(input.filter((item): item is ProofType =>
        item === 'note' || item === 'photo' || item === 'timer' || item === 'screenshot',
      )).slice(0, 4)
    : [];
}

function normalizeFailureReasonList(input: unknown): FailureReason[] {
  return Array.isArray(input)
    ? unique(input.filter((item): item is FailureReason =>
        item === 'proof_rejected' || item === 'missed_reset' || item === 'quest_too_large' || item === 'boss_gate',
      )).slice(0, 4)
    : [];
}

function normalizeMotivatingTone(input: unknown): MotivatingTone {
  return input === 'firm' || input === 'steady' || input === 'recovery' || input === 'urgent' ? input : 'firm';
}

function normalizeProofQualityTrend(input: unknown): AiMemory['proofQualityTrend'] {
  return input === 'unknown' || input === 'weak' || input === 'steady' || input === 'strong' ? input : 'unknown';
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

function getStrongestStat(stats: Stat[]) {
  return [...stats].sort((a, b) => b.value - a.value)[0]?.key ?? 'INT';
}

function getWeakestStat(stats: Stat[]) {
  return [...stats].sort((a, b) => a.value - b.value)[0]?.key ?? 'SNS';
}

function normalizeStatKey(input: unknown): StatKey {
  return input === 'STR' || input === 'AGI' || input === 'VIT' || input === 'INT' || input === 'SNS' || input === 'CHA'
    ? input
    : 'INT';
}

function unique<T>(items: T[]) {
  return [...new Set(items)];
}
