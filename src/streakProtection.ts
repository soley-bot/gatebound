import type { GameState } from './systemTypes';

export type StreakProtectionStatus = 'available' | 'earned' | 'spent' | 'locked';
export type StreakProtectionEarnedBy = 'daily_streak' | 'proof_streak';

export type StreakProtectionState = Pick<GameState,
  'activeEffects' |
  'dailyStreak' |
  'failedQuestCount' |
  'lastPenalty' |
  'proofStreak' |
  'quests' |
  'recoveryPlan'
>;

export type StreakProtectionReadout = {
  status: StreakProtectionStatus;
  charges: number;
  protectsNextFailure: boolean;
  earnedBy: StreakProtectionEarnedBy[];
  spentLike: boolean;
  failureCount: number;
  nextDailyStreakTarget: number;
  nextProofStreakTarget: number;
  readout: string;
};

const DAILY_STREAK_TARGET = 3;
const PROOF_STREAK_TARGET = 5;

export function getStreakProtectionReadout(state: StreakProtectionState): StreakProtectionReadout {
  const charges = Math.max(0, Math.trunc(state.activeEffects.shieldCharges));
  const failedQuestCount = state.quests.filter((quest) => quest.status === 'failed').length;
  const spentLike = Boolean(state.recoveryPlan || state.lastPenalty || failedQuestCount > 0);
  const earnedBy = getEarnedBy(state);
  const status = getStatus(charges, spentLike, earnedBy);

  return {
    status,
    charges,
    protectsNextFailure: charges > 0,
    earnedBy,
    spentLike,
    failureCount: Math.max(state.failedQuestCount, failedQuestCount),
    nextDailyStreakTarget: DAILY_STREAK_TARGET,
    nextProofStreakTarget: PROOF_STREAK_TARGET,
    readout: getReadout(status, charges, earnedBy),
  };
}

function getStatus(
  charges: number,
  spentLike: boolean,
  earnedBy: StreakProtectionEarnedBy[],
): StreakProtectionStatus {
  if (charges > 0) return 'available';
  if (spentLike) return 'spent';
  if (earnedBy.length > 0) return 'earned';
  return 'locked';
}

function getEarnedBy(state: Pick<GameState, 'dailyStreak' | 'proofStreak'>) {
  const earnedBy: StreakProtectionEarnedBy[] = [];

  if (state.dailyStreak >= DAILY_STREAK_TARGET) {
    earnedBy.push('daily_streak');
  }

  if (state.proofStreak >= PROOF_STREAK_TARGET) {
    earnedBy.push('proof_streak');
  }

  return earnedBy;
}

function getReadout(
  status: StreakProtectionStatus,
  charges: number,
  earnedBy: StreakProtectionEarnedBy[],
) {
  if (status === 'available') {
    return `Mercy Seal available: ${charges} shield charge(s) can block the next penalty.`;
  }

  if (status === 'spent') {
    return 'Mercy Seal spent: recovery proof is required before protection feels stable again.';
  }

  if (status === 'earned') {
    return `Mercy Seal earned signal: ${earnedBy.join(' + ')}. No shield charge is active yet.`;
  }

  return 'Mercy Seal locked: build proof or daily streak momentum to earn the signal.';
}
