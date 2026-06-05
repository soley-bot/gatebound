import type { GameState, LogEntry, LogType, Quest } from './systemTypes';

export const BOSS_GATE_INTERVAL = 7;

export type BossGateLadderPhase = 'warning' | 'prep' | 'active' | 'result';

export type BossGateLadderStep = {
  key: 'warning' | 'prep' | 'result';
  label: string;
  state: 'locked' | 'current' | 'complete' | 'failed';
  detail: string;
};

export type BossGateHistoryEntry = {
  id: string;
  title: string;
  status: 'pending' | 'complete' | 'failed';
  cycle: number | null;
  at: number | null;
  statKey?: string;
  stake?: number;
  xpReward?: number;
};

export type BossGateLadder = {
  phase: BossGateLadderPhase;
  cycle: number;
  nextBossCycle: number;
  cyclesUntilBoss: number;
  activeBossQuestId: string | null;
  warning: string;
  prep: string;
  result: string;
  unlockClue: string;
  history: BossGateHistoryEntry[];
  steps: BossGateLadderStep[];
};

type BossGateLogDraft = {
  type: LogType;
  text: string;
};

export function getBossGateLadder(state: GameState, interval = BOSS_GATE_INTERVAL): BossGateLadder {
  const bossInterval = normalizeInterval(interval);
  const cycle = Math.max(0, Math.trunc(state.questCycle || 0));
  const bossQuests = state.quests.filter((quest) => quest.difficulty === 'boss');
  const activeBoss = bossQuests.find((quest) => quest.status === 'pending') ?? null;
  const latestSettledBoss = [...bossQuests]
    .reverse()
    .find((quest) => quest.status === 'complete' || quest.status === 'failed') ?? null;
  const cyclesUntilBoss = activeBoss ? 0 : getCyclesUntilBoss(cycle, bossInterval);
  const nextBossCycle = activeBoss ? cycle : cycle + cyclesUntilBoss;
  const phase = getBossGatePhase(activeBoss, latestSettledBoss, cyclesUntilBoss);
  const unlockClue = getBossGateUnlockClue(state, bossInterval);

  return {
    phase,
    cycle,
    nextBossCycle,
    cyclesUntilBoss,
    activeBossQuestId: activeBoss?.id ?? null,
    warning: getBossWarningText(cyclesUntilBoss, activeBoss),
    prep: getBossPrepText(cyclesUntilBoss, activeBoss),
    result: getBossResultText(latestSettledBoss, activeBoss),
    unlockClue,
    history: getBossGateHistory(state),
    steps: buildBossGateSteps(phase, cyclesUntilBoss, activeBoss, latestSettledBoss, unlockClue),
  };
}

export function getBossGateUnlockClue(state: GameState, interval = BOSS_GATE_INTERVAL): string {
  const bossInterval = normalizeInterval(interval);
  const activeBoss = state.quests.find((quest) => quest.difficulty === 'boss' && quest.status === 'pending');

  if (activeBoss) {
    return 'Clear this boss gate with accepted proof to record the next boss streak.';
  }

  const cyclesUntilBoss = getCyclesUntilBoss(Math.max(0, Math.trunc(state.questCycle || 0)), bossInterval);
  if (cyclesUntilBoss === 1) {
    return 'Clear this cycle to reveal the next boss gate.';
  }

  return `Clear ${cyclesUntilBoss} cycle(s) to reveal the next boss gate.`;
}

export function getBossGateHistory(state: GameState, limit = 5): BossGateHistoryEntry[] {
  const questHistory = state.quests
    .filter((quest) => quest.difficulty === 'boss')
    .map((quest) => bossQuestToHistoryEntry(quest, state.questCycle));
  const logHistory = state.logs
    .filter((log) => /^BOSS GATE (CLEARED|FAILED):/.test(log.text))
    .map(bossLogToHistoryEntry);
  const uniqueHistory = [...questHistory, ...logHistory].reduce<BossGateHistoryEntry[]>((entries, entry) => {
    if (entries.some((item) => item.id === entry.id)) {
      return entries;
    }

    return [...entries, entry];
  }, []);

  return uniqueHistory
    .sort((left, right) => (right.at ?? 0) - (left.at ?? 0))
    .slice(0, Math.max(1, Math.trunc(limit)));
}

export function buildBossGateOpenLogDrafts(quests: Quest[], cycle: number): BossGateLogDraft[] {
  const bossQuest = quests.find((quest) => quest.difficulty === 'boss');
  if (!bossQuest) return [];

  return [
    {
      type: 'SYS',
      text: `BOSS WARNING: Cycle ${cycle} gate formed. ${bossQuest.title} is now active.`,
    },
    {
      type: 'RANK',
      text: `BOSS PREP: Stake ${bossQuest.stake}, reward +${bossQuest.xpReward} XP. Accepted proof is required.`,
    },
  ];
}

export function buildBossGateResultLogDrafts(
  quest: Quest,
  result: 'cleared' | 'failed',
  nextBossStreak: number,
): BossGateLogDraft[] {
  if (quest.difficulty !== 'boss') return [];

  const resultLabel = result === 'cleared' ? 'CLEARED' : 'FAILED';
  const streakText = result === 'cleared' ? `Boss streak ${nextBossStreak}.` : 'Boss streak reset.';

  return [
    {
      type: result === 'cleared' ? 'RANK' : 'ERR',
      text: `BOSS GATE ${resultLabel}: ${quest.title}. ${streakText}`,
    },
    {
      type: 'SYS',
      text: result === 'cleared'
        ? 'BOSS RESULT: The clear is recorded by deterministic proof and progression rules.'
        : 'BOSS RESULT: The gate closed without accepted proof.',
    },
  ];
}

function buildBossGateSteps(
  phase: BossGateLadderPhase,
  cyclesUntilBoss: number,
  activeBoss: Quest | null,
  latestSettledBoss: Quest | null,
  unlockClue: string,
): BossGateLadderStep[] {
  return [
    {
      key: 'warning',
      label: 'Warning',
      state: phase === 'warning' ? 'current' : 'complete',
      detail: getBossWarningText(cyclesUntilBoss, activeBoss),
    },
    {
      key: 'prep',
      label: 'Prep',
      state: phase === 'prep' || phase === 'active' ? 'current' : phase === 'warning' ? 'locked' : 'complete',
      detail: getBossPrepText(cyclesUntilBoss, activeBoss),
    },
    {
      key: 'result',
      label: 'Result',
      state: latestSettledBoss?.status === 'failed'
        ? 'failed'
        : latestSettledBoss?.status === 'complete'
        ? 'complete'
        : 'locked',
      detail: latestSettledBoss || activeBoss ? getBossResultText(latestSettledBoss, activeBoss) : unlockClue,
    },
  ];
}

function getBossGatePhase(
  activeBoss: Quest | null,
  latestSettledBoss: Quest | null,
  cyclesUntilBoss: number,
): BossGateLadderPhase {
  if (activeBoss) return 'active';
  if (latestSettledBoss) return 'result';
  if (cyclesUntilBoss <= 1) return 'prep';
  return 'warning';
}

function getBossWarningText(cyclesUntilBoss: number, activeBoss: Quest | null) {
  if (activeBoss) {
    return `${activeBoss.title} is active. The warning has become a boss gate.`;
  }

  return cyclesUntilBoss === 1
    ? 'A boss signal is one clear away.'
    : `Boss signal forming in ${cyclesUntilBoss} cycle(s).`;
}

function getBossPrepText(cyclesUntilBoss: number, activeBoss: Quest | null) {
  if (activeBoss) {
    return `Prepare proof before claiming ${activeBoss.title}.`;
  }

  return cyclesUntilBoss === 1
    ? 'Next cycle can open a boss gate. Finish cleanly and keep proof ready.'
    : 'Build daily clears and keep proof quality steady.';
}

function getBossResultText(latestSettledBoss: Quest | null, activeBoss: Quest | null) {
  if (latestSettledBoss?.status === 'complete') {
    return `${latestSettledBoss.title} cleared. Boss streak recorded.`;
  }
  if (latestSettledBoss?.status === 'failed') {
    return `${latestSettledBoss.title} failed. Boss streak reset.`;
  }
  if (activeBoss) {
    return 'Result locked until accepted proof clears the boss gate.';
  }

  return 'No boss result recorded in the current gate.';
}

function bossQuestToHistoryEntry(quest: Quest, cycle: number): BossGateHistoryEntry {
  return {
    id: quest.id,
    title: quest.title,
    status: quest.status,
    cycle,
    at: quest.proofReviewedAt ?? null,
    statKey: quest.statKey,
    stake: quest.stake,
    xpReward: quest.xpReward,
  };
}

function bossLogToHistoryEntry(log: LogEntry): BossGateHistoryEntry {
  const failed = log.text.startsWith('BOSS GATE FAILED:');
  const title = log.text
    .replace(/^BOSS GATE (CLEARED|FAILED):\s*/, '')
    .split('.')[0]
    .trim();

  return {
    id: `log-${log.id}`,
    title: title || 'Boss gate',
    status: failed ? 'failed' : 'complete',
    cycle: null,
    at: log.timestamp,
  };
}

function getCyclesUntilBoss(cycle: number, interval: number) {
  const remainder = positiveModulo(cycle, interval);
  return remainder === 0 ? interval : interval - remainder;
}

function normalizeInterval(interval: number) {
  return Math.max(4, Math.min(14, Math.trunc(interval || BOSS_GATE_INTERVAL)));
}

function positiveModulo(value: number, divisor: number) {
  return ((value % divisor) + divisor) % divisor;
}
