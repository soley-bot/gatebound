import {
  difficultyXpRanges,
  rankMilestones,
} from './systemCatalog';
import type {
  GameState,
  LevelAllocation,
  Quest,
  QuestDifficulty,
  StatKey,
} from './system';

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
  const titleResistance = state.titles.some((title) => title.key === 'IRON_WILL' && title.unlocked) ? 0.9 : 1;
  const vitalityResistance = Math.max(0.75, 1 - vitality / 500);

  return Math.ceil(quest.xpReward * range.penaltyRatio * titleResistance * vitalityResistance);
}

export function calculateStatLoss(state: GameState, quest: Quest) {
  const vitality = state.stats.find((stat) => stat.key === 'VIT')?.value ?? 0;
  const resistance = Math.max(0, Math.floor(vitality / 25));
  return Math.max(1, quest.stake - resistance);
}

export function clampXp(difficulty: QuestDifficulty, xp: number) {
  const range = difficultyXpRanges[difficulty];
  return Math.max(range.min, Math.min(range.max, xp));
}

export function sumStatSpend(stats: Partial<Record<StatKey, number>>) {
  return Object.values(stats).reduce((sum, amount) => {
    const value = amount ?? 0;
    if (!Number.isInteger(value) || value < 0) {
      throw new Error('Stat allocation values must be non-negative integers.');
    }
    return sum + value;
  }, 0);
}
