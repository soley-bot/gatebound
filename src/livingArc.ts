import { getBossGateLadder } from './bossGateLadder';
import { getLocalQuestArcPlan } from './localQuestArcs';
import type { GameState } from './systemTypes';

export type LivingArcSignal = {
  name: string;
  badge: 'OBSERVING' | 'PRESSURE' | 'GATE TRIAL' | 'RECOVERY';
  dayLabel: string;
  diagnosis: string;
  trial: string;
  next: string;
  watchSignals: Array<{ label: string; value: string }>;
};

export function getLivingArcSignal(state: GameState): LivingArcSignal {
  const arc = getLocalQuestArcPlan(state.questCycle);
  const boss = getBossGateLadder(state);
  const pendingBoss = state.quests.find((quest) => quest.status === 'pending' && quest.difficulty === 'boss');
  const overduePending = state.quests.some((quest) => quest.status === 'pending' && quest.dueAt <= Date.now());
  const badge = pendingBoss
    ? 'GATE TRIAL'
    : overduePending || state.aiMemory.motivatingTone === 'recovery'
    ? 'RECOVERY'
    : arc.cycleInWeek >= 6
    ? 'PRESSURE'
    : 'OBSERVING';

  return {
    name: arc.name,
    badge,
    dayLabel: `DAY ${arc.cycleInWeek}/7`,
    diagnosis: getArcDiagnosis(state, badge),
    trial: pendingBoss
      ? pendingBoss.title
      : boss.cyclesUntilBoss <= 1
      ? 'Gate Trial forming after this clear.'
      : `Gate Trial in ${boss.cyclesUntilBoss} cycle(s).`,
    next: pendingBoss
      ? 'Return accepted proof. The trial cannot close on intention alone.'
      : arc.cycleInWeek >= 6
      ? 'Finish cleanly. The next gate reads proof quality and weak-stat drift.'
      : 'Keep submitting proof. The System is building the case file.',
    watchSignals: buildWatchSignals(state),
  };
}

function getArcDiagnosis(state: GameState, badge: LivingArcSignal['badge']) {
  const weakStat = state.aiMemory.weakestStat;
  const repeated = state.aiMemory.repeatedFailures[0];
  const blocker = state.aiMemory.blockers[0];

  if (badge === 'GATE TRIAL') {
    return 'A boss signal is active. The System is judging proof under pressure.';
  }
  if (badge === 'RECOVERY') {
    return repeated
      ? `${repeated} keeps breaking under reset pressure. The next proof should be smaller.`
      : 'Recovery state active. The System is measuring the restart, not perfection.';
  }
  if (state.aiMemory.proofQualityTrend === 'weak') {
    return 'Proof quality is weak. Future gates will ask for clearer evidence.';
  }
  if (blocker) {
    return `${blocker} is becoming a visible blocker. The next trial will test it.`;
  }
  if (weakStat) {
    return `${weakStat} is the current weak-stat signal. The arc is watching whether you avoid it.`;
  }
  return 'Observation cycle active. The System is reading completion time, proof style, and missed gates.';
}

function buildWatchSignals(state: GameState): LivingArcSignal['watchSignals'] {
  return [
    {
      label: 'PROOF',
      value: state.aiMemory.proofQualityTrend === 'unknown'
        ? `${state.proofStreak} streak`
        : state.aiMemory.proofQualityTrend.toUpperCase(),
    },
    {
      label: 'WEAK STAT',
      value: state.aiMemory.weakestStat,
    },
    {
      label: 'WINDOW',
      value: state.aiMemory.bestCompletionHour === null ? 'WATCHING' : `${formatHour(state.aiMemory.bestCompletionHour)}`,
    },
    {
      label: 'BOSS',
      value: state.bossStreak > 0 ? `${state.bossStreak} streak` : `${Math.max(0, 7 - positiveModulo(state.questCycle, 7))} cycle(s)`,
    },
  ];
}

function formatHour(hour: number) {
  const normalized = positiveModulo(Math.trunc(hour), 24);
  const suffix = normalized >= 12 ? 'PM' : 'AM';
  const hour12 = normalized % 12 || 12;
  return `${hour12}${suffix}`;
}

function positiveModulo(value: number, divisor: number) {
  return ((value % divisor) + divisor) % divisor;
}
