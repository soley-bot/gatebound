import type { GameState } from './system';
import { buildCompactAiPayload } from './systemDirector';
import { buildQuestMix } from './questMix';

export function buildDailyQuestPlanningPayload(state: GameState) {
  const memory = state.aiMemory;
  const questMix = buildQuestMix(state.profile?.focus, state.profile?.goals ?? []);
  const planningState = state.profile
    ? {
      ...state,
      profile: {
        ...state.profile,
        goals: questMix.sideGoals,
      },
    }
    : state;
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

  const payload = buildCompactAiPayload(planningState, 'generate_quests', {
    type: 'quest_cycle_requested',
    summary: [
      `Generate quests with why for ${questMix.focus}; goals ${questMix.sideGoals.join(', ') || 'none'}; quest mix 2 focus, 1 side-goal, 1 body/weak.`,
      `${bestTime}; strong ${preferredStats}; avoid ${avoidedStats}; ${proofPreference}; ${failurePattern}.`,
    ].join(' '),
  });

  return {
    ...payload,
    snapshot: {
      ...payload.snapshot,
      profile: {
        ...payload.snapshot.profile,
        goals: questMix.sideGoals,
      },
      quest_mix: questMix,
    },
  };
}
