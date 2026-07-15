export const goalSources = ['active_path', 'focus', 'explicit_goal', 'fallback'] as const;

export type GoalSource = typeof goalSources[number];

export type QuestMix = {
  focus: string;
  explicitGoals: string[];
  slots: ['main_gate'];
  priority: ['unfinished_or_recent_path', 'primary_focus', 'explicit_goal', 'recent_patterns', 'fallback'];
  rule: string;
};

export const questMixSlots = {
  mainGate: ['main_gate'] as const,
};

export const questMixRules = {
  mainGate: 'Generate exactly one ordinary Main Gate. Prefer unfinished or recent work, then the primary focus, then one relevant explicit goal. Use memory only to resize or clarify the action.',
};

export const questMixPriority = ['unfinished_or_recent_path', 'primary_focus', 'explicit_goal', 'recent_patterns', 'fallback'] as const;

export function buildQuestMix(focusInput: unknown, goalsInput: unknown, fallbackFocus = 'main focus'): QuestMix {
  const focus = normalizeQuestMixText(focusInput, fallbackFocus);
  const explicitGoals = normalizeGoalsForFocus(goalsInput, focus);

  return {
    focus,
    explicitGoals,
    slots: [...questMixSlots.mainGate],
    priority: [...questMixPriority],
    rule: questMixRules.mainGate,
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

function normalizeQuestMixText(input: unknown, fallback: string) {
  const text = typeof input === 'string' ? input.replace(/\s+/g, ' ').trim() : '';
  return (text || fallback).slice(0, 90);
}

function goalKey(value: string) {
  return value
    .toLowerCase()
    .replace(/[\s.,!?'"`~:;()[\]{}_-]+/g, ' ')
    .trim();
}
