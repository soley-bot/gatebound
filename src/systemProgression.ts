import {
  difficultyXpRanges,
  rankMilestones,
} from './systemCatalog';
import {
  getPenaltyXpMultiplier,
  getStatLossReduction,
} from './systemMechanics';
import type {
  GameState,
  LevelAllocation,
  Quest,
  QuestDifficulty,
  StatKey,
} from './system';

export function calculateLevel(xp: number) {
  const safeXp = Math.max(0, Math.floor(xp));
  let level = 1;

  while (safeXp >= getLevelXpThreshold(level + 1)) {
    level += 1;
  }

  return level;
}

function getLevelXpThreshold(level: number) {
  const stepsBeyondLevelOne = Math.max(0, level - 1);
  return Math.floor((stepsBeyondLevelOne * (stepsBeyondLevelOne + 5)) / 2) * 100;
}

export function calculateCycleDeadline(timestamp = Date.now(), cycleMinutes = 1440) {
  const safeCycleMinutes = Number.isFinite(cycleMinutes)
    ? Math.max(15, Math.min(1440, Math.round(cycleMinutes)))
    : 1440;

  return timestamp + safeCycleMinutes * 60 * 1000;
}

export function calculateRank(state: Pick<GameState, 'level' | 'completedCycles' | 'bossStreak'>) {
  return rankMilestones.find((threshold) =>
    state.level >= threshold.level &&
    state.completedCycles >= threshold.completedCycles &&
    state.bossStreak >= threshold.bossStreak
  )?.rank ?? 'E';
}

export function calculateAllocationReward(previousLevel: number, nextLevel: number) {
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

export function mergePendingAllocation(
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

export function calculateQuestPenalty(state: GameState, quest: Quest) {
  const range = difficultyXpRanges[quest.difficulty];
  const vitality = state.stats.find((stat) => stat.key === 'VIT')?.value ?? 0;
  const titleResistance = getPenaltyXpMultiplier(state);
  const vitalityResistance = Math.max(0.75, 1 - vitality / 500);

  return Math.ceil(quest.xpReward * range.penaltyRatio * titleResistance * vitalityResistance);
}

export function calculateStatLoss(state: GameState, quest: Quest) {
  const vitality = state.stats.find((stat) => stat.key === 'VIT')?.value ?? 0;
  const resistance = Math.max(0, Math.floor(vitality / 25)) + getStatLossReduction(state);
  return Math.max(1, quest.stake - resistance);
}

export function clampXp(difficulty: QuestDifficulty, xp: number) {
  const range = difficultyXpRanges[difficulty];
  return Math.max(range.min, Math.min(range.max, xp));
}

export function sumStatSpend(stats: Partial<Record<StatKey, number>>) {
  const validStatKeys: StatKey[] = ['STR', 'AGI', 'VIT', 'INT', 'SNS', 'CHA'];
  const unknownStatKey = Object.keys(stats).find((key) => !validStatKeys.includes(key as StatKey));

  if (unknownStatKey) {
    throw new Error(`Unknown stat key: ${unknownStatKey}.`);
  }

  return Object.values(stats).reduce((sum, amount) => {
    const value = amount ?? 0;
    if (!Number.isInteger(value) || value < 0) {
      throw new Error('Stat allocation values must be non-negative integers.');
    }
    return sum + value;
  }, 0);
}
