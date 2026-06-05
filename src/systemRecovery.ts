import type {
  GameState,
  PenaltyDetails,
  Quest,
  RecoveryPlan,
  SkillKey,
  StatKey,
} from './systemTypes';

type RecoveryState = Pick<GameState, 'hp' | 'maxHp' | 'stamina' | 'maxStamina' | 'skills' | 'quests'>;

type RecoveryContext = {
  reason: PenaltyDetails['reason'];
  failedQuests: Quest[];
  timestamp: number;
};

export function createRecoveryPlan(state: RecoveryState, context: RecoveryContext): RecoveryPlan | null {
  const failedQuests = context.failedQuests.filter((quest) => quest.status === 'pending' || quest.status === 'failed');

  if (failedQuests.length === 0) {
    return null;
  }

  const focusStats = getFocusStats(failedQuests);
  const severity = getRecoverySeverity(state, context.reason, failedQuests);
  const requiredCompletions = severity === 'critical' ? 2 : 1;

  return {
    id: `recovery-${context.reason}-${context.timestamp}`,
    reason: context.reason,
    createdAt: context.timestamp,
    failedQuestIds: failedQuests.map((quest) => quest.id),
    failedQuestTitles: failedQuests.map((quest) => quest.title).slice(0, 4),
    focusStats,
    severity,
    requiredCompletions,
    completedQuestIds: [],
    suggestedSkillKeys: getSuggestedSkillKeys(state, context.timestamp),
    nextAction: getNextAction(state, severity, context.reason),
    steps: buildRecoverySteps(focusStats, severity, requiredCompletions),
  };
}

export function advanceRecoveryPlan(plan: RecoveryPlan | null, completedQuestId: string) {
  if (!plan || plan.failedQuestIds.includes(completedQuestId)) {
    return { recoveryPlan: plan, cleared: false };
  }

  const completedQuestIds = Array.from(new Set([...plan.completedQuestIds, completedQuestId]));
  const cleared = completedQuestIds.length >= plan.requiredCompletions;

  return {
    recoveryPlan: cleared ? null : { ...plan, completedQuestIds },
    cleared,
  };
}

export function normalizeRecoveryPlan(raw: unknown): RecoveryPlan | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }

  const plan = raw as Partial<RecoveryPlan>;
  const reason = plan.reason === 'daily_reset' || plan.reason === 'quest_failed' ? plan.reason : null;
  const severity = plan.severity === 'minor' || plan.severity === 'standard' || plan.severity === 'critical'
    ? plan.severity
    : 'standard';

  if (!reason || !Number.isFinite(plan.createdAt)) {
    return null;
  }

  const requiredCompletions = Math.max(1, Math.min(3, Math.trunc(Number(plan.requiredCompletions ?? 1))));

  return {
    id: typeof plan.id === 'string' && plan.id.trim() ? plan.id : `recovery-${reason}-${Number(plan.createdAt)}`,
    reason,
    createdAt: Number(plan.createdAt),
    failedQuestIds: normalizeStringArray(plan.failedQuestIds, 8),
    failedQuestTitles: normalizeStringArray(plan.failedQuestTitles, 4),
    focusStats: normalizeStatKeys(plan.focusStats),
    severity,
    requiredCompletions,
    completedQuestIds: normalizeStringArray(plan.completedQuestIds, requiredCompletions),
    suggestedSkillKeys: normalizeStringArray(plan.suggestedSkillKeys, 4) as SkillKey[],
    nextAction: normalizeText(plan.nextAction, 'Complete one accepted-proof quest to clear recovery.'),
    steps: normalizeStringArray(plan.steps, 4),
  };
}

function getRecoverySeverity(state: RecoveryState, reason: PenaltyDetails['reason'], failedQuests: Quest[]) {
  const totalStake = failedQuests.reduce((sum, quest) => sum + quest.stake, 0);
  const hasBoss = failedQuests.some((quest) => quest.difficulty === 'boss');
  const lowHp = state.hp <= Math.ceil(state.maxHp * 0.35);
  const lowStamina = state.stamina <= Math.ceil(state.maxStamina * 0.25);

  if (hasBoss || totalStake >= 10 || lowHp) {
    return 'critical';
  }

  if (reason === 'daily_reset' || failedQuests.length > 1 || totalStake >= 4 || lowStamina) {
    return 'standard';
  }

  return 'minor';
}

function getFocusStats(failedQuests: Quest[]) {
  const counts = failedQuests.reduce<Partial<Record<StatKey, number>>>((acc, quest) => {
    acc[quest.statKey] = (acc[quest.statKey] ?? 0) + 1;
    return acc;
  }, {});

  return (Object.entries(counts) as Array<[StatKey, number]>)
    .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
    .map(([key]) => key)
    .slice(0, 2);
}

function getSuggestedSkillKeys(state: RecoveryState, timestamp: number) {
  const hasPendingQuest = state.quests.some((quest) => quest.status === 'pending' && quest.dueAt > timestamp);
  const hasDeadlineToExtend = state.quests.some((quest) => quest.status === 'pending' && quest.dueAt > timestamp + 30 * 60 * 1000);
  const preferredOrder: SkillKey[] = [
    ...(hasPendingQuest ? ['BREAKDOWN', 'REROLL'] : []),
    ...(hasDeadlineToExtend ? ['TIME_EXTEND'] : []),
    'SHIELD',
  ];

  return preferredOrder.filter((key) =>
    state.skills.some((skill) =>
      skill.key === key &&
      skill.unlocked &&
      skill.type === 'active' &&
      (!skill.cooldownUntil || skill.cooldownUntil <= timestamp),
    ),
  );
}

function getNextAction(state: RecoveryState, severity: RecoveryPlan['severity'], reason: PenaltyDetails['reason']) {
  if (state.stamina <= Math.ceil(state.maxStamina * 0.25)) {
    return 'Recover Stamina before attempting another high-stake proof.';
  }

  if (severity === 'critical') {
    return 'Clear two accepted-proof quests before chasing another boss gate.';
  }

  if (reason === 'daily_reset') {
    return 'Start the next cycle with one small accepted-proof quest.';
  }

  return 'Complete one accepted-proof quest to clear recovery.';
}

function buildRecoverySteps(focusStats: StatKey[], severity: RecoveryPlan['severity'], requiredCompletions: number) {
  const statText = focusStats.length > 0 ? focusStats.join('/') : 'weakest stat';
  const steps = [
    `Pick a smaller ${statText} action that can be proven today.`,
    'Use BREAKDOWN or REROLL only if a pending quest can still change.',
    `Complete ${requiredCompletions} accepted-proof quest${requiredCompletions > 1 ? 's' : ''} to clear recovery.`,
  ];

  if (severity === 'critical') {
    steps.splice(1, 0, 'Avoid boss escalation until recovery clears.');
  }

  return steps;
}

function normalizeStringArray(value: unknown, limit: number) {
  return Array.isArray(value)
    ? value
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .map((item) => item.trim())
        .slice(0, limit)
    : [];
}

function normalizeStatKeys(value: unknown): StatKey[] {
  const validStatKeys: StatKey[] = ['STR', 'AGI', 'VIT', 'INT', 'SNS', 'CHA'];
  return normalizeStringArray(value, 2).filter((item): item is StatKey => validStatKeys.includes(item as StatKey));
}

function normalizeText(value: unknown, fallback: string) {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}
