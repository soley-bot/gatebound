import { getBossGateLadder } from './bossGateLadder';
import { getLocalQuestArcPlan } from './localQuestArcs';
import type { GameState, Quest, StatKey } from './systemTypes';

export const GATE_TRIAL_DAYS = 5;

export type GateTrialObjectiveLabel = {
  day: number;
  label: string;
  statKey: StatKey;
  questId: string | null;
  status: Quest['status'] | 'locked';
};

export type GateTrialProgress = {
  total: number;
  completed: number;
  acceptedProof: number;
  failed: number;
  pending: number;
};

export type GateTrialStatus = 'locked' | 'active' | 'under_pressure' | 'boss_active' | 'cleared';

export type GateTrialSignal = {
  key: string;
  name: string;
  epicGate: string;
  dayCount: typeof GATE_TRIAL_DAYS;
  currentDay: number;
  currentDayLabel: string;
  objectiveLabels: GateTrialObjectiveLabel[];
  finalBoss: {
    title: string;
    active: boolean;
    questId: string | null;
    framing: string;
  };
  progress: GateTrialProgress;
  status: GateTrialStatus;
  recommendedNextAction: string;
};

const DAY_TEMPLATES: Array<{ label: string; fallbackStat: StatKey }> = [
  { label: 'Open the gate with one small proof', fallbackStat: 'SNS' },
  { label: 'Cut the quest down to a visible action', fallbackStat: 'INT' },
  { label: 'Hit the weak-stat pressure point', fallbackStat: 'VIT' },
  { label: 'Submit proof before reset pressure rises', fallbackStat: 'AGI' },
  { label: 'Face the final gate with accepted proof', fallbackStat: 'STR' },
];

export function getGateTrialSignal(state: GameState): GateTrialSignal {
  const cycle = normalizeCycle(state.questCycle);
  const arc = getLocalQuestArcPlan(cycle);
  const currentDay = positiveModulo(cycle - 1, GATE_TRIAL_DAYS) + 1;
  const progress = getGateTrialProgress(state);
  const activeBoss = state.quests.find((quest) => quest.status === 'pending' && quest.difficulty === 'boss') ?? null;
  const bossLadder = getBossGateLadder(state);
  const finalBossTitle = activeBoss?.title ?? getFinalBossTitle(state, arc.name);
  const status = getGateTrialStatus(progress, Boolean(activeBoss));

  return {
    key: `${arc.key}-trial-${Math.floor((cycle - 1) / GATE_TRIAL_DAYS) + 1}`,
    name: `${arc.name} Trial`,
    epicGate: buildEpicGateName(state, arc.name),
    dayCount: GATE_TRIAL_DAYS,
    currentDay,
    currentDayLabel: `DAY ${currentDay}/${GATE_TRIAL_DAYS}`,
    objectiveLabels: buildObjectiveLabels(state, currentDay),
    finalBoss: {
      title: finalBossTitle,
      active: Boolean(activeBoss),
      questId: activeBoss?.id ?? null,
      framing: activeBoss
        ? `Final boss active: ${activeBoss.title}. Accepted proof decides the result.`
        : bossLadder.cyclesUntilBoss <= 1
        ? 'Final boss signal is one clean clear away.'
        : `Final boss signal forming in ${bossLadder.cyclesUntilBoss} cycle(s).`,
    },
    progress,
    status,
    recommendedNextAction: getRecommendedNextAction(state, progress, activeBoss, currentDay),
  };
}

function buildObjectiveLabels(state: GameState, currentDay: number): GateTrialObjectiveLabel[] {
  const questByDay = state.quests.slice(0, GATE_TRIAL_DAYS);

  return DAY_TEMPLATES.map((template, index) => {
    const day = index + 1;
    const quest = questByDay[index] ?? null;
    const isLocked = day > currentDay && !quest;

    return {
      day,
      label: quest?.title ?? template.label,
      statKey: quest?.statKey ?? (day === 3 ? state.aiMemory.weakestStat : template.fallbackStat),
      questId: quest?.id ?? null,
      status: isLocked ? 'locked' : quest?.status ?? 'pending',
    };
  });
}

function getGateTrialProgress(state: GameState): GateTrialProgress {
  const total = state.quests.length;
  const completed = state.quests.filter((quest) => quest.status === 'complete').length;
  const acceptedProof = state.quests.filter((quest) =>
    quest.status === 'complete' && quest.proofDecision === 'accepted',
  ).length;
  const failed = state.quests.filter((quest) => quest.status === 'failed').length;
  const pending = state.quests.filter((quest) => quest.status === 'pending').length;

  return {
    total,
    completed,
    acceptedProof,
    failed,
    pending,
  };
}

function getGateTrialStatus(progress: GateTrialProgress, bossActive: boolean): GateTrialStatus {
  if (progress.total === 0) return 'locked';
  if (progress.pending === 0 && progress.failed === 0 && progress.completed === progress.total) return 'cleared';
  if (bossActive) return 'boss_active';
  if (progress.failed > 0) return 'under_pressure';
  return 'active';
}

function getRecommendedNextAction(
  state: GameState,
  progress: GateTrialProgress,
  activeBoss: Quest | null,
  currentDay: number,
) {
  if (activeBoss) {
    return `Submit accepted proof for ${activeBoss.title}. The boss gate does not close on intention.`;
  }

  const failedQuest = state.quests.find((quest) => quest.status === 'failed');
  if (failedQuest) {
    return `Recover from ${failedQuest.statKey}: complete one smaller accepted-proof quest before chasing the final gate.`;
  }

  const weakProof = state.aiMemory.proofQualityTrend === 'weak';
  const pendingQuest = state.quests.find((quest) => quest.status === 'pending')
    ?? state.quests.find((quest) => quest.status !== 'complete');

  if (pendingQuest) {
    return weakProof
      ? `Upgrade proof for ${pendingQuest.title}: show the action, result, and next step.`
      : `Clear ${pendingQuest.title} with accepted proof for day ${currentDay}.`;
  }

  if (progress.total > 0 && progress.completed === progress.total) {
    return 'Trial cleared. Prepare the next gate before reset pressure returns.';
  }

  return 'Open the first quest and submit one proof signal.';
}

function buildEpicGateName(state: GameState, arcName: string) {
  const focus = normalizeFocus(state.profile?.focus);
  const weakStat = state.aiMemory.weakestStat;

  return `${arcName}: ${focus} / ${weakStat} Gate`;
}

function getFinalBossTitle(state: GameState, arcName: string) {
  const blocker = normalizeBlocker(state.aiMemory.blockers[0]);
  if (blocker) {
    return `Final Boss: ${blocker}`;
  }

  return `Final Boss: ${arcName} Breakpoint`;
}

function normalizeFocus(focus: string | undefined) {
  const cleaned = focus?.replace(/\s+/g, ' ').trim();
  return cleaned ? clampText(cleaned, 36) : 'Undeclared Path';
}

function normalizeBlocker(blocker: string | undefined) {
  const cleaned = blocker?.replace(/\s+/g, ' ').trim();
  return cleaned ? clampText(cleaned, 40) : '';
}

function clampText(value: string, maxLength: number) {
  return value.length <= maxLength ? value : value.slice(0, maxLength).trim();
}

function normalizeCycle(cycle: number) {
  return Math.max(1, Math.trunc(cycle || 1));
}

function positiveModulo(value: number, divisor: number) {
  return ((value % divisor) + divisor) % divisor;
}
