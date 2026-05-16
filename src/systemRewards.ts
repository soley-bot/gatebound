import {
  LOG_CAP,
  passiveSkillDropPools,
  titleDropPools,
} from './systemCatalog';
import type {
  GameState,
  LogEntry,
  LogType,
  Skill,
  SystemRewardFlavor,
  Title,
  TitleKey,
  TitleProgress,
} from './system';

export function getTitleProgress(state: GameState, titleKey: TitleKey): TitleProgress {
  const progressByTitle: Record<string, { current: number; target: number; label: string }> = {
    THE_PERSISTENT: {
      current: state.dailyStreak,
      target: 7,
      label: 'daily completion streak',
    },
    IRON_WILL: {
      current: state.failedQuestCount,
      target: 3,
      label: 'recorded recovery failures',
    },
    NIGHT_HUNTER: {
      current: state.completedCycles,
      target: 5,
      label: 'completed quest cycles',
    },
    PROOF_BEARER: {
      current: state.proofStreak,
      target: 10,
      label: 'accepted proof streak',
    },
  };
  const title = state.titles.find((item) => item.key === titleKey);
  const progress = progressByTitle[titleKey] ?? {
    current: title?.unlocked ? 1 : 0,
    target: 1,
    label: 'system reward signal',
  };

  return {
    ...progress,
    current: Math.max(0, progress.current),
    complete: progress.current >= progress.target,
  };
}

export function getTitleUnlockClue(state: GameState, titleKey: TitleKey): string {
  const progress = getTitleProgress(state, titleKey);
  const remaining = Math.max(0, progress.target - progress.current);

  if (progress.complete) return 'Signal ready.';
  if (titleKey === 'THE_PERSISTENT') return `${remaining} daily clear(s) left`;
  if (titleKey === 'IRON_WILL') return `${remaining} recovery signal(s) left`;
  if (titleKey === 'NIGHT_HUNTER') return `${remaining} completed cycle(s) left`;
  if (titleKey === 'PROOF_BEARER') return `${remaining} proof streak(s) left`;

  return 'Keep clearing gates';
}

export function getSkillUnlockClue(state: GameState, skillKey: string): string {
  const skill = state.skills.find((item) => item.key === skillKey);

  if (!skill) return 'Signal missing';
  if (skill.unlocked) return 'Skill ready';
  if (skillKey === 'TIME_EXTEND') return state.level >= 3 ? 'Spend 1 skill point' : `Reach level ${3 - state.level} more`;

  return skill.unlockRequirement.replace(/^Spend /, 'Need ');
}

export function getNewlyUnlockedTitles(previous: GameState, next: GameState): Title[] {
  return next.titles.filter((title) =>
    title.unlocked && !previous.titles.some((previousTitle) =>
      previousTitle.key === title.key && previousTitle.unlocked,
    ),
  );
}

export function unlockTitles(state: GameState) {
  return state.titles.map((title) => {
    if (title.key === 'THE_PERSISTENT' && state.dailyStreak >= 7) {
      return { ...title, unlocked: true };
    }
    if (title.key === 'IRON_WILL' && state.failedQuestCount >= 3) {
      return { ...title, unlocked: true };
    }
    if (title.key === 'NIGHT_HUNTER' && state.completedCycles >= 5) {
      return { ...title, unlocked: true };
    }
    if (title.key === 'PROOF_BEARER' && state.proofStreak >= 10) {
      return { ...title, unlocked: true };
    }
    return title;
  });
}

export function applySystemRewardDrops(
  state: GameState,
  createLogEntry: (type: LogType, text: string) => LogEntry,
): GameState {
  let titles = state.titles;
  let skills = state.skills;
  const logs: LogEntry[] = [];

  for (const pool of titleDropPools) {
    const key = `SYS_TITLE_${pool.id}`;
    if (!pool.shouldDrop(state) || titles.some((title) => title.key === key)) {
      continue;
    }

    const selected = pickSystemReward(pool.titles, state, pool.id);
    titles = [
      ...titles,
      {
        key,
        name: selected.name,
        icon: selected.icon,
        unlocked: true,
        desc: selected.desc,
        effect: selected.effect,
        origin: 'system',
      },
    ];
    logs.push(createLogEntry('RANK', `SYSTEM TITLE DROP: ${selected.name}.`));
  }

  for (const pool of passiveSkillDropPools) {
    const key = `SYS_SKILL_${pool.id}`;
    if (!pool.shouldDrop(state) || skills.some((skill) => skill.key === key)) {
      continue;
    }

    const selected = pickSystemReward(pool.skills, state, pool.id);
    skills = [
      ...skills,
      {
        key,
        name: selected.name,
        icon: selected.icon,
        level: 1,
        maxLevel: 1,
        unlocked: true,
        type: 'active',
        mpCost: 0,
        cd: 'PASSIVE',
        cooldownHours: 0,
        cooldownUntil: null,
        unlockRequirement: 'System reward drop.',
        desc: selected.desc,
        origin: 'system',
      },
    ];
    logs.push(createLogEntry('SYS', `SYSTEM SKILL DROP: ${selected.name}.`));
  }

  return logs.length > 0
    ? { ...state, titles, skills, logs: [...logs, ...state.logs] }
    : { ...state, titles, skills };
}

export function applySystemRewardFlavor(state: GameState, flavorInput: SystemRewardFlavor): GameState {
  const flavor = normalizeSystemRewardFlavor(flavorInput);
  if (!flavor) return state;

  if (flavor.kind === 'title') {
    const target = state.titles.find((title) => title.key === flavor.key);
    if (!target || !target.unlocked || !isFlavorableOrigin(target.origin)) return state;

    const titles = state.titles.map((title) =>
      title.key === flavor.key
        ? {
            ...title,
            name: flavor.name ?? title.name,
            icon: flavor.icon ?? title.icon,
            desc: flavor.desc ?? title.desc,
            effect: flavor.effect ?? title.effect,
            origin: 'ai' as const,
          }
        : title,
    );

    return {
      ...state,
      titles,
      logs: [createRewardLog('RANK', `AI TITLE FLAVOR: ${flavor.name ?? target.name}.`), ...state.logs].slice(0, LOG_CAP),
    };
  }

  const target = state.skills.find((skill) => skill.key === flavor.key);
  if (!target || !target.unlocked || !isFlavorableOrigin(target.origin)) return state;

  const skills = state.skills.map((skill): Skill =>
    skill.key === flavor.key
      ? {
          ...skill,
          name: flavor.name ?? skill.name,
          icon: flavor.icon ?? skill.icon,
          desc: flavor.desc ?? skill.desc,
          origin: 'ai' as const,
        }
      : skill,
  );

  return {
    ...state,
    skills,
    logs: [createRewardLog('SYS', `AI SKILL FLAVOR: ${flavor.name ?? target.name}.`), ...state.logs].slice(0, LOG_CAP),
  };
}

function pickSystemReward<T>(items: readonly T[], state: GameState, salt: string): T {
  const seed = `${state.profile?.focus ?? 'system'}:${state.level}:${state.proofStreak}:${state.completedCycles}:${state.failedQuestCount}:${salt}`;
  const hash = seed.split('').reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return items[hash % items.length];
}

function normalizeSystemRewardFlavor(input: SystemRewardFlavor): SystemRewardFlavor | null {
  if (!input || (input.kind !== 'title' && input.kind !== 'skill')) return null;
  const key = clampRewardText(input.key, '', 80);
  if (!key) return null;

  return {
    kind: input.kind,
    key,
    name: input.name ? clampRewardText(input.name, '', 36).toUpperCase() : undefined,
    icon: input.icon ? clampRewardText(input.icon, '', 16) : undefined,
    desc: input.desc ? clampRewardText(input.desc, '', 120) : undefined,
    effect: input.effect ? clampRewardText(input.effect, '', 100) : undefined,
  };
}

function clampRewardText(value: unknown, fallback: string, maxLength: number) {
  const text = typeof value === 'string' && value.trim().length > 0 ? value.trim() : fallback;
  return text.length <= maxLength ? text : `${text.slice(0, Math.max(0, maxLength - 3)).trim()}...`;
}

function isFlavorableOrigin(origin: unknown) {
  return origin === 'system' || origin === 'ai';
}

function createRewardLog(type: LogType, text: string): LogEntry {
  const timestamp = Date.now();
  return {
    id: `${timestamp}-${Math.random().toString(36).slice(2, 8)}`,
    type,
    text,
    timestamp,
  };
}
