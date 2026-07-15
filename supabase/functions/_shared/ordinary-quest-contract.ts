export const ordinaryGoalSources = ['active_path', 'focus', 'explicit_goal', 'fallback'] as const;
export const ordinaryProofModes = ['self_check', 'note', 'timer', 'photo', 'screenshot'] as const;

const statKeys = ['STR', 'AGI', 'VIT', 'INT', 'SNS', 'CHA'] as const;
const skillFocusKeys = ['REROLL', 'SHIELD', 'OVERDRIVE', 'TIME_EXTEND', 'BREAKDOWN'] as const;
const rewardStyles = ['balanced', 'power', 'guard', 'rush', 'focus', 'social'] as const;

export type OrdinaryGoalSource = typeof ordinaryGoalSources[number];
export type OrdinaryProofMode = typeof ordinaryProofModes[number];

export type OrdinaryProofPolicy = {
  mode: OrdinaryProofMode;
  noteRequired: boolean;
  attachmentRequired: boolean;
  timerRequired: boolean;
  reviewMode: 'auto_accept' | 'coach';
};

export type NormalizedOrdinaryQuest = Record<string, unknown> & {
  verification_requirements: string[];
  proof_policy: OrdinaryProofPolicy;
};

const rewardProfileSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['stat_allocation', 'skill_focus', 'title_signal', 'reward_style', 'reason'],
  properties: {
    stat_allocation: {
      type: 'object',
      additionalProperties: false,
      required: statKeys,
      properties: Object.fromEntries(statKeys.map((key) => [key, {
        type: 'integer',
        minimum: 0,
        maximum: 2,
      }])),
    },
    skill_focus: { type: 'string', enum: skillFocusKeys },
    title_signal: { type: 'string' },
    reward_style: { type: 'string', enum: rewardStyles },
    reason: { type: 'string' },
  },
} as const;

const proofPolicySchema = {
  type: 'object',
  additionalProperties: false,
  required: ['mode', 'noteRequired', 'attachmentRequired', 'timerRequired', 'reviewMode'],
  properties: {
    mode: { type: 'string', enum: ordinaryProofModes },
    noteRequired: { type: 'boolean' },
    attachmentRequired: { type: 'boolean' },
    timerRequired: { type: 'boolean' },
    reviewMode: { type: 'string', enum: ['auto_accept', 'coach'] },
  },
} as const;

export const ordinaryQuestResponseSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['quests', 'system_log'],
  properties: {
    system_log: { type: 'string' },
    quests: {
      type: 'array',
      minItems: 1,
      maxItems: 1,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['title', 'description', 'stat_key', 'difficulty', 'xp_reward', 'stake', 'verification_requirements', 'proof_policy', 'ai_reasoning', 'reward_profile', 'goal_source'],
        properties: {
          title: { type: 'string' },
          description: { type: 'string' },
          goal_source: { type: 'string', enum: ordinaryGoalSources },
          stat_key: { type: 'string', enum: statKeys },
          difficulty: { type: 'string', enum: ['easy', 'normal', 'hard'] },
          xp_reward: { type: 'integer' },
          stake: { type: 'integer' },
          verification_requirements: {
            type: 'array',
            minItems: 1,
            maxItems: 1,
            items: { type: 'string' },
          },
          proof_policy: proofPolicySchema,
          ai_reasoning: { type: 'string' },
          reward_profile: rewardProfileSchema,
        },
      },
    },
  },
} as const;

const noteFallback: OrdinaryProofPolicy = {
  mode: 'note',
  noteRequired: true,
  attachmentRequired: false,
  timerRequired: false,
  reviewMode: 'coach',
};

export function normalizeGeneratedOrdinaryQuests(input: unknown): NormalizedOrdinaryQuest[] {
  const generated = asRecord(input);
  return asArray(generated.quests)
    .slice(0, 1)
    .map((quest) => normalizeOrdinaryQuest(asRecord(quest)));
}

export function sortQuestRecordsByRecency(input: unknown[]): Record<string, unknown>[] {
  return input
    .map((item, index) => ({ quest: asRecord(item), index }))
    .sort((left, right) => {
      const timestampDelta = getRecordRecencyTimestamp(right.quest) - getRecordRecencyTimestamp(left.quest);
      return timestampDelta || right.index - left.index;
    })
    .map(({ quest }) => quest);
}

export function normalizeOrdinaryQuest(quest: Record<string, unknown>): NormalizedOrdinaryQuest {
  const rawRequirements = normalizeRequirementList(quest.verification_requirements);
  const proofPolicy = normalizeOrdinaryProofPolicy(quest.proof_policy, rawRequirements);
  const completionCriterion = normalizeCompletionCriterion(rawRequirements, quest);

  return {
    ...quest,
    verification_requirements: [completionCriterion],
    proof_policy: proofPolicy,
  };
}

export function normalizeOrdinaryProofPolicy(input: unknown, requirements: string[] = []): OrdinaryProofPolicy {
  const raw = asRecord(input);
  const mode = ordinaryProofModes.includes(raw.mode as OrdinaryProofMode)
    ? raw.mode as OrdinaryProofMode
    : null;
  const expected = mode ? policyForMode(mode) : null;
  const rawReviewMode = raw.reviewMode ?? raw.review_mode;
  const noteRequired = raw.noteRequired === true || raw.note_required === true;
  const attachmentRequired = raw.attachmentRequired === true || raw.attachment_required === true;
  const timerRequired = raw.timerRequired === true || raw.timer_required === true;
  const requiredCount = [noteRequired, attachmentRequired, timerRequired].filter(Boolean).length;
  const referencedSignals = getRequiredProofSignals(requirements.join(' '));
  const expectedSignal = mode === 'note'
    ? 'note'
    : mode === 'timer'
    ? 'timer'
    : mode === 'photo' || mode === 'screenshot'
    ? 'attachment'
    : null;
  const contradictoryRequirement = referencedSignals.some((signal) => signal !== expectedSignal);

  if (
    !mode ||
    !expected ||
    rawReviewMode === 'strict' ||
    rawReviewMode !== expected.reviewMode ||
    noteRequired !== expected.noteRequired ||
    attachmentRequired !== expected.attachmentRequired ||
    timerRequired !== expected.timerRequired ||
    requiredCount !== (mode === 'self_check' ? 0 : 1) ||
    contradictoryRequirement
  ) {
    return { ...noteFallback };
  }

  return expected;
}

function policyForMode(mode: OrdinaryProofMode): OrdinaryProofPolicy {
  if (mode === 'self_check') {
    return {
      mode,
      noteRequired: false,
      attachmentRequired: false,
      timerRequired: false,
      reviewMode: 'auto_accept',
    };
  }

  return {
    mode,
    noteRequired: mode === 'note',
    attachmentRequired: mode === 'photo' || mode === 'screenshot',
    timerRequired: mode === 'timer',
    reviewMode: 'coach',
  };
}

function normalizeCompletionCriterion(requirements: string[], quest: Record<string, unknown>) {
  const candidate = requirements
    .flatMap((item) => item.split(/\n|;|\u2022/))
    .map(cleanText)
    .find((item) => item.length > 0 && getRequiredProofSignals(item).length === 0);

  if (candidate) {
    return clampCriterion(/^done when\b/i.test(candidate) ? candidate : `Done when ${lowercaseFirst(candidate)}`);
  }

  const description = cleanText(quest.description);
  if (description && getRequiredProofSignals(description).length === 0) {
    return clampCriterion(`Done when ${lowercaseFirst(description)}`);
  }

  const rawTitle = cleanText(quest.title);
  const title = rawTitle && getRequiredProofSignals(rawTitle).length === 0
    ? rawTitle
    : 'the Main Gate';
  return clampCriterion(`Done when ${lowercaseFirst(title)} is complete.`);
}

function getRequiredProofSignals(source: string): Array<'note' | 'timer' | 'attachment'> {
  const text = source.toLowerCase();
  const directive = '(?:submit|upload|attach|add|provide|include|required|requires|must|run|start|use)';
  const signals: Array<'note' | 'timer' | 'attachment'> = [];

  if (new RegExp(`${directive}.{0,36}\\b(?:note|written text|description)\\b|\\bnote\\b.{0,20}\\brequired\\b`).test(text)) {
    signals.push('note');
  }
  if (new RegExp(`${directive}.{0,36}\\b(?:timer|time record|duration)\\b|\\btimer\\b.{0,20}\\brequired\\b`).test(text)) {
    signals.push('timer');
  }
  if (new RegExp(`${directive}.{0,36}\\b(?:photo|screenshot|image|attachment)\\b|\\b(?:photo|screenshot|attachment)\\b.{0,20}\\brequired\\b`).test(text)) {
    signals.push('attachment');
  }

  return [...new Set(signals)];
}

function normalizeRequirementList(input: unknown): string[] {
  return asArray(input)
    .filter((item): item is string => typeof item === 'string')
    .map(cleanText)
    .filter(Boolean);
}

function clampCriterion(input: string) {
  const criterion = cleanText(input).slice(0, 180).trim();
  return /[.!?]$/.test(criterion) ? criterion : `${criterion}.`;
}

function lowercaseFirst(input: string) {
  const text = input.trim();
  return text ? `${text.charAt(0).toLowerCase()}${text.slice(1)}` : text;
}

function cleanText(input: unknown) {
  return typeof input === 'string' ? input.replace(/\s+/g, ' ').trim() : '';
}

function asRecord(input: unknown): Record<string, unknown> {
  return input && typeof input === 'object' && !Array.isArray(input)
    ? input as Record<string, unknown>
    : {};
}

function asArray(input: unknown): unknown[] {
  return Array.isArray(input) ? input : [];
}

function getRecordRecencyTimestamp(quest: Record<string, unknown>): number {
  const candidates = [
    quest.proofReviewedAt,
    quest.proof_reviewed_at,
    quest.completedAt,
    quest.completed_at,
    quest.failedAt,
    quest.failed_at,
    quest.updatedAt,
    quest.updated_at,
    quest.dueAt,
    quest.due_at,
    quest.createdAt,
    quest.created_at,
  ];

  for (const candidate of candidates) {
    if (typeof candidate === 'number' && Number.isFinite(candidate)) {
      return candidate;
    }
    if (typeof candidate === 'string' && candidate.trim()) {
      const parsed = Date.parse(candidate);
      if (Number.isFinite(parsed)) return parsed;
    }
  }

  return 0;
}
