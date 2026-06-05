import type { FailureReason, GameState, Quest, StatKey } from './systemTypes';

export type SystemEnemySource =
  | 'boss_failure'
  | 'missed_reset'
  | 'quest_too_large'
  | 'repeated_failure'
  | 'proof_trend'
  | 'weak_stat';

export type SystemEnemySignal = {
  key: string;
  name: string;
  source: SystemEnemySource;
  statKey: StatKey | null;
  strength: number;
  evidence: string[];
  recommendedCounter: string;
};

const SOURCE_PRIORITY: Record<SystemEnemySource, number> = {
  boss_failure: 0,
  missed_reset: 1,
  quest_too_large: 2,
  repeated_failure: 3,
  proof_trend: 4,
  weak_stat: 5,
};

export function getPrimarySystemEnemy(state: GameState): SystemEnemySignal {
  return getSystemEnemies(state)[0];
}

export function getSystemEnemies(state: GameState): SystemEnemySignal[] {
  const candidates = [
    getBossFailureEnemy(state),
    getMissedResetEnemy(state),
    getQuestTooLargeEnemy(state),
    getRepeatedFailureEnemy(state),
    getProofTrendEnemy(state),
    getWeakStatEnemy(state),
  ].filter((enemy): enemy is SystemEnemySignal => Boolean(enemy));

  return candidates.sort((left, right) =>
    right.strength - left.strength ||
    SOURCE_PRIORITY[left.source] - SOURCE_PRIORITY[right.source] ||
    left.key.localeCompare(right.key),
  );
}

function getRepeatedFailureEnemy(state: GameState): SystemEnemySignal | null {
  const repeatedStat = normalizeStatKey(state.aiMemory.repeatedFailures[0]);
  if (!repeatedStat) return null;

  const blocker = normalizeText(state.aiMemory.blockers[0], 'repeat loop');
  const strength = clampStrength(58 + state.aiMemory.repeatedFailures.length * 7 + state.failedQuestCount * 2);

  return {
    key: `enemy-repeat-${repeatedStat.toLowerCase()}`,
    name: `Repeat Loop: ${blocker}`,
    source: 'repeated_failure',
    statKey: repeatedStat,
    strength,
    evidence: [
      `${repeatedStat} appears in repeated failures`,
      `${state.failedQuestCount} failed quest(s) recorded`,
    ],
    recommendedCounter: `Assign the next quest as a smaller ${repeatedStat} proof loop.`,
  };
}

function getWeakStatEnemy(state: GameState): SystemEnemySignal {
  const weakStat = normalizeStatKey(state.aiMemory.weakestStat) ?? getLowestStat(state);
  const weakValue = getStatValue(state, weakStat);
  const strongestValue = Math.max(...state.stats.map((stat) => stat.value), weakValue);
  const gap = Math.max(0, strongestValue - weakValue);
  const strength = clampStrength(38 + gap * 5 + (state.aiMemory.avoidedQuestStats.includes(weakStat) ? 14 : 0));

  return {
    key: `enemy-weak-${weakStat.toLowerCase()}`,
    name: `Weak-Stat Drift: ${weakStat}`,
    source: 'weak_stat',
    statKey: weakStat,
    strength,
    evidence: [
      `${weakStat} is the weakest stat signal`,
      `stat gap ${gap}`,
    ],
    recommendedCounter: `Put one small ${weakStat} objective in the next trial day.`,
  };
}

function getProofTrendEnemy(state: GameState): SystemEnemySignal | null {
  if (state.aiMemory.proofQualityTrend !== 'weak') {
    return null;
  }

  const rejectedProofs = state.quests.filter((quest) =>
    quest.proofDecision === 'rejected' || quest.proofDecision === 'needs_more_evidence',
  ).length;

  return {
    key: 'enemy-proof-fog',
    name: 'Proof Fog',
    source: 'proof_trend',
    statKey: 'SNS',
    strength: clampStrength(62 + rejectedProofs * 6 + Math.max(0, 3 - state.proofStreak) * 3),
    evidence: [
      'proof quality trend is weak',
      `${rejectedProofs} quest(s) need clearer proof`,
    ],
    recommendedCounter: 'Require proof that shows action, result, and one next step.',
  };
}

function getMissedResetEnemy(state: GameState): SystemEnemySignal | null {
  if (!hasFailureReason(state, 'missed_reset') && state.lastPenalty?.reason !== 'daily_reset') {
    return null;
  }

  const failedByReset = state.lastPenalty?.reason === 'daily_reset' ? state.lastPenalty.questCount : 1;

  return {
    key: 'enemy-reset-debt',
    name: 'Reset Debt',
    source: 'missed_reset',
    statKey: null,
    strength: clampStrength(64 + failedByReset * 8 + Math.max(0, state.failedQuestCount)),
    evidence: [
      'missed reset signal detected',
      `${failedByReset} quest(s) closed by reset pressure`,
    ],
    recommendedCounter: 'Start the next cycle with one short accepted-proof quest before adding pressure.',
  };
}

function getBossFailureEnemy(state: GameState): SystemEnemySignal | null {
  const failedBoss = state.quests.find((quest) => quest.difficulty === 'boss' && quest.status === 'failed');
  if (!failedBoss && !hasFailureReason(state, 'boss_gate')) {
    return null;
  }

  return {
    key: `enemy-boss-${failedBoss?.id ?? 'memory'}`,
    name: 'Boss Echo',
    source: 'boss_failure',
    statKey: failedBoss?.statKey ?? null,
    strength: clampStrength(76 + (failedBoss?.stake ?? 4) * 4 + state.failedQuestCount),
    evidence: [
      failedBoss ? `${failedBoss.title} failed` : 'boss gate failure recorded in memory',
      'boss streak is at risk after gate failure',
    ],
    recommendedCounter: 'Clear two accepted-proof recovery quests before attempting another boss gate.',
  };
}

function getQuestTooLargeEnemy(state: GameState): SystemEnemySignal | null {
  const oversizedQuest = findOversizedQuest(state.quests);
  if (!oversizedQuest && !hasFailureReason(state, 'quest_too_large')) {
    return null;
  }

  const statKey = oversizedQuest?.statKey ?? normalizeStatKey(state.aiMemory.repeatedFailures[0]) ?? state.aiMemory.weakestStat;
  const stake = oversizedQuest?.stake ?? 4;

  return {
    key: `enemy-scope-wall-${statKey.toLowerCase()}`,
    name: 'Scope Wall',
    source: 'quest_too_large',
    statKey,
    strength: clampStrength(60 + stake * 7 + (oversizedQuest?.difficulty === 'boss' ? 10 : 0)),
    evidence: [
      oversizedQuest ? `${oversizedQuest.difficulty} quest with stake ${oversizedQuest.stake}` : 'quest-too-large signal in memory',
      'scope must shrink before proof can stabilize',
    ],
    recommendedCounter: `Break the next ${statKey} quest into one proof-sized action.`,
  };
}

function findOversizedQuest(quests: Quest[]) {
  return quests.find((quest) =>
    quest.status !== 'complete' &&
    (quest.stake >= 5 || quest.difficulty === 'hard' || quest.difficulty === 'boss') &&
    (!quest.breakdown || quest.breakdown.length <= 1),
  ) ?? null;
}

function hasFailureReason(state: GameState, reason: FailureReason) {
  return state.aiMemory.failureReasons.includes(reason);
}

function getLowestStat(state: Pick<GameState, 'stats'>): StatKey {
  return [...state.stats].sort((left, right) => left.value - right.value || left.key.localeCompare(right.key))[0]?.key ?? 'SNS';
}

function getStatValue(state: Pick<GameState, 'stats'>, key: StatKey) {
  return state.stats.find((stat) => stat.key === key)?.value ?? 0;
}

function normalizeStatKey(input: unknown): StatKey | null {
  return input === 'STR' || input === 'AGI' || input === 'VIT' || input === 'INT' || input === 'SNS' || input === 'CHA'
    ? input
    : null;
}

function normalizeText(input: unknown, fallback: string) {
  return typeof input === 'string' && input.trim() ? input.trim().replace(/\s+/g, ' ').slice(0, 40) : fallback;
}

function clampStrength(value: number) {
  return Math.max(1, Math.min(100, Math.round(value)));
}
