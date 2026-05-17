import { buildCompactAiPayload } from './systemDirector';
import type { GameState, SystemRewardFlavor } from './system';

export type RewardFlavorRequest = {
  kind: 'title' | 'skill';
  key: string;
  trigger: string;
  fallback: {
    name: string;
    icon?: string;
    desc: string;
    effect?: string;
  };
};

export function getNewSystemRewardFlavorRequests(previous: GameState, next: GameState): RewardFlavorRequest[] {
  const previousTitleKeys = new Set(previous.titles.map((title) => title.key));
  const previousSkillKeys = new Set(previous.skills.map((skill) => skill.key));
  const titleRequests: RewardFlavorRequest[] = next.titles
    .filter((title) => title.origin === 'system' && !previousTitleKeys.has(title.key) && !title.key.startsWith('SYS_CLASS_'))
    .map((title) => ({
      kind: 'title',
      key: title.key,
      trigger: 'quest_completed',
      fallback: {
        name: title.name,
        icon: title.icon,
        desc: title.desc,
        effect: title.effect,
      },
    }));
  const skillRequests: RewardFlavorRequest[] = next.skills
    .filter((skill) => skill.origin === 'system' && !previousSkillKeys.has(skill.key))
    .map((skill) => ({
      kind: 'skill',
      key: skill.key,
      trigger: 'quest_completed',
      fallback: {
        name: skill.name,
        icon: skill.icon,
        desc: skill.desc,
      },
    }));

  return [...titleRequests, ...skillRequests].slice(0, 2);
}

export function buildRewardFlavorPayload(projectedState: GameState, request: RewardFlavorRequest) {
  return buildCompactAiPayload(projectedState, 'director_update', {
    type: 'reward_drop',
    summary: `${request.kind} reward ${request.fallback.name} appeared after ${request.trigger}. The System may rename flavor only.`,
  });
}

export function isRewardFlavor(value: SystemRewardFlavor | null): value is SystemRewardFlavor {
  return Boolean(value);
}
