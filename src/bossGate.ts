import { buildCompactAiPayload } from './systemDirector';
import type { BossGateFlavorCandidate, GameState } from './system';

export function buildBossGatePayload(projectedState: GameState, request: BossGateFlavorCandidate) {
  return buildCompactAiPayload(projectedState, 'director_update', {
    type: 'boss_gate_opened',
    summary: `Boss gate ${request.fallback.title} opened. The System may rename and brief the gate only.`,
  });
}
