import { getClassPathSignal } from './classPath';
import type { GameState } from './systemTypes';

export function getTitleMechanicLine(state: GameState, titleKey: string) {
  const classSignal = getClassPathSignal(state);
  const lines: Record<string, string> = {
    THE_PERSISTENT: '+5% quest XP while owned.',
    IRON_WILL: 'Equipped: -1 HP damage. Owned: -10% XP penalties.',
    NIGHT_HUNTER: '-1 Stamina completion cost.',
    PROOF_BEARER: 'Strong accepted proof earns +4% extra XP.',
    SYS_TITLE_FIRST_PROOF: 'Strong accepted proof earns +2% extra XP.',
    SYS_TITLE_CYCLE_CLEAR: '-1 Stamina completion cost.',
    SYS_TITLE_RECOVERY_SIGNAL: '-1 HP damage.',
    SYS_TITLE_PLANNING_PATH: '-1 MP cost on active skills.',
    SYS_TITLE_EXECUTION_PATH: '+3% quest XP.',
    SYS_TITLE_MOMENTUM_PATH: '-1 active skill cooldown hour.',
    SYS_TITLE_RESILIENCE_PATH: '-1 stat loss from unshielded failures.',
    SYS_TITLE_PROOF_PATH: 'Strong accepted proof earns +3% extra XP.',
    SYS_TITLE_PRESENCE_PATH: 'Daily clear restores +2 HP/MP/Stamina.',
    [classSignal.titleKey]: classSignal.effect,
  };

  return lines[titleKey] ?? 'Identity signal. No direct mechanic yet.';
}

export function getSkillMechanicLine(skillKey: string) {
  const lines: Record<string, string> = {
    SYS_SKILL_PROOF_SENSE: 'Passive: strong proof earns +3% extra XP.',
    SYS_SKILL_STAT_ECHO: 'Passive: +1 Stamina recovery per hour.',
    SYS_SKILL_TACTICAL_MIND: 'Passive: -2 MP cost on active skills.',
    SYS_SKILL_POWER_FINISH: 'Passive: +4% quest XP.',
    SYS_SKILL_MOMENTUM_STEP: 'Passive: -1 active skill cooldown hour.',
    SYS_SKILL_ANCHOR_FIELD: 'Passive: -1 HP damage and +2 Stamina recovery per hour.',
    SYS_SKILL_PROOF_FOCUS: 'Passive: strong proof earns +4% extra XP.',
    SYS_SKILL_PRESENCE_MARK: 'Passive: daily clear restores +2 HP/MP/Stamina.',
  };

  return lines[skillKey] ?? null;
}
