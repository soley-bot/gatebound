import type { GameState } from './system';
import { buildCompactAiPayload } from './systemDirector';
import { buildQuestMix } from './questMix';

export function takeGeneratedMainGate<T>(quests: readonly T[]): T[] {
  return quests.slice(0, 1);
}

export function buildDailyQuestPlanningPayload(state: GameState) {
  const memory = state.aiMemory;
  const questMix = buildQuestMix(state.profile?.focus, state.profile?.goals ?? []);
  const avoidedStats = memory.avoidedQuestStats.length > 0
    ? memory.avoidedQuestStats.join(', ')
    : memory.repeatedFailures.length > 0
    ? memory.repeatedFailures.join(', ')
    : memory.weakestStat;
  const preferredStats = memory.preferredQuestStats.length > 0
    ? memory.preferredQuestStats.join(', ')
    : memory.strongestStat;
  const bestTime = memory.bestCompletionHour === null
    ? 'time unknown'
    : `time ${memory.bestCompletionHour}`;
  const proofPreference = memory.preferredProofTypes.length > 0
    ? `proof ${memory.preferredProofTypes.join(', ')}`
    : memory.proofQualityTrend === 'unknown'
    ? `proof ${state.profile?.proofStyle ?? 'mixed'}`
    : `proof ${memory.proofQualityTrend}`;
  const failurePattern = memory.failureReasons.length > 0
    ? `fail ${memory.failureReasons.join(', ')}`
    : 'fail none';

  const payload = buildCompactAiPayload(state, 'generate_quests', {
    type: 'quest_cycle_requested',
    summary: [
      `Generate one Main Gate with why for ${questMix.focus}; goals ${questMix.explicitGoals.join(', ') || 'none'}; continuity first.`,
      `${bestTime}; prefer ${preferredStats}; resize ${avoidedStats}; ${proofPreference}; ${failurePattern}.`,
    ].join(' '),
  });

  return {
    ...payload,
    system_protocol: {
      ...payload.system_protocol,
      questDoctrine: [questMix.rule],
    },
    snapshot: {
      ...payload.snapshot,
      profile: {
        ...payload.snapshot.profile,
        goals: questMix.explicitGoals,
        dailyMinutes: state.profile?.dailyMinutes ?? 45,
      },
      quest_mix: questMix,
    },
  };
}
