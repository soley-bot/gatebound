import type { GameState, Quest, StatKey } from './system';

export type ChatActionType = 'open_quest' | 'draft_proof' | 'split_quest' | 'explain_stat' | 'tomorrow_focus';

export type ChatAction = {
  type: ChatActionType;
  label: string;
  questId?: string;
  statKey?: StatKey;
  content?: string;
};

export type ChatResponse = {
  message: string;
  next_action?: string;
  action?: ChatAction;
};

const ACTION_TYPES: ChatActionType[] = ['open_quest', 'draft_proof', 'split_quest', 'explain_stat', 'tomorrow_focus'];
const STAT_KEYS: StatKey[] = ['STR', 'AGI', 'VIT', 'INT', 'SNS', 'CHA'];

export function normalizeChatResponse(input: unknown, state: GameState): ChatResponse {
  const raw = input && typeof input === 'object' && !Array.isArray(input)
    ? input as Record<string, unknown>
    : {};
  const message = clampText(raw.message, 'I can help you choose the next safe action.', 420);
  const nextAction = clampText(raw.next_action, 'Pick one quest and create proof.', 120);
  const action = normalizeChatAction(raw.action, state.quests.filter((quest) => quest.status === 'pending'));

  return {
    message,
    next_action: nextAction,
    ...(action ? { action } : {}),
  };
}

function normalizeChatAction(input: unknown, activeQuests: Quest[]): ChatAction | undefined {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return undefined;
  const raw = input as Record<string, unknown>;
  const type = ACTION_TYPES.includes(raw.type as ChatActionType) ? raw.type as ChatActionType : null;
  if (!type) return undefined;

  const questId = typeof raw.quest_id === 'string'
    ? raw.quest_id
    : typeof raw.questId === 'string'
    ? raw.questId
    : undefined;
  const statKey = STAT_KEYS.includes(raw.stat_key as StatKey)
    ? raw.stat_key as StatKey
    : STAT_KEYS.includes(raw.statKey as StatKey)
    ? raw.statKey as StatKey
    : undefined;
  const label = clampText(raw.label, getDefaultLabel(type), 32);
  const content = getActionContent(type, raw.content, activeQuests, questId, statKey);

  if ((type === 'open_quest' || type === 'draft_proof' || type === 'split_quest') && !activeQuests.some((quest) => quest.id === questId)) {
    return undefined;
  }

  if (type === 'explain_stat' && !statKey) {
    return undefined;
  }

  return {
    type,
    label,
    ...(questId ? { questId } : {}),
    ...(statKey ? { statKey } : {}),
    ...(content ? { content } : {}),
  };
}

function getActionContent(
  type: ChatActionType,
  rawContent: unknown,
  activeQuests: Quest[],
  questId?: string,
  statKey?: StatKey,
) {
  if (type !== 'draft_proof' && type !== 'explain_stat' && type !== 'tomorrow_focus') {
    return undefined;
  }

  const fallback = getDefaultActionContent(type, activeQuests, questId, statKey);
  return clampText(rawContent, fallback, 180);
}

function getDefaultActionContent(
  type: ChatActionType,
  activeQuests: Quest[],
  questId?: string,
  statKey?: StatKey,
) {
  const quest = questId ? activeQuests.find((item) => item.id === questId) : activeQuests[0];

  if (type === 'draft_proof') {
    return quest ? `I worked on ${quest.title} by completing: ` : 'I completed this by: ';
  }

  if (type === 'explain_stat') {
    return statKey ? `${statKey} is one of your growth stats. It affects how The System reads your quest pattern.` : 'Stats show what kind of growth the quest trained.';
  }

  if (quest) {
    return `Tomorrow focus: start with ${quest.title}, then submit clear proof.`;
  }

  return 'Tomorrow focus: clear one small quest early, then protect the proof streak.';
}

function getDefaultLabel(type: ChatActionType) {
  const labels: Record<ChatActionType, string> = {
    open_quest: 'Open quest',
    draft_proof: 'Draft proof',
    split_quest: 'Split quest',
    explain_stat: 'Explain stat',
    tomorrow_focus: 'Tomorrow focus',
  };

  return labels[type];
}

function clampText(value: unknown, fallback: string, maxLength: number) {
  const text = typeof value === 'string' && value.trim().length > 0 ? value.trim() : fallback;
  return text.length <= maxLength ? text : `${text.slice(0, Math.max(0, maxLength - 3)).trim()}...`;
}
