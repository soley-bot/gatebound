import { getSystemTheme } from './systemTheme';
import type { GameState, QuestDifficulty, QuestStatus, StatKey, SystemPersonaKey } from './systemTypes';

export type AllyRivalMode = 'ally' | 'rival';

export type AllyRivalGateState = 'unstarted' | 'active' | 'cleared' | 'broken';

export type AllyRivalPublicPlayer = {
  alias: string;
  persona: SystemPersonaKey;
  alignment: string;
  rank: string;
  level: number;
  strongestStat: { key: StatKey; value: number } | null;
  equippedTitle: string | null;
};

export type AllyRivalWeeklyGate = {
  weekKey: string;
  totalQuests: number;
  completedQuests: number;
  pendingQuests: number;
  failedQuests: number;
  bossQuests: number;
  bossClears: number;
  dailyStreak: number;
  proofStreak: number;
  completedCycles: number;
  progressPercent: number;
  score: number;
  state: AllyRivalGateState;
  statMix: Array<{ key: StatKey; count: number }>;
  difficultyMix: Array<{ difficulty: QuestDifficulty; count: number }>;
};

export type AllyRivalSignal = {
  version: 1;
  kind: 'gatebound.ally_rival_signal';
  code: string;
  generatedAt: number;
  mode: AllyRivalMode;
  privacy: 'public_weekly_signal';
  player: AllyRivalPublicPlayer;
  weeklyGate: AllyRivalWeeklyGate;
};

export type AllyRivalReadout = {
  weekKey: string;
  mode: AllyRivalMode;
  status: 'waiting' | 'in_sync' | 'self_ahead' | 'peer_ahead' | 'tied';
  participants: Array<{
    side: 'self' | 'peer';
    code: string;
    alias: string;
    rankLine: string;
    alignment: string;
    gateState: AllyRivalGateState;
    progressLine: string;
    score: number;
  }>;
  sharedProgress: {
    completedQuests: number;
    totalQuests: number;
    progressPercent: number;
    scoreSpread: number;
    bothCleared: boolean;
  };
  accountabilityLine: string;
  privacyLine: 'Only public weekly progress is shown. Private goals, proof, photos, chat, and account details stay hidden.';
};

type PublicStateInput = Pick<
  GameState,
  | 'profile'
  | 'stats'
  | 'titles'
  | 'quests'
  | 'rank'
  | 'level'
  | 'equippedTitleKey'
  | 'dailyStreak'
  | 'proofStreak'
  | 'completedCycles'
  | 'timezoneOffsetMinutes'
>;

const DEFAULT_ALIAS = 'Gatebound Candidate';
const EMAIL_LIKE_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
const CODE_PATTERN = /^GB-[A-Z0-9]{4}-[A-Z0-9]{4}$/;
const STAT_KEYS: StatKey[] = ['STR', 'AGI', 'VIT', 'INT', 'SNS', 'CHA'];
const QUEST_DIFFICULTIES: QuestDifficulty[] = ['easy', 'normal', 'hard', 'boss'];

export function buildAllyRivalInviteSignal(
  state: PublicStateInput,
  options: { mode?: AllyRivalMode; now: number; alias?: string },
): AllyRivalSignal {
  const mode = normalizeMode(options.mode);
  const weekKey = getAllyRivalWeekKey(options.now, state.timezoneOffsetMinutes);
  const player = buildPublicPlayer(state, options.alias);
  const weeklyGate = buildWeeklyGate(state, weekKey);
  const base = {
    version: 1 as const,
    kind: 'gatebound.ally_rival_signal' as const,
    generatedAt: options.now,
    mode,
    privacy: 'public_weekly_signal' as const,
    player,
    weeklyGate,
  };

  return {
    ...base,
    code: createInviteCode(base),
  };
}

export function normalizeAllyRivalSignal(input: unknown): AllyRivalSignal | null {
  const raw = parseIncomingSignal(input);
  if (!isRecord(raw)) return null;

  const weeklyGate = normalizeWeeklyGate(raw.weeklyGate);
  if (!weeklyGate) return null;

  const player = normalizePublicPlayer(raw.player);
  if (!player) return null;

  const mode = normalizeMode(raw.mode);
  const generatedAt = normalizeNonNegativeInteger(raw.generatedAt);
  const code = typeof raw.code === 'string' && CODE_PATTERN.test(raw.code)
    ? raw.code
    : createInviteCode({
      version: 1,
      kind: 'gatebound.ally_rival_signal',
      generatedAt,
      mode,
      privacy: 'public_weekly_signal',
      player,
      weeklyGate,
    });

  return {
    version: 1,
    kind: 'gatebound.ally_rival_signal',
    code,
    generatedAt,
    mode,
    privacy: 'public_weekly_signal',
    player,
    weeklyGate,
  };
}

export function deriveAllyRivalWeeklyReadout(
  self: AllyRivalSignal,
  peerInput: unknown,
): AllyRivalReadout {
  const peer = normalizeAllyRivalSignal(peerInput);
  const participants = [
    buildParticipant('self', self),
    ...(peer ? [buildParticipant('peer' as const, peer)] : []),
  ];
  const peerGate = peer?.weeklyGate;
  const selfGate = self.weeklyGate;
  const totalQuests = selfGate.totalQuests + (peerGate?.totalQuests ?? 0);
  const completedQuests = selfGate.completedQuests + (peerGate?.completedQuests ?? 0);
  const progressPercent = totalQuests > 0
    ? Math.round((completedQuests / totalQuests) * 100)
    : 0;
  const scoreSpread = peer ? Math.abs(selfGate.score - peer.weeklyGate.score) : 0;

  return {
    weekKey: selfGate.weekKey,
    mode: self.mode,
    status: getReadoutStatus(self, peer),
    participants,
    sharedProgress: {
      completedQuests,
      totalQuests,
      progressPercent,
      scoreSpread,
      bothCleared: Boolean(peerGate && selfGate.state === 'cleared' && peerGate.state === 'cleared'),
    },
    accountabilityLine: buildAccountabilityLine(self, peer),
    privacyLine: 'Only public weekly progress is shown. Private goals, proof, photos, chat, and account details stay hidden.',
  };
}

export function getAllyRivalWeekKey(now: number, timezoneOffsetMinutes = 0) {
  const localMs = now - timezoneOffsetMinutes * 60 * 1000;
  const localDate = new Date(localMs);
  const day = localDate.getUTCDay();
  const mondayOffset = (day + 6) % 7;
  const monday = new Date(Date.UTC(
    localDate.getUTCFullYear(),
    localDate.getUTCMonth(),
    localDate.getUTCDate() - mondayOffset,
  ));

  return `WEEK-${monday.toISOString().slice(0, 10)}`;
}

function buildPublicPlayer(state: PublicStateInput, alias?: string): AllyRivalPublicPlayer {
  const persona = state.profile?.systemPersona ?? 'TACTICIAN';
  const theme = getSystemTheme(persona);
  const strongestStat = state.stats
    .slice()
    .sort((a, b) => b.value - a.value)[0];
  const equippedTitle = state.equippedTitleKey
    ? state.titles.find((title) => title.key === state.equippedTitleKey && title.unlocked)
    : null;

  return {
    alias: sanitizePublicText(alias ?? state.profile?.name, DEFAULT_ALIAS, 32),
    persona,
    alignment: theme.alignment,
    rank: sanitizePublicText(state.rank, 'UNRANKED', 12).toUpperCase(),
    level: clampInteger(state.level, 1, 999),
    strongestStat: strongestStat
      ? { key: strongestStat.key, value: clampInteger(strongestStat.value, 0, 999) }
      : null,
    equippedTitle: equippedTitle ? sanitizePublicText(equippedTitle.name, 'Equipped title', 36) : null,
  };
}

function buildWeeklyGate(state: PublicStateInput, weekKey: string): AllyRivalWeeklyGate {
  const totalQuests = state.quests.length;
  const completedQuests = countQuests(state, 'complete');
  const pendingQuests = countQuests(state, 'pending');
  const failedQuests = countQuests(state, 'failed');
  const bossQuests = state.quests.filter((quest) => quest.difficulty === 'boss').length;
  const bossClears = state.quests.filter((quest) => quest.difficulty === 'boss' && quest.status === 'complete').length;
  const progressPercent = totalQuests > 0 ? Math.round((completedQuests / totalQuests) * 100) : 0;

  return {
    weekKey,
    totalQuests,
    completedQuests,
    pendingQuests,
    failedQuests,
    bossQuests,
    bossClears,
    dailyStreak: clampInteger(state.dailyStreak, 0, 999),
    proofStreak: clampInteger(state.proofStreak, 0, 999),
    completedCycles: clampInteger(state.completedCycles, 0, 999),
    progressPercent,
    score: calculateWeeklyScore({
      completedQuests,
      failedQuests,
      bossClears,
      dailyStreak: state.dailyStreak,
      proofStreak: state.proofStreak,
      completedCycles: state.completedCycles,
    }),
    state: getGateState(totalQuests, completedQuests, failedQuests),
    statMix: countByStat(state),
    difficultyMix: countByDifficulty(state),
  };
}

function normalizeWeeklyGate(value: unknown): AllyRivalWeeklyGate | null {
  if (!isRecord(value) || typeof value.weekKey !== 'string') return null;
  const totalQuests = clampInteger(value.totalQuests, 0, 99);
  const completedQuests = clampInteger(value.completedQuests, 0, totalQuests);
  const failedQuests = clampInteger(value.failedQuests, 0, totalQuests);
  const pendingQuests = clampInteger(value.pendingQuests, 0, totalQuests);
  const bossQuests = clampInteger(value.bossQuests, 0, totalQuests);
  const bossClears = clampInteger(value.bossClears, 0, bossQuests);
  const progressPercent = totalQuests > 0 ? Math.round((completedQuests / totalQuests) * 100) : 0;

  return {
    weekKey: sanitizePublicText(value.weekKey, 'WEEK-UNKNOWN', 24),
    totalQuests,
    completedQuests,
    pendingQuests,
    failedQuests,
    bossQuests,
    bossClears,
    dailyStreak: clampInteger(value.dailyStreak, 0, 999),
    proofStreak: clampInteger(value.proofStreak, 0, 999),
    completedCycles: clampInteger(value.completedCycles, 0, 999),
    progressPercent,
    score: clampInteger(value.score, 0, 99999),
    state: normalizeGateState(value.state, getGateState(totalQuests, completedQuests, failedQuests)),
    statMix: normalizeStatMix(value.statMix),
    difficultyMix: normalizeDifficultyMix(value.difficultyMix),
  };
}

function normalizePublicPlayer(value: unknown): AllyRivalPublicPlayer | null {
  if (!isRecord(value)) return null;
  const persona = normalizePersona(value.persona);
  const strongestStat = isRecord(value.strongestStat) && isStatKey(value.strongestStat.key)
    ? { key: value.strongestStat.key, value: clampInteger(value.strongestStat.value, 0, 999) }
    : null;

  return {
    alias: sanitizePublicText(value.alias, DEFAULT_ALIAS, 32),
    persona,
    alignment: sanitizePublicText(value.alignment, getSystemTheme(persona).alignment, 24),
    rank: sanitizePublicText(value.rank, 'UNRANKED', 12).toUpperCase(),
    level: clampInteger(value.level, 1, 999),
    strongestStat,
    equippedTitle: typeof value.equippedTitle === 'string'
      ? sanitizePublicText(value.equippedTitle, 'Equipped title', 36)
      : null,
  };
}

function calculateWeeklyScore(input: {
  completedQuests: number;
  failedQuests: number;
  bossClears: number;
  dailyStreak: number;
  proofStreak: number;
  completedCycles: number;
}) {
  return Math.max(
    0,
    input.completedQuests * 100
      + input.bossClears * 50
      + clampInteger(input.dailyStreak, 0, 999) * 10
      + clampInteger(input.proofStreak, 0, 999) * 5
      + clampInteger(input.completedCycles, 0, 999) * 15
      - input.failedQuests * 35,
  );
}

function getGateState(total: number, complete: number, failed: number): AllyRivalGateState {
  if (total === 0) return 'unstarted';
  if (complete >= total) return 'cleared';
  if (failed > 0) return 'broken';
  return 'active';
}

function getReadoutStatus(self: AllyRivalSignal, peer: AllyRivalSignal | null): AllyRivalReadout['status'] {
  if (!peer) return 'waiting';
  if (self.weeklyGate.weekKey === peer.weeklyGate.weekKey && self.weeklyGate.score === peer.weeklyGate.score) {
    return 'in_sync';
  }
  if (self.weeklyGate.score === peer.weeklyGate.score) return 'tied';
  return self.weeklyGate.score > peer.weeklyGate.score ? 'self_ahead' : 'peer_ahead';
}

function buildAccountabilityLine(self: AllyRivalSignal, peer: AllyRivalSignal | null) {
  if (!peer) return 'Share this code to open a local weekly accountability gate.';
  if (self.mode === 'ally') {
    return `${self.player.alias} and ${peer.player.alias}: ${self.weeklyGate.completedQuests + peer.weeklyGate.completedQuests} public clears this week.`;
  }
  if (self.weeklyGate.score === peer.weeklyGate.score) {
    return `${self.player.alias} and ${peer.player.alias} are tied on public weekly pressure.`;
  }
  const leader = self.weeklyGate.score > peer.weeklyGate.score ? self.player.alias : peer.player.alias;
  return `${leader} is ahead on public weekly pressure.`;
}

function buildParticipant(side: 'self' | 'peer', signal: AllyRivalSignal): AllyRivalReadout['participants'][number] {
  return {
    side,
    code: signal.code,
    alias: signal.player.alias,
    rankLine: `${signal.player.rank}-RANK / LV.${signal.player.level}`,
    alignment: signal.player.alignment,
    gateState: signal.weeklyGate.state,
    progressLine: `${signal.weeklyGate.completedQuests}/${signal.weeklyGate.totalQuests} public gates`,
    score: signal.weeklyGate.score,
  };
}

function countQuests(state: PublicStateInput, status: QuestStatus) {
  return state.quests.filter((quest) => quest.status === status).length;
}

function countByStat(state: PublicStateInput): Array<{ key: StatKey; count: number }> {
  return STAT_KEYS
    .map((key) => ({ key, count: state.quests.filter((quest) => quest.statKey === key).length }))
    .filter((item) => item.count > 0);
}

function countByDifficulty(state: PublicStateInput): Array<{ difficulty: QuestDifficulty; count: number }> {
  return QUEST_DIFFICULTIES
    .map((difficulty) => ({ difficulty, count: state.quests.filter((quest) => quest.difficulty === difficulty).length }))
    .filter((item) => item.count > 0);
}

function normalizeStatMix(value: unknown): Array<{ key: StatKey; count: number }> {
  if (!Array.isArray(value)) return [];
  return value
    .filter(isRecord)
    .filter((item): item is { key: StatKey; count: unknown } => isStatKey(item.key))
    .map((item) => ({ key: item.key, count: clampInteger(item.count, 0, 99) }))
    .filter((item) => item.count > 0);
}

function normalizeDifficultyMix(value: unknown): Array<{ difficulty: QuestDifficulty; count: number }> {
  if (!Array.isArray(value)) return [];
  return value
    .filter(isRecord)
    .filter((item): item is { difficulty: QuestDifficulty; count: unknown } =>
      typeof item.difficulty === 'string' && QUEST_DIFFICULTIES.includes(item.difficulty as QuestDifficulty))
    .map((item) => ({ difficulty: item.difficulty, count: clampInteger(item.count, 0, 99) }))
    .filter((item) => item.count > 0);
}

function createInviteCode(value: unknown) {
  const input = stableStringify(value);
  const hash = hashText(input).toString(36).toUpperCase().padStart(8, '0').slice(-8);
  return `GB-${hash.slice(0, 4)}-${hash.slice(4)}`;
}

function hashText(input: string) {
  let hash = 2166136261;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (isRecord(value)) {
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value);
}

function parseIncomingSignal(input: unknown) {
  if (typeof input !== 'string') return input;
  try {
    return JSON.parse(input);
  } catch {
    return null;
  }
}

function sanitizePublicText(value: unknown, fallback: string, maxLength: number) {
  if (typeof value !== 'string') return fallback;
  if (EMAIL_LIKE_PATTERN.test(value)) return fallback;
  const cleaned = value
    .replace(/[^\w ./#:-]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
  return cleaned.length > 0 ? cleaned : fallback;
}

function normalizeMode(value: unknown): AllyRivalMode {
  return value === 'rival' ? 'rival' : 'ally';
}

function normalizeGateState(value: unknown, fallback: AllyRivalGateState): AllyRivalGateState {
  return value === 'unstarted' || value === 'active' || value === 'cleared' || value === 'broken'
    ? value
    : fallback;
}

function normalizePersona(value: unknown): SystemPersonaKey {
  return value === 'MONARCH' || value === 'TACTICIAN' || value === 'MENTOR' || value === 'RIVAL'
    ? value
    : 'TACTICIAN';
}

function isStatKey(value: unknown): value is StatKey {
  return typeof value === 'string' && STAT_KEYS.includes(value as StatKey);
}

function normalizeNonNegativeInteger(value: unknown) {
  return clampInteger(value, 0, Number.MAX_SAFE_INTEGER);
}

function clampInteger(value: unknown, min: number, max: number) {
  const numberValue = typeof value === 'number' && Number.isFinite(value) ? Math.trunc(value) : min;
  return Math.max(min, Math.min(max, numberValue));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
