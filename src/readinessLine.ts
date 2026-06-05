import {
  estimateFocusStaminaCost,
  getFocusDeadlineUrgency,
  recommendFocusMission,
} from './focusMissions';
import type { GameState, Quest } from './systemTypes';

export type ReadinessLineStatus = 'safe' | 'pressure' | 'critical' | 'recovery';

export type ReadinessLineState = Pick<GameState,
  'maxStamina' |
  'quests' |
  'recoveryPlan' |
  'stamina'
>;

export type ReadinessLineReadout = {
  status: ReadinessLineStatus;
  priorityQuestId: string | null;
  pendingCount: number;
  failedCount: number;
  overdueCount: number;
  lowestMinutesUntilDue: number | null;
  reasonCodes: string[];
  readout: string;
};

const MINUTE = 60 * 1000;

export function getReadinessLine(
  state: ReadinessLineState,
  timestamp = Date.now(),
): ReadinessLineReadout {
  const pending = state.quests.filter((quest) => quest.status === 'pending');
  const failed = state.quests.filter((quest) => quest.status === 'failed');
  const overdue = pending.filter((quest) => quest.dueAt <= timestamp);
  const focus = recommendFocusMission({ ...state, recoveryPlan: state.recoveryPlan }, timestamp);
  const priorityQuest = focus.quest ?? pending[0] ?? failed[0] ?? null;
  const lowestMinutesUntilDue = getLowestMinutesUntilDue(pending, timestamp);
  const reasonCodes = getReasonCodes(state, pending, failed, overdue, timestamp);
  const status = getStatus(state, pending, failed, overdue, timestamp);

  return {
    status,
    priorityQuestId: priorityQuest?.id ?? null,
    pendingCount: pending.length,
    failedCount: failed.length,
    overdueCount: overdue.length,
    lowestMinutesUntilDue,
    reasonCodes,
    readout: getReadout(status, priorityQuest, lowestMinutesUntilDue),
  };
}

function getStatus(
  state: ReadinessLineState,
  pending: Quest[],
  failed: Quest[],
  overdue: Quest[],
  timestamp: number,
): ReadinessLineStatus {
  if (state.recoveryPlan || failed.length > 0) {
    return 'recovery';
  }

  if (overdue.length > 0 || hasCriticalDeadline(pending, timestamp) || hasCriticalStamina(state, pending)) {
    return 'critical';
  }

  if (hasPressureDeadline(pending, timestamp) || hasProofPressure(pending) || hasLowStamina(state)) {
    return 'pressure';
  }

  return 'safe';
}

function getReasonCodes(
  state: ReadinessLineState,
  pending: Quest[],
  failed: Quest[],
  overdue: Quest[],
  timestamp: number,
) {
  const codes: string[] = [];

  if (state.recoveryPlan) codes.push('recovery-plan');
  if (failed.length > 0) codes.push('failed-quests');
  if (overdue.length > 0) codes.push('overdue');
  if (pending.some((quest) => getFocusDeadlineUrgency(quest.dueAt, timestamp) === 'critical')) {
    codes.push('deadline-critical');
  } else if (hasPressureDeadline(pending, timestamp)) {
    codes.push('deadline-pressure');
  }
  if (hasProofPressure(pending)) codes.push('proof-pressure');
  if (hasCriticalStamina(state, pending)) codes.push('stamina-critical');
  else if (hasLowStamina(state)) codes.push('stamina-low');
  if (pending.length === 0 && failed.length === 0) codes.push('board-clear');

  return codes;
}

function hasCriticalDeadline(pending: Quest[], timestamp: number) {
  return pending.some((quest) => getFocusDeadlineUrgency(quest.dueAt, timestamp) === 'critical');
}

function hasPressureDeadline(pending: Quest[], timestamp: number) {
  return pending.some((quest) => {
    const urgency = getFocusDeadlineUrgency(quest.dueAt, timestamp);
    return urgency === 'medium' || urgency === 'high';
  });
}

function hasProofPressure(pending: Quest[]) {
  return pending.some((quest) =>
    quest.proofDecision === 'needs_more_evidence' || quest.proofDecision === 'rejected',
  );
}

function hasLowStamina(state: Pick<GameState, 'stamina' | 'maxStamina'>) {
  return state.maxStamina <= 0 || state.stamina <= Math.ceil(state.maxStamina * 0.25);
}

function hasCriticalStamina(state: Pick<GameState, 'stamina'>, pending: Quest[]) {
  return pending.length > 0 && pending.every((quest) => estimateFocusStaminaCost(quest) > state.stamina);
}

function getLowestMinutesUntilDue(pending: Quest[], timestamp: number) {
  if (pending.length === 0) return null;

  return Math.min(...pending.map((quest) => Math.ceil((quest.dueAt - timestamp) / MINUTE)));
}

function getReadout(
  status: ReadinessLineStatus,
  quest: Quest | null,
  lowestMinutesUntilDue: number | null,
) {
  const questText = quest ? ` Priority: ${quest.title}.` : '';
  const timeText = lowestMinutesUntilDue === null ? '' : ` Next deadline in ${lowestMinutesUntilDue} minute(s).`;

  if (status === 'recovery') return `Recovery line active.${questText}`;
  if (status === 'critical') return `Readiness critical.${questText}${timeText}`;
  if (status === 'pressure') return `Readiness under pressure.${questText}${timeText}`;
  return `Readiness safe.${questText}${timeText}`;
}
