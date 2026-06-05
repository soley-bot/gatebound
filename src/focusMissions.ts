import { buildProofChecklist } from './proofRequirements';
import type {
  GameState,
  ProofDecision,
  Quest,
  QuestDifficulty,
} from './systemTypes';

export type FocusMissionStatus = 'ready' | 'blocked' | 'complete';
export type FocusMissionUrgency = 'low' | 'medium' | 'high' | 'critical';
export type FocusProofNeed = 'note' | 'timer' | 'photo';

export type FocusMissionState = Pick<GameState, 'quests' | 'stamina' | 'maxStamina' | 'recoveryPlan'>;

export type FocusMissionReadout = {
  status: FocusMissionStatus;
  quest: Quest | null;
  urgency: FocusMissionUrgency;
  minutesUntilDue: number | null;
  lockInMinutes: number;
  staminaCost: number;
  proofNeeds: FocusProofNeed[];
  reasonCodes: string[];
  readout: string;
};

const MINUTE = 60 * 1000;

const DIFFICULTY_SCORE: Record<QuestDifficulty, number> = {
  easy: 10,
  normal: 20,
  hard: 30,
  boss: 45,
};

const BASE_LOCK_IN_MINUTES: Record<QuestDifficulty, number> = {
  easy: 15,
  normal: 25,
  hard: 40,
  boss: 60,
};

const BASE_STAMINA_COST: Record<QuestDifficulty, number> = {
  easy: 4,
  normal: 6,
  hard: 9,
  boss: 12,
};

export function recommendFocusMission(
  state: FocusMissionState,
  timestamp = Date.now(),
): FocusMissionReadout {
  const pending = state.quests.filter((quest) => quest.status === 'pending');

  if (pending.length === 0) {
    return {
      status: 'complete',
      quest: null,
      urgency: 'low',
      minutesUntilDue: null,
      lockInMinutes: 0,
      staminaCost: 0,
      proofNeeds: [],
      reasonCodes: ['no-pending-quests'],
      readout: 'Quest board clear. No focus mission available.',
    };
  }

  const ranked = pending
    .map((quest) => buildCandidate(state, quest, timestamp))
    .sort((left, right) =>
      right.score - left.score ||
      left.minutesUntilDue - right.minutesUntilDue ||
      right.quest.stake - left.quest.stake ||
      left.quest.title.localeCompare(right.quest.title),
    );
  const best = ranked[0];
  const affordable = ranked.some((candidate) => candidate.staminaCost <= state.stamina);
  const status: FocusMissionStatus = affordable ? 'ready' : 'blocked';
  const reasonCodes = [...best.reasonCodes];

  if (!affordable && !reasonCodes.includes('low-stamina')) {
    reasonCodes.push('low-stamina');
  }

  return {
    status,
    quest: best.quest,
    urgency: best.urgency,
    minutesUntilDue: best.minutesUntilDue,
    lockInMinutes: best.lockInMinutes,
    staminaCost: best.staminaCost,
    proofNeeds: best.proofNeeds,
    reasonCodes,
    readout: buildReadout(status, best.quest, best.lockInMinutes, best.urgency),
  };
}

export function estimateFocusStaminaCost(quest: Pick<Quest, 'difficulty' | 'stake'>) {
  const base = BASE_STAMINA_COST[quest.difficulty] ?? BASE_STAMINA_COST.normal;
  const stakePressure = Math.max(0, Math.trunc(quest.stake) - 4);
  return base + stakePressure;
}

export function getFocusDeadlineUrgency(dueAt: number, timestamp = Date.now()): FocusMissionUrgency {
  const minutesUntilDue = Math.ceil((dueAt - timestamp) / MINUTE);

  if (minutesUntilDue <= 30) return 'critical';
  if (minutesUntilDue <= 90) return 'high';
  if (minutesUntilDue <= 180) return 'medium';
  return 'low';
}

function buildCandidate(state: FocusMissionState, quest: Quest, timestamp: number) {
  const minutesUntilDue = Math.ceil((quest.dueAt - timestamp) / MINUTE);
  const urgency = getFocusDeadlineUrgency(quest.dueAt, timestamp);
  const proofNeeds = getFocusProofNeeds(quest);
  const staminaCost = estimateFocusStaminaCost(quest);
  const reasonCodes = getReasonCodes(state, quest, urgency, staminaCost);
  const score =
    DIFFICULTY_SCORE[quest.difficulty] +
    getUrgencyScore(urgency) +
    getProofDecisionScore(quest.proofDecision) +
    proofNeeds.length * 3 +
    Math.max(0, quest.stake);

  return {
    quest,
    urgency,
    minutesUntilDue,
    proofNeeds,
    staminaCost,
    reasonCodes,
    score,
    lockInMinutes: getLockInMinutes(state, quest, urgency),
  };
}

function getFocusProofNeeds(quest: Quest): FocusProofNeed[] {
  const checklist = buildProofChecklist({
    title: quest.title,
    description: quest.description,
    difficulty: quest.difficulty,
    stake: quest.stake,
    verificationRequirements: [quest.verify],
    previousDecision: quest.proofDecision,
    previousQuality: quest.proofQuality,
  }, {});
  const needs = checklist.items
    .map((item) => item.key === 'supporting_signal' ? null : item.key)
    .filter((key): key is FocusProofNeed => key === 'note' || key === 'timer' || key === 'photo');

  return Array.from(new Set(needs));
}

function getReasonCodes(
  state: FocusMissionState,
  quest: Quest,
  urgency: FocusMissionUrgency,
  staminaCost: number,
) {
  const codes = [`difficulty-${quest.difficulty}`, `deadline-${urgency}`];

  if (quest.proofDecision === 'needs_more_evidence' || quest.proofDecision === 'rejected') {
    codes.push('proof-retry');
  } else if (quest.proofDecision === 'not_submitted') {
    codes.push('proof-needed');
  }

  if (state.stamina < staminaCost || getStaminaRatio(state) <= 0.25) {
    codes.push('low-stamina');
  }

  if (state.recoveryPlan) {
    codes.push('recovery-active');
  }

  return codes;
}

function getUrgencyScore(urgency: FocusMissionUrgency) {
  if (urgency === 'critical') return 45;
  if (urgency === 'high') return 30;
  if (urgency === 'medium') return 15;
  return 0;
}

function getProofDecisionScore(decision: ProofDecision) {
  if (decision === 'rejected') return 25;
  if (decision === 'needs_more_evidence') return 20;
  if (decision === 'not_submitted') return 10;
  return 0;
}

function getLockInMinutes(state: FocusMissionState, quest: Quest, urgency: FocusMissionUrgency) {
  const caps = [BASE_LOCK_IN_MINUTES[quest.difficulty] ?? BASE_LOCK_IN_MINUTES.normal];
  const staminaRatio = getStaminaRatio(state);

  if (urgency === 'critical') caps.push(15);
  if (urgency === 'high') caps.push(25);
  if (urgency === 'medium') caps.push(35);
  if (staminaRatio <= 0.1) caps.push(10);
  else if (staminaRatio <= 0.25) caps.push(25);

  return Math.max(10, Math.min(...caps));
}

function getStaminaRatio(state: Pick<GameState, 'stamina' | 'maxStamina'>) {
  return state.maxStamina > 0 ? state.stamina / state.maxStamina : 0;
}

function buildReadout(
  status: FocusMissionStatus,
  quest: Quest,
  lockInMinutes: number,
  urgency: FocusMissionUrgency,
) {
  if (status === 'blocked') {
    return `${quest.title}: recover Stamina before attempting this ${urgency} mission.`;
  }

  return `${quest.title}: lock in for ${lockInMinutes} minutes and submit proof.`;
}
