import type { Quest } from './systemTypes';

export function sortQuestsByRecency(quests: readonly Quest[]): Quest[] {
  return quests
    .map((quest, index) => ({ quest, index }))
    .sort((left, right) => {
      const timestampDelta = getQuestRecencyTimestamp(right.quest) - getQuestRecencyTimestamp(left.quest);
      return timestampDelta || right.index - left.index;
    })
    .map(({ quest }) => quest);
}

export function selectContinuityQuest(quests: readonly Quest[]): Quest | undefined {
  const pending = sortQuestsByRecency(quests.filter((quest) => quest.status === 'pending'));
  if (pending.length > 0) {
    return pending[0];
  }

  return sortQuestsByRecency(quests.filter((quest) => quest.status !== 'pending'))[0];
}

function getQuestRecencyTimestamp(quest: Quest): number {
  if (Number.isFinite(quest.proofReviewedAt)) {
    return Number(quest.proofReviewedAt);
  }

  return Number.isFinite(quest.dueAt) ? Number(quest.dueAt) : 0;
}
