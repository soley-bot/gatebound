export const goalSources = ['focus', 'side_goal', 'body_or_weak_stat', 'focus_support'] as const;

export type GoalSource = typeof goalSources[number];

export type QuestMix = {
  focus: string;
  sideGoals: string[];
  slots: GoalSource[];
  rule: string;
};

const questMixSlots = {
  withSideGoals: ['focus', 'focus', 'side_goal', 'body_or_weak_stat'] as const,
  focusOnly: ['focus', 'focus', 'focus_support', 'body_or_weak_stat'] as const,
};

const questMixRules = {
  withSideGoals: 'Generate 2 focus quests, 1 side-goal quest, and 1 body or weak-stat quest. Optional hard quest may use focus or rotate through side goals.',
  focusOnly: 'Generate 3 focus-path quests and 1 body or weak-stat quest because no distinct side goals exist.',
};

export function buildQuestMix(focusInput: unknown, goalsInput: unknown, fallbackFocus = 'build discipline'): QuestMix {
  const focus = normalizeQuestMixText(focusInput, fallbackFocus);
  const sideGoals = normalizeGoalsForFocus(goalsInput, focus);
  const hasSideGoals = sideGoals.length > 0;

  return {
    focus,
    sideGoals,
    slots: [...(hasSideGoals ? questMixSlots.withSideGoals : questMixSlots.focusOnly)],
    rule: hasSideGoals ? questMixRules.withSideGoals : questMixRules.focusOnly,
  };
}

export function normalizeQuestMix(input: unknown, profile: { focus: string; goals: string[] }): QuestMix {
  const raw = input && typeof input === 'object' && !Array.isArray(input)
    ? input as Record<string, unknown>
    : {};
  const focus = normalizeQuestMixText(raw.focus ?? profile.focus, profile.focus);
  const sideGoals = normalizeGoalsForFocus(raw.sideGoals ?? profile.goals, focus);
  const hasSideGoals = sideGoals.length > 0;

  return {
    focus,
    sideGoals,
    slots: normalizeGoalSourceList(raw.slots, hasSideGoals ? questMixSlots.withSideGoals : questMixSlots.focusOnly),
    rule: normalizeQuestMixText(raw.rule, hasSideGoals ? questMixRules.withSideGoals : questMixRules.focusOnly, 190),
  };
}

export function normalizeGoalsForFocus(goals: unknown, focus: string) {
  if (!Array.isArray(goals)) return [];

  const seen = new Set<string>();
  const focusKey = goalKey(focus);
  const normalized: string[] = [];

  for (const goal of goals) {
    const cleaned = normalizeQuestMixText(goal, '');
    const key = goalKey(cleaned);
    if (!cleaned || !key || key === focusKey || seen.has(key)) continue;

    seen.add(key);
    normalized.push(cleaned);
    if (normalized.length >= 3) break;
  }

  return normalized;
}

export function isGoalSource(input: unknown): input is GoalSource {
  return typeof input === 'string' && (goalSources as readonly string[]).includes(input);
}

function normalizeGoalSourceList(input: unknown, fallback: readonly GoalSource[]) {
  if (!Array.isArray(input)) return [...fallback];
  const slots = input.filter(isGoalSource).slice(0, 5);
  return slots.length > 0 ? slots : [...fallback];
}

function normalizeQuestMixText(input: unknown, fallback: string, maxLength = 90) {
  const text = typeof input === 'string' ? input.replace(/\s+/g, ' ').trim() : '';
  return (text || fallback).slice(0, maxLength);
}

function goalKey(value: string) {
  return value
    .toLowerCase()
    .replace(/[\s.,!?'"`~:;()[\]{}_-]+/g, ' ')
    .trim();
}
