import type { GameState } from './system';
import { buildCompactAiPayload } from './systemDirector';

export function buildDailyQuestPlanningPayload(state: GameState) {
  const memory = state.aiMemory;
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

  return buildCompactAiPayload(state, 'generate_quests', {
    type: 'quest_cycle_requested',
    summary: [
      'Generate daily quests with a short why.',
      `Memory: ${bestTime}; strong ${preferredStats}; avoid ${avoidedStats}; ${proofPreference}; tone ${memory.motivatingTone}; ${failurePattern}.`,
      'Adjust difficulty and proof style; keep deterministic XP limits.',
    ].join(' '),
  });
}
