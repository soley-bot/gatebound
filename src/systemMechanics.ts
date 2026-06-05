import type {
  GameState,
  ProofType,
  Quest,
  QuestCompletionProof,
  Skill,
  StatKey,
  StoredProofQuality,
} from './systemTypes';

export type MechanicModifiers = {
  xpMultiplier: number;
  strongProofXpMultiplier: number;
  completionStaminaDiscount: number;
  mpCostDiscount: number;
  cooldownReductionHours: number;
  hpDamageReduction: number;
  penaltyXpMultiplier: number;
  statLossReduction: number;
  staminaRecoveryBonusPerHour: number;
  dailyClearRestore: number;
  shieldBonusCharges: number;
};

const EMPTY_MODIFIERS: MechanicModifiers = {
  xpMultiplier: 1,
  strongProofXpMultiplier: 1,
  completionStaminaDiscount: 0,
  mpCostDiscount: 0,
  cooldownReductionHours: 0,
  hpDamageReduction: 0,
  penaltyXpMultiplier: 1,
  statLossReduction: 0,
  staminaRecoveryBonusPerHour: 0,
  dailyClearRestore: 0,
  shieldBonusCharges: 0,
};

export function getMechanicModifiers(state: GameState): MechanicModifiers {
  const modifiers = { ...EMPTY_MODIFIERS };
  const hasTitle = (key: string) => state.titles.some((title) => title.key === key && title.unlocked);
  const hasSkill = (key: string) => state.skills.some((skill) => skill.key === key && skill.unlocked);
  const classKey = state.titles.find((title) => title.unlocked && title.key.startsWith('SYS_CLASS_'))?.key ?? '';

  if (hasTitle('THE_PERSISTENT')) modifiers.xpMultiplier += 0.05;
  if (hasTitle('IRON_WILL')) modifiers.penaltyXpMultiplier *= 0.9;
  if (hasTitle('NIGHT_HUNTER')) modifiers.completionStaminaDiscount += 1;
  if (hasTitle('PROOF_BEARER')) modifiers.strongProofXpMultiplier += 0.04;

  if (hasTitle('SYS_TITLE_FIRST_PROOF')) modifiers.strongProofXpMultiplier += 0.02;
  if (hasTitle('SYS_TITLE_CYCLE_CLEAR')) modifiers.completionStaminaDiscount += 1;
  if (hasTitle('SYS_TITLE_RECOVERY_SIGNAL')) modifiers.hpDamageReduction += 1;
  if (hasTitle('SYS_TITLE_PLANNING_PATH')) modifiers.mpCostDiscount += 1;
  if (hasTitle('SYS_TITLE_EXECUTION_PATH')) modifiers.xpMultiplier += 0.03;
  if (hasTitle('SYS_TITLE_MOMENTUM_PATH')) modifiers.cooldownReductionHours += 1;
  if (hasTitle('SYS_TITLE_RESILIENCE_PATH')) modifiers.statLossReduction += 1;
  if (hasTitle('SYS_TITLE_PROOF_PATH')) modifiers.strongProofXpMultiplier += 0.03;
  if (hasTitle('SYS_TITLE_PRESENCE_PATH')) modifiers.dailyClearRestore += 2;

  if (classKey === 'SYS_CLASS_EXECUTOR') {
    modifiers.xpMultiplier += 0.04;
    modifiers.completionStaminaDiscount += 1;
  }
  if (classKey === 'SYS_CLASS_STRATEGIST') {
    modifiers.mpCostDiscount += 2;
  }
  if (classKey === 'SYS_CLASS_VANGUARD') {
    modifiers.hpDamageReduction += 1;
    modifiers.shieldBonusCharges += 1;
  }
  if (classKey === 'SYS_CLASS_SCHOLAR') {
    modifiers.strongProofXpMultiplier += 0.05;
  }
  if (classKey === 'SYS_CLASS_SHADOW') {
    modifiers.cooldownReductionHours += 1;
    modifiers.completionStaminaDiscount += 1;
  }

  if (hasSkill('SYS_SKILL_PROOF_SENSE')) modifiers.strongProofXpMultiplier += 0.03;
  if (hasSkill('SYS_SKILL_STAT_ECHO')) modifiers.staminaRecoveryBonusPerHour += 1;
  if (hasSkill('SYS_SKILL_TACTICAL_MIND')) modifiers.mpCostDiscount += 2;
  if (hasSkill('SYS_SKILL_POWER_FINISH')) modifiers.xpMultiplier += 0.04;
  if (hasSkill('SYS_SKILL_MOMENTUM_STEP')) modifiers.cooldownReductionHours += 1;
  if (hasSkill('SYS_SKILL_ANCHOR_FIELD')) {
    modifiers.hpDamageReduction += 1;
    modifiers.staminaRecoveryBonusPerHour += 2;
  }
  if (hasSkill('SYS_SKILL_PROOF_FOCUS')) modifiers.strongProofXpMultiplier += 0.04;
  if (hasSkill('SYS_SKILL_PRESENCE_MARK')) modifiers.dailyClearRestore += 2;

  return {
    ...modifiers,
    xpMultiplier: clampMultiplier(modifiers.xpMultiplier, 1, 1.25),
    strongProofXpMultiplier: clampMultiplier(modifiers.strongProofXpMultiplier, 1, 1.2),
    completionStaminaDiscount: clampInt(modifiers.completionStaminaDiscount, 0, 4),
    mpCostDiscount: clampInt(modifiers.mpCostDiscount, 0, 6),
    cooldownReductionHours: clampInt(modifiers.cooldownReductionHours, 0, 4),
    hpDamageReduction: clampInt(modifiers.hpDamageReduction, 0, 4),
    penaltyXpMultiplier: clampMultiplier(modifiers.penaltyXpMultiplier, 0.75, 1),
    statLossReduction: clampInt(modifiers.statLossReduction, 0, 2),
    staminaRecoveryBonusPerHour: clampInt(modifiers.staminaRecoveryBonusPerHour, 0, 4),
    dailyClearRestore: clampInt(modifiers.dailyClearRestore, 0, 6),
    shieldBonusCharges: clampInt(modifiers.shieldBonusCharges, 0, 1),
  };
}

export function getCompletionStaminaCost(state: GameState, baseCost: number, quest?: Quest) {
  return Math.max(1, baseCost - getMechanicModifiers(state).completionStaminaDiscount - getStatStaminaDiscount(state, quest));
}

export function getQuestXpMultiplier(state: GameState, quest: Quest, proof?: QuestCompletionProof) {
  const modifiers = getMechanicModifiers(state);
  const strongProof = isStrongProof(proof?.quality);
  const hardWork = quest.difficulty === 'hard' || quest.difficulty === 'boss' || quest.statKey === getStrongestStatKey(state);
  const hardWorkMultiplier = hardWork && hasMechanicalPath(state, 'SYS_SKILL_POWER_FINISH', 'SYS_CLASS_EXECUTOR') ? 1.03 : 1;
  const statMultiplier = getStatXpMultiplier(state, quest, proof);

  return clampMultiplier(
    modifiers.xpMultiplier * (strongProof ? modifiers.strongProofXpMultiplier : 1) * hardWorkMultiplier * statMultiplier,
    1,
    1.4,
  );
}

export function getSkillMpCost(state: GameState, skill: Skill, statDiscount: number) {
  return Math.max(1, skill.mpCost - statDiscount - getMechanicModifiers(state).mpCostDiscount);
}

export function getSkillCooldownHours(state: GameState, skill: Skill, statReduction: number) {
  return Math.max(1, skill.cooldownHours - statReduction - getMechanicModifiers(state).cooldownReductionHours);
}

export function getHpDamageReduction(state: GameState) {
  return getMechanicModifiers(state).hpDamageReduction;
}

export function getPenaltyXpMultiplier(state: GameState) {
  return getMechanicModifiers(state).penaltyXpMultiplier;
}

export function getStatLossReduction(state: GameState) {
  return getMechanicModifiers(state).statLossReduction;
}

export function getStaminaRecoveryBonusPerHour(state: GameState) {
  const vitalityRecovery = Math.min(2, Math.floor(getStatValue(state, 'VIT') / 25));
  return getMechanicModifiers(state).staminaRecoveryBonusPerHour + vitalityRecovery;
}

export function getDailyClearRestore(state: GameState) {
  return getMechanicModifiers(state).dailyClearRestore;
}

export function getQuestCompletionRestore(state: GameState, quest: Quest) {
  const charismaRestore = quest.statKey === 'CHA' ? Math.min(3, Math.floor(getStatValue(state, 'CHA') / 15)) : 0;
  return Math.max(0, charismaRestore);
}

export function getShieldBonusCharges(state: GameState) {
  return getMechanicModifiers(state).shieldBonusCharges;
}

export function getProofStyleBonus(state: GameState): ProofType | null {
  if (hasMechanicalPath(state, 'SYS_SKILL_PROOF_FOCUS', 'SYS_TITLE_PROOF_PATH', 'SYS_CLASS_SCHOLAR')) {
    return state.aiMemory.preferredProofTypes[0] ?? 'note';
  }

  return null;
}

function hasMechanicalPath(state: GameState, ...keys: string[]) {
  return keys.some((key) =>
    state.titles.some((title) => title.key === key && title.unlocked)
      || state.skills.some((skill) => skill.key === key && skill.unlocked),
  );
}

function isStrongProof(quality?: StoredProofQuality) {
  return quality === 'accepted_strong';
}

function getStrongestStatKey(state: GameState): StatKey {
  return state.stats.slice().sort((left, right) => right.value - left.value)[0]?.key ?? 'STR';
}

function getStatStaminaDiscount(state: GameState, quest?: Quest) {
  if (!quest) return 0;

  const strengthDiscount = (quest.statKey === 'STR' || quest.difficulty === 'hard' || quest.difficulty === 'boss')
    ? Math.min(2, Math.floor(getStatValue(state, 'STR') / 20))
    : 0;
  const agilityDiscount = (quest.difficulty === 'easy' || quest.difficulty === 'normal')
    ? Math.min(2, Math.floor(getStatValue(state, 'AGI') / 20))
    : 0;
  const breakdownDiscount = quest.breakdown?.length ? 1 : 0;

  return Math.min(3, strengthDiscount + agilityDiscount + breakdownDiscount);
}

function getStatXpMultiplier(state: GameState, quest: Quest, proof?: QuestCompletionProof) {
  const strengthBonus = (quest.statKey === 'STR' || quest.difficulty === 'hard' || quest.difficulty === 'boss')
    ? Math.min(0.04, Math.floor(getStatValue(state, 'STR') / 20) * 0.01)
    : 0;
  const senseBonus = isStrongProof(proof?.quality)
    ? Math.min(0.04, Math.floor(getStatValue(state, 'SNS') / 20) * 0.01)
    : 0;

  return 1 + strengthBonus + senseBonus;
}

function getStatValue(state: GameState, key: StatKey) {
  return state.stats.find((stat) => stat.key === key)?.value ?? 0;
}

function clampMultiplier(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));
}

function clampInt(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, Math.trunc(Number.isFinite(value) ? value : min)));
}
