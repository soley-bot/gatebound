import { sumStatSpend } from './systemProgression';
import type {
  AllocationInput,
  GameState,
  LogEntry,
  LogType,
  Skill,
  SkillKey,
  Stat,
  StatKey,
} from './system';

type LevelAllocationRuntime = {
  adjustStat: (stats: Stat[], statKey: StatKey, delta: number) => Stat[];
  createLog: (type: LogType, text: string) => LogEntry;
  recalculateDerivedState: (state: GameState) => GameState;
};

export function allocateLevelUp(
  state: GameState,
  input: AllocationInput,
  runtime: LevelAllocationRuntime,
): GameState {
  const statSpend = sumStatSpend(input.stats);
  const skillKeys = getAllocationSkillKeys(input);
  const skillSpend = skillKeys.length;
  const expectedStatSpend = state.pendingAllocation?.statPoints ?? state.unallocatedStatPoints;
  const expectedSkillSpend = state.pendingAllocation?.skillPoints ?? 0;

  if (statSpend !== expectedStatSpend) {
    throw new Error(`Allocation requires exactly ${expectedStatSpend} stat point(s).`);
  }

  if (new Set(skillKeys).size !== skillKeys.length) {
    throw new Error('Allocation cannot include duplicate skill keys.');
  }

  const unknownSkillKey = skillKeys.find((skillKey) => !state.skills.some((skill) => skill.key === skillKey));

  if (unknownSkillKey) {
    throw new Error(`Unknown skill key: ${unknownSkillKey}.`);
  }

  const maxedSkill = skillKeys
    .map((skillKey) => state.skills.find((skill) => skill.key === skillKey))
    .find((skill): skill is Skill => Boolean(skill && !canAllocateSkillPoint(skill)));

  if (maxedSkill) {
    throw new Error(`${maxedSkill.name} is already at max level.`);
  }

  if (skillSpend !== expectedSkillSpend) {
    throw new Error(`Allocation requires exactly ${expectedSkillSpend} skill point(s).`);
  }

  if (statSpend > state.unallocatedStatPoints || skillSpend > state.unallocatedSkillPoints) {
    throw new Error('Allocation exceeds available points.');
  }

  const nextStats = (Object.entries(input.stats) as Array<[StatKey, number]>).reduce(
    (stats, [statKey, amount]) => runtime.adjustStat(stats, statKey, amount),
    state.stats,
  );
  const nextSkills = skillKeys.reduce(
    (skills, skillKey) => unlockOrUpgradeSkill(skills, skillKey),
    state.skills,
  );

  return runtime.recalculateDerivedState({
    ...state,
    stats: nextStats,
    skills: nextSkills,
    unallocatedStatPoints: state.unallocatedStatPoints - statSpend,
    unallocatedSkillPoints: state.unallocatedSkillPoints - skillSpend,
    pendingAllocation: null,
    logs: [
      runtime.createLog('SYS', `ALLOCATION COMPLETE. ${statSpend} stat point(s) and ${skillSpend} skill point(s) assigned.`),
      ...state.logs,
    ],
  });
}

export function canAllocateSkillPoint(skill: Skill) {
  return !skill.unlocked || skill.level < skill.maxLevel;
}

function getAllocationSkillKeys(input: AllocationInput): SkillKey[] {
  return [
    ...(input.skillKeys ?? []),
    ...(input.skillKey ? [input.skillKey] : []),
  ];
}

function unlockOrUpgradeSkill(skills: Skill[], skillKey: SkillKey) {
  return skills.map((skill) => {
    if (skill.key !== skillKey) {
      return skill;
    }

    if (!canAllocateSkillPoint(skill)) {
      throw new Error(`${skill.name} is already at max level.`);
    }

    return {
      ...skill,
      unlocked: true,
      level: skill.unlocked ? skill.level + 1 : 1,
    };
  });
}
