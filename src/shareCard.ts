import {
  buildSystemContext,
  getSystemMemorySummary,
  type GameState,
  type Title,
} from './system';

export type ShareCardKind =
  | 'awakening'
  | 'level_up'
  | 'title_unlocked'
  | 'daily_clear'
  | 'proof_streak'
  | 'boss_clear';

export type ShareCardData = {
  kind: ShareCardKind;
  label: string;
  headline: string;
  rankLine: string;
  titleLine: string;
  statLine: string;
  streakLine: string;
  footer: string;
  privacyLine: string;
  accent: 'cyan' | 'amber' | 'green' | 'violet';
};

export function buildShareCardData(
  state: GameState,
  kind: ShareCardKind,
  options: { title?: Title; headline?: string } = {},
): ShareCardData {
  const context = buildSystemContext(state);
  const memory = getSystemMemorySummary(state);
  const completed = state.quests.filter((quest) => quest.status === 'complete').length;
  const total = Math.max(1, state.quests.length);
  const strongest = state.stats
    .slice()
    .sort((a, b) => b.value - a.value)[0];
  const titleLine = options.title?.name ?? context.title;
  const base = {
    rankLine: `${state.rank}-RANK / LV.${state.level}`,
    titleLine,
    statLine: strongest ? `${strongest.key} ${strongest.value} / strongest stat` : 'Stats forming',
    streakLine: `Daily ${state.dailyStreak} / Proof ${state.proofStreak}`,
    footer: `Gatebound / ${new Date().toLocaleDateString()}`,
    privacyLine: 'Private proof hidden',
  };

  if (kind === 'title_unlocked') {
    return {
      ...base,
      kind,
      label: 'TITLE SIGNAL',
      headline: options.title?.name ?? 'Title Unlocked',
      statLine: `Signal formed from repeated behavior`,
      accent: 'violet',
    };
  }

  if (kind === 'level_up') {
    return {
      ...base,
      kind,
      label: 'LEVEL UP',
      headline: options.headline ?? `Level ${state.level} reached`,
      statLine: `${state.unallocatedStatPoints} stat point(s) ready`,
      accent: 'amber',
    };
  }

  if (kind === 'daily_clear') {
    return {
      ...base,
      kind,
      label: 'DAILY GATE CLEARED',
      headline: `${completed}/${total} quests complete`,
      statLine: `Best time: ${memory.bestCompletionTime}`,
      accent: 'green',
    };
  }

  if (kind === 'proof_streak') {
    return {
      ...base,
      kind,
      label: 'PROOF STREAK',
      headline: `${state.proofStreak} proof signals`,
      statLine: memory.preferredProof,
      accent: 'green',
    };
  }

  if (kind === 'boss_clear') {
    return {
      ...base,
      kind,
      label: 'BOSS GATE CLEARED',
      headline: options.headline ?? 'The System confirmed a boss clear',
      statLine: `Boss clear / Proof streak ${state.proofStreak}`,
      accent: 'violet',
    };
  }

  return {
    ...base,
    kind,
    label: 'AWAKENING RECORD',
    headline: options.headline ?? 'Gatebound awakened',
    statLine: 'Private proof hidden',
    accent: 'cyan',
  };
}

export function getShareCardReason(kind: ShareCardKind) {
  if (kind === 'title_unlocked') return 'Title unlock cards hide private proof and goals.';
  if (kind === 'level_up') return 'Level cards show rank growth without private notes.';
  if (kind === 'daily_clear') return 'Daily clear cards show completion only.';
  if (kind === 'proof_streak') return 'Proof streak cards never include proof text or photos.';
  if (kind === 'boss_clear') return 'Boss cards hide proof, goals, and private details.';
  return 'Awakening cards show public status only.';
}
