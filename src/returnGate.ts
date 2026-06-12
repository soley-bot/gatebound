import { recommendFocusMission, type FocusMissionReadout } from './focusMissions';
import type { GameState, Quest } from './systemTypes';

export type ReturnGateStatus = 'ready' | 'blocked' | 'urgent' | 'overdue' | 'clear';

export type ReturnGateState = Pick<
  GameState,
  | 'dailyStreak'
  | 'lastDailyClearAt'
  | 'maxStamina'
  | 'proofStreak'
  | 'quests'
  | 'recoveryPlan'
  | 'stamina'
>;

export type ReturnGateReadout = {
  status: ReturnGateStatus;
  quest: Quest | null;
  title: string;
  primaryLine: string;
  reason: string;
  timerLabel: string;
  timerHint: string;
  ctaLabel: string;
  progressLabel: string;
  progressPercent: number;
  streakLine: string;
  proofLine: string;
  chips: Array<{ label: string; value: string }>;
};

export function buildReturnGateReadout(
  state: ReturnGateState,
  timestamp = Date.now(),
): ReturnGateReadout {
  const totalQuests = state.quests.length;
  const completedCount = state.quests.filter((quest) => quest.status === 'complete').length;
  const pendingCount = state.quests.filter((quest) => quest.status === 'pending').length;
  const progressPercent = totalQuests > 0 ? Math.round((completedCount / totalQuests) * 100) : 0;
  const progressLabel = totalQuests > 0 ? `${completedCount}/${totalQuests}` : '0/0';
  const streakLine = state.dailyStreak > 0
    ? `Protect ${state.dailyStreak}-day return streak`
    : 'Start the first return streak';
  const proofLine = state.proofStreak > 0
    ? `${state.proofStreak} accepted proof streak`
    : 'First proof creates the hook';

  if (pendingCount === 0) {
    return {
      status: 'clear',
      quest: null,
      title: 'Return Gate',
      primaryLine: state.lastDailyClearAt ? 'Daily board cleared' : 'No active gate',
      reason: state.lastDailyClearAt
        ? `Last clear logged at ${formatClock(state.lastDailyClearAt)}. Come back when the next gate opens.`
        : 'Create the next daily quest set when you are ready to continue.',
      timerLabel: 'CLEAR',
      timerHint: 'WAITING',
      ctaLabel: 'Open quest board',
      progressLabel,
      progressPercent,
      streakLine,
      proofLine,
      chips: [
        { label: 'BOARD', value: totalQuests > 0 ? 'Clear' : 'Empty' },
        { label: 'STREAK', value: String(state.dailyStreak) },
        { label: 'PROOF', value: String(state.proofStreak) },
      ],
    };
  }

  const focus = recommendFocusMission(state, timestamp);
  const status = getReturnGateStatus(focus);
  const timerLabel = getTimerLabel(focus);
  const timerHint = status === 'overdue'
    ? 'OVERDUE'
    : status === 'blocked'
    ? 'RECOVER'
    : focus.urgency.toUpperCase();

  return {
    status,
    quest: focus.quest,
    title: 'Return Gate',
    primaryLine: focus.quest?.title ?? 'Open focus mission',
    reason: focus.status === 'blocked'
      ? focus.readout
      : `${focus.readout} This is the next reason to come back today.`,
    timerLabel,
    timerHint,
    ctaLabel: focus.status === 'blocked' ? 'Inspect mission' : 'Start focus quest',
    progressLabel,
    progressPercent,
    streakLine,
    proofLine: focus.proofNeeds.length > 0
      ? `Bring ${focus.proofNeeds.join(' + ')} proof`
      : proofLine,
    chips: [
      { label: 'LOCK', value: `${focus.lockInMinutes}m` },
      { label: 'STA', value: `${Math.min(state.stamina, focus.staminaCost)}/${focus.staminaCost}` },
      { label: 'DUE', value: timerLabel },
    ],
  };
}

function getReturnGateStatus(focus: FocusMissionReadout): ReturnGateStatus {
  if (focus.status === 'blocked') return 'blocked';
  if ((focus.minutesUntilDue ?? 1) <= 0) return 'overdue';
  if (focus.urgency === 'critical' || focus.urgency === 'high') return 'urgent';
  return 'ready';
}

function getTimerLabel(focus: FocusMissionReadout) {
  if (focus.minutesUntilDue === null) return '--';
  if (focus.minutesUntilDue <= 0) return '00:00';
  if (focus.minutesUntilDue < 60) return `${focus.minutesUntilDue}m`;

  const hours = Math.floor(focus.minutesUntilDue / 60);
  const minutes = focus.minutesUntilDue % 60;
  return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
}

function formatClock(timestamp: number) {
  return new Date(timestamp).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}
