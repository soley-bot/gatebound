import { buildCompactAiPayload } from './systemDirector';
import type { GameState, SystemEvolutionCandidate, SystemEvolutionFlavor } from './system';

export function buildSystemEvolutionPayload(projectedState: GameState, request: SystemEvolutionCandidate) {
  return buildCompactAiPayload(projectedState, 'director_update', {
    type: 'evolution_signal',
    summary: `${request.kind} evolution ${request.fallback.name} became eligible after ${request.trigger}. The System may name and flavor only.`,
  });
}

export function isSystemEvolutionFlavor(value: SystemEvolutionFlavor | null): value is SystemEvolutionFlavor {
  return Boolean(value);
}
