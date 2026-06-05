import type { GameState, SkillKey, StatKey } from './systemTypes';

export type ClassPathKey = 'EXECUTOR' | 'STRATEGIST' | 'VANGUARD' | 'SCHOLAR' | 'SHADOW';

export type ClassPathClue = {
  label: string;
  value: string;
};

export type ClassPathSignal = {
  key: ClassPathKey;
  titleKey: `SYS_CLASS_${ClassPathKey}`;
  name: string;
  badge: 'FORMING' | 'PATH OPEN' | 'SYSTEM EVOLVED';
  summary: string;
  next: string;
  arc: string;
  icon: string;
  desc: string;
  effect: string;
  score: number;
  clues: ClassPathClue[];
  unlocked: boolean;
};

type ClassDefinition = {
  key: ClassPathKey;
  name: string;
  icon: string;
  desc: string;
  effect: string;
  arc: string;
  summary: string;
  next: string;
};

const CLASS_DEFINITIONS: Record<ClassPathKey, ClassDefinition> = {
  EXECUTOR: {
    key: 'EXECUTOR',
    name: 'EXECUTOR',
    icon: 'hammer',
    desc: 'A class path formed from repeated completion and direct output.',
    effect: 'Class passive: +4% quest XP and -1 Stamina completion cost.',
    arc: 'Execution Path',
    summary: 'The System sees a pattern of finishing visible work.',
    next: 'Keep clearing cycles and closing hard quests to sharpen the path.',
  },
  STRATEGIST: {
    key: 'STRATEGIST',
    name: 'STRATEGIST',
    icon: 'map',
    desc: 'A class path formed from planning, sequencing, and controlled scope.',
    effect: 'Class passive: -2 MP cost on active skills.',
    arc: 'Planning Path',
    summary: 'The System sees planning before pressure breaks the run.',
    next: 'Use clear proof and smaller steps to stabilize the next gate.',
  },
  VANGUARD: {
    key: 'VANGUARD',
    name: 'VANGUARD',
    icon: 'shield',
    desc: 'A class path formed from pressure, recovery, and boss-gate contact.',
    effect: 'Class passive: -1 HP damage and +1 Shield charge.',
    arc: 'Pressure Path',
    summary: 'The System sees you carrying pressure instead of avoiding it.',
    next: 'Protect HP, clear boss gates, and recover quickly after failures.',
  },
  SCHOLAR: {
    key: 'SCHOLAR',
    name: 'SCHOLAR',
    icon: 'brain',
    desc: 'A class path formed from proof quality, learning, and pattern reading.',
    effect: 'Class passive: strong proof earns +5% extra XP.',
    arc: 'Proof Path',
    summary: 'The System sees cleaner evidence and stronger learning signals.',
    next: 'Keep proof precise and let repeated evidence reveal the next branch.',
  },
  SHADOW: {
    key: 'SHADOW',
    name: 'SHADOW',
    icon: 'moon',
    desc: 'A class path formed from speed, quiet consistency, and late-cycle clears.',
    effect: 'Class passive: -1 cooldown hour and -1 Stamina completion cost.',
    arc: 'Silent Path',
    summary: 'The System sees momentum that moves before it announces itself.',
    next: 'Keep short proof loops alive and finish before the signal fades.',
  },
};

const CLASS_ORDER: ClassPathKey[] = ['EXECUTOR', 'STRATEGIST', 'VANGUARD', 'SCHOLAR', 'SHADOW'];

export function getClassPathSignal(state: GameState): ClassPathSignal {
  const existing = getExistingClassSignal(state);
  const scored = scoreClassPaths(state);
  const selected = existing?.key ?? scored[0].key;
  const definition = CLASS_DEFINITIONS[selected];
  const title = state.titles.find((item) => item.key === `SYS_CLASS_${selected}` && item.unlocked)
    ?? state.titles.find((item) => item.key === 'SYS_CLASS_FOUNDATION' && item.unlocked);
  const evolved = title?.origin === 'ai';
  const unlocked = Boolean(title) || isClassFoundationReady(state);

  return {
    key: selected,
    titleKey: `SYS_CLASS_${selected}`,
    name: title?.name ?? definition.name,
    badge: evolved ? 'SYSTEM EVOLVED' : title ? 'PATH OPEN' : 'FORMING',
    summary: title?.effect ?? definition.summary,
    next: title
      ? 'Repeat the same proof pattern to evolve the path.'
      : getClassReadinessLine(state, selected),
    arc: state.systemProtocol.currentArc || definition.arc,
    icon: title?.icon ?? definition.icon,
    desc: title?.desc ?? definition.desc,
    effect: title?.effect ?? definition.effect,
    score: scored.find((item) => item.key === selected)?.score ?? 0,
    clues: buildClassClues(state, selected),
    unlocked,
  };
}

export function isClassFoundationReady(state: GameState) {
  return state.level >= 3 && state.proofStreak >= 3;
}

function getExistingClassSignal(state: GameState): { key: ClassPathKey } | null {
  const title = state.titles.find((item) => item.unlocked && item.key.startsWith('SYS_CLASS_'));
  const key = title?.key.replace(/^SYS_CLASS_/, '');

  return isClassPathKey(key) ? { key } : null;
}

function scoreClassPaths(state: GameState): Array<{ key: ClassPathKey; score: number }> {
  return CLASS_ORDER
    .map((key) => ({ key, score: scoreClassPath(state, key) }))
    .sort((left, right) => right.score - left.score || CLASS_ORDER.indexOf(left.key) - CLASS_ORDER.indexOf(right.key));
}

function scoreClassPath(state: GameState, key: ClassPathKey) {
  const preferred = state.aiMemory.preferredQuestStats;
  const proofTypes = state.aiMemory.preferredProofTypes;
  const stats = (statKey: StatKey) => getStatValue(state, statKey);
  const skill = (skillKey: SkillKey) => state.skills.find((item) => item.key === skillKey);
  const completedQuestCount = state.quests.filter((quest) => quest.status === 'complete').length;
  const hardCompleteCount = state.quests.filter((quest) => quest.status === 'complete' && (quest.difficulty === 'hard' || quest.difficulty === 'boss')).length;
  const lateCompletion = state.aiMemory.completedHours.some((hour) => hour >= 21 || hour <= 5);

  if (key === 'EXECUTOR') {
    return state.completedCycles * 3
      + completedQuestCount
      + hardCompleteCount * 2
      + stats('STR') * 2
      + (preferred.includes('STR') ? 8 : 0);
  }
  if (key === 'STRATEGIST') {
    return stats('INT') * 3
      + (preferred.includes('INT') ? 8 : 0)
      + ((skill('BREAKDOWN')?.unlocked ? 1 : 0) * 5)
      + (state.systemProtocol.questDoctrine.length > 2 ? 2 : 0);
  }
  if (key === 'VANGUARD') {
    return state.bossStreak * 8
      + state.failedQuestCount * 2
      + stats('VIT') * 2
      + stats('STR')
      + (preferred.includes('VIT') ? 5 : 0);
  }
  if (key === 'SCHOLAR') {
    return state.proofStreak * 3
      + stats('INT')
      + stats('SNS') * 2
      + (state.aiMemory.proofQualityTrend === 'strong' ? 10 : state.aiMemory.proofQualityTrend === 'steady' ? 5 : 0)
      + (proofTypes.includes('note') || proofTypes.includes('timer') ? 5 : 0);
  }

  return stats('AGI') * 2
    + stats('SNS') * 2
    + (lateCompletion ? 6 : 0)
    + (proofTypes.includes('photo') || proofTypes.includes('screenshot') ? 5 : 0)
    + (state.titles.some((title) => title.key === 'NIGHT_HUNTER' && title.unlocked) ? 8 : 0);
}

function buildClassClues(state: GameState, key: ClassPathKey): ClassPathClue[] {
  if (key === 'EXECUTOR') {
    return [
      { label: 'CYCLES', value: `${state.completedCycles}/2` },
      { label: 'STR', value: String(getStatValue(state, 'STR')) },
      { label: 'PROOF', value: `${state.proofStreak}/3` },
    ];
  }
  if (key === 'STRATEGIST') {
    return [
      { label: 'INT', value: String(getStatValue(state, 'INT')) },
      { label: 'BREAKDOWN', value: state.skills.find((skill) => skill.key === 'BREAKDOWN')?.unlocked ? 'READY' : 'LOCKED' },
      { label: 'PROOF', value: `${state.proofStreak}/3` },
    ];
  }
  if (key === 'VANGUARD') {
    return [
      { label: 'BOSS', value: String(state.bossStreak) },
      { label: 'VIT', value: String(getStatValue(state, 'VIT')) },
      { label: 'RECOVERY', value: String(state.failedQuestCount) },
    ];
  }
  if (key === 'SCHOLAR') {
    return [
      { label: 'PROOF', value: `${state.proofStreak}/3` },
      { label: 'SNS', value: String(getStatValue(state, 'SNS')) },
      { label: 'QUALITY', value: state.aiMemory.proofQualityTrend.toUpperCase() },
    ];
  }

  return [
    { label: 'AGI', value: String(getStatValue(state, 'AGI')) },
    { label: 'SNS', value: String(getStatValue(state, 'SNS')) },
    { label: 'WINDOW', value: state.aiMemory.bestCompletionHour === null ? 'WATCHING' : `${state.aiMemory.bestCompletionHour}:00` },
  ];
}

function getClassReadinessLine(state: GameState, key: ClassPathKey) {
  const levelLeft = Math.max(0, 3 - state.level);
  const proofLeft = Math.max(0, 3 - state.proofStreak);
  const needs = [
    levelLeft > 0 ? `reach level ${state.level + levelLeft}` : null,
    proofLeft > 0 ? `${proofLeft} proof signal(s)` : null,
  ].filter(Boolean);

  if (needs.length > 0) return `Class forming: ${needs.join(' and ')} left.`;
  return `${CLASS_DEFINITIONS[key].name} signal ready. Clear one accepted proof to lock the path.`;
}

function getStatValue(state: GameState, key: StatKey) {
  return state.stats.find((stat) => stat.key === key)?.value ?? 0;
}

function isClassPathKey(value: unknown): value is ClassPathKey {
  return typeof value === 'string' && CLASS_ORDER.includes(value as ClassPathKey);
}
