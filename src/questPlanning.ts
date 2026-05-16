import type { GameState } from './system';
import { buildCompactAiPayload } from './systemDirector';

export function buildDailyQuestPlanningPayload(state: GameState) {
  const memory = state.aiMemory;
  const avoidedStats = memory.repeatedFailures.length > 0
    ? memory.repeatedFailures.join(', ')
    : memory.weakestStat;
  const preferredStats = memory.preferredQuestStats.length > 0
    ? memory.preferredQuestStats.join(', ')
    : memory.strongestStat;
  const bestTime = memory.bestCompletionHour === null
    ? 'unknown best time'
    : `best completion hour ${memory.bestCompletionHour}`;
  const proofTrend = memory.proofQualityTrend === 'unknown'
    ? `${state.profile?.proofStyle ?? 'mixed'} proof preferred from setup`
    : `${memory.proofQualityTrend} proof trend`;

  return buildCompactAiPayload(state, 'generate_quests', {
    type: 'quest_cycle_requested',
    summary: [
      'Generate daily quests with a short why this quest reason.',
      `Use local memory: ${bestTime}; stronger stats ${preferredStats}; avoided or blocked stats ${avoidedStats}; ${proofTrend}.`,
      'Adjust difficulty and proof style from recent behavior, but do not change deterministic XP limits.',
    ].join(' '),
  });
}
