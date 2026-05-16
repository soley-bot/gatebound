import {
  passiveSkillDropPools,
  titleDropPools,
} from './systemCatalog';
import type {
  GameState,
  LogEntry,
  LogType,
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

function pickSystemReward<T>(items: readonly T[], state: GameState, salt: string): T {
  const seed = `${state.profile?.focus ?? 'system'}:${state.level}:${state.proofStreak}:${state.completedCycles}:${state.failedQuestCount}:${salt}`;
  const hash = seed.split('').reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return items[hash % items.length];
}
