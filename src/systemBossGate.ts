import { LOG_CAP } from './systemCatalog';
import type { BossGateFlavor, BossGateFlavorCandidate, GameState, LogEntry } from './system';

export function getBossGateFlavorCandidates(previous: GameState, next: GameState): BossGateFlavorCandidate[] {
  const previousQuestIds = new Set(previous.quests.map((quest) => quest.id));
  return next.quests
    .filter((quest) => quest.difficulty === 'boss' && !previousQuestIds.has(quest.id))
    .map((quest) => ({
      key: quest.id,
      trigger: 'boss_gate_opened',
      fallback: {
        title: quest.title,
        description: quest.description,
        verify: quest.verify,
        reasoning: quest.reasoning,
      },
    }))
    .slice(0, 1);
}

export function applyBossGateFlavor(state: GameState, flavorInput: BossGateFlavor): GameState {
  const flavor = normalizeBossGateFlavor(flavorInput);
  if (!flavor) return state;

  const target = state.quests.find((quest) => quest.id === flavor.key);
  if (!target || target.difficulty !== 'boss') return state;

  return {
    ...state,
    quests: state.quests.map((quest) =>
      quest.id === flavor.key
        ? {
            ...quest,
            title: flavor.title ?? quest.title,
            description: flavor.description ?? quest.description,
            verify: flavor.verify ?? quest.verify,
            reasoning: flavor.reasoning ?? quest.reasoning,
          }
        : quest,
    ),
    logs: [createBossGateLog(`BOSS GATE FORMED: ${flavor.title ?? target.title}.`), ...state.logs].slice(0, LOG_CAP),
  };
}

function normalizeBossGateFlavor(input: BossGateFlavor): BossGateFlavor | null {
  if (!input) return null;
  const key = clampText(input.key, '', 80);
  if (!key) return null;

  return {
    key,
    title: input.title ? clampText(input.title, '', 48) : undefined,
    description: input.description ? clampText(input.description, '', 180) : undefined,
    verify: input.verify ? clampText(input.verify, '', 100) : undefined,
    reasoning: input.reasoning ? clampText(input.reasoning, '', 140) : undefined,
  };
}

function clampText(value: unknown, fallback: string, maxLength: number) {
  const text = typeof value === 'string' && value.trim().length > 0 ? value.trim() : fallback;
  return text.length <= maxLength ? text : `${text.slice(0, Math.max(0, maxLength - 3)).trim()}...`;
}

function createBossGateLog(text: string): LogEntry {
  const timestamp = Date.now();
  return {
    id: `${timestamp}-${Math.random().toString(36).slice(2, 8)}`,
    type: 'AI',
    text,
    timestamp,
  };
}
