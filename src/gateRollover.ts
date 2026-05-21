import type { GameState } from './system';

export type GateOpenSchedule = {
  hour?: number;
  minute?: number;
};

type RolloverState = Pick<GameState, 'profile' | 'scanComplete' | 'quests' | 'lastQuestGenAt'>;

export function getLatestGateOpenAt(nowMs: number, schedule: GateOpenSchedule) {
  const { hour, minute } = normalizeGateOpenSchedule(schedule);
  const gateOpenAt = new Date(nowMs);
  gateOpenAt.setHours(hour, minute, 0, 0);

  if (nowMs < gateOpenAt.getTime()) {
    gateOpenAt.setDate(gateOpenAt.getDate() - 1);
  }

  return gateOpenAt.getTime();
}

export function getNextGateOpenAt(nowMs: number, schedule: GateOpenSchedule) {
  const { hour, minute } = normalizeGateOpenSchedule(schedule);
  const gateOpenAt = new Date(nowMs);
  gateOpenAt.setHours(hour, minute, 0, 0);

  if (nowMs >= gateOpenAt.getTime()) {
    gateOpenAt.setDate(gateOpenAt.getDate() + 1);
  }

  return gateOpenAt.getTime();
}

export function shouldAutoGenerateQuestCycle(
  state: RolloverState,
  schedule: GateOpenSchedule,
  nowMs = Date.now(),
) {
  if (!state.scanComplete || !state.profile) {
    return false;
  }

  if (state.quests.some((quest) => quest.status === 'pending')) {
    return false;
  }

  const latestGateOpenAt = getLatestGateOpenAt(nowMs, schedule);
  return (state.lastQuestGenAt ?? 0) < latestGateOpenAt;
}

function normalizeGateOpenSchedule(schedule: GateOpenSchedule) {
  const hour = Number.isFinite(schedule.hour)
    ? Math.max(0, Math.min(23, Math.trunc(schedule.hour ?? 20)))
    : 20;
  const minute = Number.isFinite(schedule.minute)
    ? Math.max(0, Math.min(59, Math.trunc(schedule.minute ?? 0)))
    : 0;

  return { hour, minute };
}
