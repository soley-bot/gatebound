export type StatKey = 'STR' | 'AGI' | 'VIT' | 'INT' | 'SNS' | 'CHA';

export type QuestStatus = 'pending' | 'complete' | 'failed';

export type LogType = 'SYS' | 'ACK' | 'ERR' | 'AI' | 'RANK' | 'USER';

export type TabKey = 'Status' | 'Quests' | 'Skills' | 'Log';

export type Profile = {
  name: string;
  focus: string;
  goals: string[];
};

export type Stat = {
  key: StatKey;
  label: string;
  value: number;
};

export type Quest = {
  id: string;
  title: string;
  description: string;
  statKey: StatKey;
  xpReward: number;
  stake: number;
  verify: string;
  penalty: string;
  reasoning: string;
  status: QuestStatus;
};

export type LogEntry = {
  id: string;
  type: LogType;
  text: string;
  timestamp: number;
};

export type GameState = {
  profile: Profile | null;
  stats: Stat[];
  quests: Quest[];
  logs: LogEntry[];
  level: number;
  rank: string;
  xp: number;
  hp: number;
  mp: number;
  activeTab: TabKey;
  scanComplete: boolean;
  questCycle: number;
};

const rankThresholds = [
  { rank: 'S', xp: 10000 },
  { rank: 'A', xp: 5000 },
  { rank: 'B', xp: 2500 },
  { rank: 'C', xp: 1200 },
  { rank: 'D', xp: 500 },
  { rank: 'E', xp: 0 },
];

export const defaultStats: Stat[] = [
  { key: 'STR', label: 'Strength', value: 12 },
  { key: 'AGI', label: 'Agility', value: 14 },
  { key: 'VIT', label: 'Vitality', value: 18 },
  { key: 'INT', label: 'Intellect', value: 16 },
  { key: 'SNS', label: 'Sense', value: 10 },
  { key: 'CHA', label: 'Charisma', value: 11 },
];

export function createEmptyState(): GameState {
  return {
    profile: null,
    stats: defaultStats,
    quests: [],
    logs: [createLog('SYS', 'SYSTEM SHELL ACTIVE. Awaiting profile scan.')],
    level: 1,
    rank: 'E',
    xp: 0,
    hp: 100,
    mp: 72,
    activeTab: 'Status',
    scanComplete: false,
    questCycle: 0,
  };
}

export function initializeProfile(profile: Profile): GameState {
  const quests = generateQuests(profile, 1);

  return {
    ...createEmptyState(),
    profile,
    quests,
    scanComplete: true,
    questCycle: 1,
    logs: [
      createLog('SYS', 'PROFILE SCAN COMPLETE. Parameters recorded.'),
      createLog('AI', `USER ${profile.name.toUpperCase()}. Initial quest cycle generated for ${profile.focus}.`),
    ],
  };
}

export function regenerateQuests(state: GameState): GameState {
  if (!state.profile) {
    return state;
  }

  const nextCycle = state.questCycle + 1;
  const quests = generateQuests(state.profile, nextCycle);

  return {
    ...state,
    activeTab: 'Quests',
    questCycle: nextCycle,
    quests,
    logs: [
      createLog('SYS', `QUEST CYCLE ${nextCycle} GENERATED. Previous pending data archived locally.`),
      ...state.logs,
    ],
  };
}

export function completeQuest(state: GameState, questId: string): GameState {
  const quest = state.quests.find((item) => item.id === questId);

  if (!quest || quest.status !== 'pending') {
    return state;
  }

  const statGain = Math.max(1, Math.floor(quest.xpReward / 35));
  const nextXp = state.xp + quest.xpReward;
  const nextLevel = calculateLevel(nextXp);
  const nextRank = calculateRank(nextXp);
  const rankedUp = nextRank !== state.rank;
  const leveledUp = nextLevel > state.level;

  const logs = [
    createLog('ACK', `${quest.title} complete. +${quest.xpReward} XP. ${quest.statKey} +${statGain}.`),
    createLog('AI', `RESULT ACCEPTED. ${quest.statKey} growth confirmed. Continue until resistance becomes baseline.`),
    ...(leveledUp ? [createLog('RANK', `LEVEL THRESHOLD REACHED. USER advanced to level ${nextLevel}.`)] : []),
    ...(rankedUp ? [createLog('RANK', `RANK RECALIBRATION COMPLETE. ${state.rank} -> ${nextRank}.`)] : []),
    ...state.logs,
  ];

  return {
    ...state,
    quests: state.quests.map((item) =>
      item.id === questId ? { ...item, status: 'complete' } : item,
    ),
    stats: adjustStat(state.stats, quest.statKey, statGain),
    xp: nextXp,
    level: nextLevel,
    rank: nextRank,
    hp: Math.min(100, state.hp + 3),
    mp: Math.max(0, state.mp - 4),
    logs,
  };
}

export function failQuest(state: GameState, questId: string): GameState {
  const quest = state.quests.find((item) => item.id === questId);

  if (!quest || quest.status !== 'pending') {
    return state;
  }

  const xpLoss = Math.ceil(quest.xpReward * 0.4);
  const statLoss = Math.max(1, quest.stake);
  const nextXp = Math.max(0, state.xp - xpLoss);
  const nextLevel = calculateLevel(nextXp);
  const nextRank = calculateRank(nextXp);

  return {
    ...state,
    quests: state.quests.map((item) =>
      item.id === questId ? { ...item, status: 'failed' } : item,
    ),
    stats: adjustStat(state.stats, quest.statKey, -statLoss),
    xp: nextXp,
    level: nextLevel,
    rank: nextRank,
    hp: Math.max(1, state.hp - quest.stake * 7),
    mp: Math.max(0, state.mp - quest.stake * 5),
    logs: [
      createLog('ERR', `${quest.title} failed. -${xpLoss} XP. ${quest.statKey} -${statLoss}.`),
      createLog('AI', `FAILURE RECORDED. Penalty applied. The System does not accept intention as evidence.`),
      ...state.logs,
    ],
  };
}

export function updateActiveTab(state: GameState, activeTab: TabKey): GameState {
  return { ...state, activeTab };
}

export function normalizeSavedState(state: GameState): GameState {
  const activeTab = state.activeTab as TabKey | 'Settings';

  return {
    ...state,
    activeTab: activeTab === 'Settings' ? 'Status' : activeTab,
  };
}

export function createLog(type: LogType, text: string): LogEntry {
  return {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    type,
    text,
    timestamp: Date.now(),
  };
}

function calculateLevel(xp: number) {
  return Math.floor(xp / 200) + 1;
}

function calculateRank(xp: number) {
  return rankThresholds.find((threshold) => xp >= threshold.xp)?.rank ?? 'E';
}

function adjustStat(stats: Stat[], statKey: StatKey, delta: number) {
  return stats.map((stat) =>
    stat.key === statKey
      ? { ...stat, value: Math.max(0, Math.min(100, stat.value + delta)) }
      : stat,
  );
}

function generateQuests(profile: Profile, cycle: number): Quest[] {
  const goals = profile.goals.filter(Boolean);
  const firstGoal = goals[0] ?? profile.focus;
  const secondGoal = goals[1] ?? 'daily discipline';
  const thirdGoal = goals[2] ?? 'visible progress';

  const questBank: Array<Omit<Quest, 'id' | 'status'>> = [
    {
      title: 'Silent Execution',
      description: `Spend 45 minutes advancing ${firstGoal}. No switching tasks.`,
      statKey: 'INT',
      xpReward: 120,
      stake: 3,
      verify: 'Manual proof note. Native verification locked.',
      penalty: 'XP decay and focus stat reduction.',
      reasoning: `Primary objective detected: ${firstGoal}. Resistance must be reduced.`,
    },
    {
      title: 'Body Calibration',
      description: 'Complete a 20 minute walk, workout, or mobility block.',
      statKey: 'VIT',
      xpReward: 90,
      stake: 2,
      verify: 'Simulated. Health Connect arrives in native phase.',
      penalty: 'HP reduction and vitality decay.',
      reasoning: 'Physical baseline affects every long-term objective.',
    },
    {
      title: 'Proof Artifact',
      description: `Create one visible artifact for ${secondGoal}. Screenshot or note it.`,
      statKey: 'SNS',
      xpReward: 110,
      stake: 3,
      verify: 'Manual proof note. Photo review is future phase.',
      penalty: 'Sense stat reduction for unverifiable effort.',
      reasoning: `The System prioritizes evidence over mood for ${secondGoal}.`,
    },
    {
      title: 'Social Signal',
      description: `Send one update, ask, or commitment related to ${thirdGoal}.`,
      statKey: 'CHA',
      xpReward: 80,
      stake: 2,
      verify: 'Manual confirmation. Network proof is not active.',
      penalty: 'Charisma growth suppressed for this cycle.',
      reasoning: 'Private effort compounds slower without external signal.',
    },
    {
      title: 'Night Audit',
      description: `Write 3 lines: progress, failure, next action for ${profile.focus}.`,
      statKey: 'INT',
      xpReward: 70,
      stake: 1,
      verify: 'Manual entry. Journal parsing is simulated.',
      penalty: 'MP reduction. Tomorrow starts with lower clarity.',
      reasoning: 'Unlogged cycles produce distorted self-assessment.',
    },
    {
      title: 'Friction Purge',
      description: 'Remove one distraction from your next 2 hour work window.',
      statKey: 'AGI',
      xpReward: 95,
      stake: 3,
      verify: 'Simulated. App usage access is locked for native Android.',
      penalty: 'Agility stat reduction for broken environment control.',
      reasoning: 'Speed increases when escape routes are removed.',
    },
  ];

  const offset = cycle % 2;
  return questBank.slice(offset, offset + 5).map((quest, index) => ({
    ...quest,
    id: `cycle-${cycle}-quest-${index + 1}`,
    status: 'pending',
  }));
}
