export const goalSources = ['active_path', 'focus', 'explicit_goal', 'fallback'] as const;

export type GoalSource = typeof goalSources[number];

export type QuestMix = {
  focus: string;
  explicitGoals: string[];
  slots: ['main_gate'];
  priority: ['unfinished_or_recent_path', 'primary_focus', 'explicit_goal', 'recent_patterns', 'fallback'];
  rule: string;
};

const questMixSlots = {
  mainGate: ['main_gate'] as const,
};

const questMixRules = {
  mainGate: 'Generate exactly one ordinary Main Gate. Prefer unfinished or recent work, then the primary focus, then one relevant explicit goal. Use memory only to resize or clarify the action.',
};

const questMixPriority = ['unfinished_or_recent_path', 'primary_focus', 'explicit_goal', 'recent_patterns', 'fallback'] as const;

export function buildQuestMix(focusInput: unknown, goalsInput: unknown, fallbackFocus = 'build discipline'): QuestMix {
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

export function normalizeQuestMix(input: unknown, profile: { focus: string; goals: string[] }): QuestMix {
  const raw = input && typeof input === 'object' && !Array.isArray(input)
    ? input as Record<string, unknown>
    : {};
  const focus = normalizeQuestMixText(raw.focus ?? profile.focus, profile.focus);
  const explicitGoals = normalizeGoalsForFocus(raw.explicitGoals ?? raw.sideGoals ?? profile.goals, focus);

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

export function isGoalSource(input: unknown): input is GoalSource {
  return typeof input === 'string' && (goalSources as readonly string[]).includes(input);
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
