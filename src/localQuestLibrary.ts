import {
  getLocalQuestArcPlan,
  getRepeatedFailureEvent,
} from './localQuestArcs';
import {
  ARC_NAMES,
  BOSS_BANK,
  INTRO_QUESTS,
  QUEST_BANK,
  STAT_KEYS,
} from './localQuestTemplates';
import type {
  BossTemplate,
  LocalGeneratedQuestInput,
  LocalProofStyle,
  LocalProofType,
  LocalQuestArcPlan,
  LocalQuestContext,
  LocalQuestDifficulty,
  LocalQuestDraft,
  LocalQuestFailureEvent,
  LocalQuestMemory,
  LocalQuestProfile,
  LocalQuestStat,
  LocalStatKey,
  QuestTemplate,
  SlotValues,
} from './localQuestTypes';
import { createQuestProofPolicy } from './proofPolicy';

export type {
  LocalGeneratedQuestInput,
  LocalProofStyle,
  LocalProofType,
  LocalQuestContext,
  LocalQuestDifficulty,
  LocalQuestDraft,
  LocalQuestMemory,
  LocalQuestProfile,
  LocalQuestStat,
  LocalStatKey,
} from './localQuestTypes';

export function buildLocalQuestDrafts(context: LocalQuestContext): LocalQuestDraft[] {
  const normalized = normalizeContext(context);
  const slots = buildSlotValues(normalized);

  if (normalized.introCycle) {
    return pickIntroDrafts(normalized, slots);
  }

  const bossInterval = clampInt(normalized.bossInterval ?? 7, 4, 14);
  const includeBoss = normalized.cycle > 1 && normalized.cycle % bossInterval === 0;
  const statPlan = buildStatPlan(normalized);
  const usedTemplateKeys = new Set<string>();
  const drafts = statPlan.map((statKey, index) =>
    buildDraftFromTemplate(
      pickTemplate(normalized, statKey, index, usedTemplateKeys),
      normalized,
      slots,
      index,
    ),
  );

  if (includeBoss) {
    drafts.push(buildDraftFromTemplate(pickBossTemplate(normalized), normalized, slots, drafts.length));
  }

  return drafts;
}

export function localQuestDraftToGeneratedInput(
  draft: LocalQuestDraft,
  id?: string,
): LocalGeneratedQuestInput {
  return {
    ...(id ? { id } : {}),
    title: draft.title,
    description: draft.description,
    stat_key: draft.statKey,
    difficulty: draft.difficulty,
    xp_reward: draft.xpReward,
    stake: draft.stake,
    verification_requirements: [draft.verify],
    proof_policy: createQuestProofPolicy(draft.proofTypes, draft.difficulty),
    ai_reasoning: draft.reasoning,
    ...(draft.rewardProfile
      ? {
          reward_profile: {
            stat_allocation: draft.rewardProfile.statAllocation,
            skill_focus: draft.rewardProfile.skillFocus,
            title_signal: draft.rewardProfile.titleSignal,
            reward_style: draft.rewardProfile.rewardStyle,
            reason: draft.rewardProfile.reason,
          },
        }
      : {}),
  };
}

export function buildLocalGeneratedQuestInputs(context: LocalQuestContext): LocalGeneratedQuestInput[] {
  return buildLocalQuestDrafts(context).map((draft, index) =>
    localQuestDraftToGeneratedInput(draft, `cycle-${Math.max(1, Math.trunc(context.cycle))}-quest-${index + 1}`),
  );
}

function normalizeContext(context: LocalQuestContext): Required<Pick<LocalQuestContext, 'profile' | 'cycle' | 'stats'>> &
  Omit<LocalQuestContext, 'profile' | 'cycle' | 'stats'> {
  return {
    ...context,
    cycle: Math.max(1, Math.trunc(context.cycle || 1)),
    profile: {
      focus: sanitizeText(context.profile.focus, 'main goal'),
      goals: context.profile.goals.map((goal) => sanitizeText(goal, '')).filter(Boolean).slice(0, 5),
      dailyMinutes: clampInt(context.profile.dailyMinutes ?? 45, 5, 240),
      proofStyle: normalizeProofStyle(context.profile.proofStyle),
    },
    stats: mergeStats(context.stats),
    recentPath: sanitizeText(context.recentPath ?? '', ''),
    recentPathDescription: sanitizeText(context.recentPathDescription ?? '', ''),
    memory: normalizeMemory(context.memory),
  };
}

function pickIntroDrafts(context: LocalQuestContext, slots: SlotValues): LocalQuestDraft[] {
  const seed = buildSeed(context);
  const start = positiveModulo(seed, INTRO_QUESTS.length);

  return Array.from({ length: 1 }, (_, index) => {
    const template = INTRO_QUESTS[(start + index) % INTRO_QUESTS.length];
    return buildDraftFromTemplate(template, context, slots, index);
  });
}

function buildStatPlan(context: LocalQuestContext): LocalStatKey[] {
  const continuityPath = context.recentPathDescription || context.recentPath || context.profile.focus;
  return [inferFocusStat(continuityPath, [])];
}

function pickTemplate(
  context: LocalQuestContext,
  statKey: LocalStatKey,
  index: number,
  usedTemplateKeys: Set<string>,
): QuestTemplate {
  const statTemplates = QUEST_BANK.filter((template) => template.statKey === statKey);
  const seed = buildSeed(context) + index * 17 + statKey.charCodeAt(0);
  const ordered = rotate(statTemplates, positiveModulo(seed + context.cycle, statTemplates.length));
  const arcPlan = getLocalQuestArcPlan(context.cycle);
  const failureEvent = getRepeatedFailureEvent(context.memory, context.cycle);
  const byArc = ordered.sort(
    (a, b) =>
      templateScore(context, a, index, arcPlan, failureEvent) -
      templateScore(context, b, index, arcPlan, failureEvent),
  );
  const selected = byArc.find((template) => !usedTemplateKeys.has(template.key)) ?? byArc[0];
  usedTemplateKeys.add(selected.key);
  return selected;
}

function pickBossTemplate(context: LocalQuestContext): BossTemplate {
  const strongest = context.memory?.strongestStat ?? getStrongestStat(context.stats);
  const focusStat = inferFocusStat(context.profile.focus, context.profile.goals);
  const desired = context.cycle % 14 === 0 ? strongest : focusStat;
  const candidates = BOSS_BANK.filter((template) => template.statKey === desired);
  const pool = candidates.length > 0 ? candidates : BOSS_BANK;
  return pool[positiveModulo(buildSeed(context) + context.cycle, pool.length)];
}

function buildDraftFromTemplate(
  template: QuestTemplate | BossTemplate,
  context: LocalQuestContext,
  slots: SlotValues,
  index: number,
): LocalQuestDraft {
  const difficulty = tuneDifficulty(template, context);
  const draftSlots = difficulty === 'boss' ? buildBossSlotValues(context) : slots;
  const proofTypes = tuneProofTypes(
    template.proofTypes,
    context.profile.proofStyle,
    context.memory?.preferredProofTypes,
    difficulty,
  );
  const statAllocation = buildStatAllocation(template.statKey, context.memory?.weakestStat);
  const arcPlan = getLocalQuestArcPlan(context.cycle);
  const failureEvent = getRepeatedFailureEvent(context.memory, context.cycle);
  const arc = arcPlan.isLongTail
    ? `${arcPlan.name} / ${ARC_NAMES[positiveModulo(context.cycle - 1, ARC_NAMES.length)]}`
    : ARC_NAMES[positiveModulo(context.cycle - 1, ARC_NAMES.length)];
  const description = renderTemplate(template.description, { ...draftSlots, minutes: String(scaleMinutes(template.minutes, context)) });
  const verify = difficulty === 'boss'
    ? buildVerifyText(
      proofTypesToVerify(proofTypes, renderTemplate(template.verify, draftSlots)),
      arcPlan,
      failureEvent,
      template.statKey,
    )
    : buildCompletionCriterion(description);

  return {
    title: template.title,
    description,
    statKey: template.statKey,
    xpReward: scaleXp(template.xpReward, difficulty, context),
    stake: tuneStake(template.stake, difficulty, context),
    verify,
    penalty: template.penalty,
    reasoning: difficulty === 'boss'
      ? buildReasoning(template, context, arc, arcPlan, failureEvent)
      : `Continuing ${buildContinuityLabel(context, draftSlots.focus)}. ${buildReasoning(template, context, arc, arcPlan, failureEvent)}`,
    difficulty,
    proofTypes,
    breakdown: template.breakdown.map((step) => renderTemplate(step, draftSlots)),
    rewardProfile: {
      statAllocation,
      titleSignal: `${template.statKey} ${arcPlan.isLongTail ? arcPlan.titleSignal : arc}`,
      rewardStyle: template.difficulty === 'boss' ? 'boss-clear' : template.tags[0],
      reason: `${template.statKey} quest selected by local deterministic library.`,
    },
    localLibraryId: `${template.key}:${context.cycle}:${index}`,
    arc,
  };
}

function buildReasoning(
  template: QuestTemplate | BossTemplate,
  context: LocalQuestContext,
  arc: string,
  arcPlan: LocalQuestArcPlan,
  failureEvent?: LocalQuestFailureEvent,
): string {
  const memory = context.memory;
  const memoryReason = memory?.proofQualityTrend === 'weak'
    ? ' Proof quality is weak, so verification is explicit.'
    : memory?.motivatingTone === 'recovery'
    ? ' Recovery tone active, so the action stays bounded.'
    : '';
  const arcReason = arcPlan.isLongTail
    ? ` ${arcPlan.reason} Week ${arcPlan.week}, day ${arcPlan.cycleInWeek}.`
    : '';
  const failureReason = failureEvent?.statKey === template.statKey
    ? ` ${failureEvent.reason}`
    : '';

  return `${template.reasoning} Arc ${arc}, cycle ${context.cycle}.${arcReason}${failureReason}${memoryReason}`;
}

function tuneDifficulty(
  template: QuestTemplate | BossTemplate,
  context: LocalQuestContext,
): LocalQuestDifficulty {
  if (template.difficulty === 'boss') {
    return 'boss';
  }

  const dailyMinutes = context.profile.dailyMinutes ?? 45;
  const avoided = normalizeStatList([
    ...(context.memory?.avoidedQuestStats ?? []),
    ...(context.memory?.repeatedFailures ?? []),
  ]);

  if (template.difficulty === 'hard' && (context.memory?.motivatingTone === 'recovery' || template.minutes > dailyMinutes)) {
    return 'normal';
  }
  if (avoided.includes(template.statKey) && template.difficulty === 'hard') {
    return 'normal';
  }
  if (dailyMinutes < 25 && template.difficulty === 'normal') {
    return 'easy';
  }
  if (dailyMinutes >= 75 && template.difficulty === 'normal' && template.stake >= 3 && context.cycle % 3 === 0) {
    return 'hard';
  }

  return template.difficulty;
}

function tuneStake(stake: number, difficulty: LocalQuestDifficulty, context: LocalQuestContext): number {
  const base = difficulty === 'boss' ? Math.max(5, stake) : stake;
  const recoveryReduction = context.memory?.motivatingTone === 'recovery' && difficulty !== 'boss' ? 1 : 0;
  return clampInt(base - recoveryReduction, 1, difficulty === 'boss' ? 6 : 4);
}

function scaleMinutes(minutes: number, context: LocalQuestContext): number {
  const dailyMinutes = context.profile.dailyMinutes ?? 45;
  if (minutes > dailyMinutes && minutes < 75) {
    return Math.max(8, Math.round(dailyMinutes * 0.75));
  }
  return minutes;
}

function scaleXp(baseXp: number, difficulty: LocalQuestDifficulty, context: LocalQuestContext): number {
  const recoveryReduction = context.memory?.motivatingTone === 'recovery' && difficulty !== 'boss' ? 10 : 0;
  const xp = baseXp - recoveryReduction;

  if (difficulty === 'easy') return clampInt(xp, 50, 110);
  if (difficulty === 'normal') return clampInt(xp, 80, 150);
  if (difficulty === 'hard') return clampInt(xp, 120, 220);
  return clampInt(xp, 250, 420);
}

function buildSlotValues(context: LocalQuestContext): SlotValues {
  const profileFocus = sanitizeText(context.profile.focus, 'main goal');
  const recentDescription = sanitizeText(context.recentPathDescription ?? '', '');
  const recentTitle = sanitizeText(context.recentPath ?? '', '');
  const focus = recentDescription || recentTitle || profileFocus;
  const blocker = context.memory?.blockers?.find(Boolean) ?? 'the current blocker';
  const proofNoun = proofStyleToNoun(context.profile.proofStyle);

  return {
    focus,
    firstGoal: focus,
    secondGoal: focus,
    thirdGoal: focus,
    blocker,
    proofNoun,
    minutes: String(context.profile.dailyMinutes ?? 45),
  };
}

function buildBossSlotValues(context: LocalQuestContext): SlotValues {
  const goals = context.profile.goals.filter(Boolean);
  const focus = sanitizeText(context.profile.focus, 'main goal');
  const blocker = context.memory?.blockers?.find(Boolean) ?? 'the current blocker';

  return {
    focus,
    firstGoal: goals[0] ?? focus,
    secondGoal: goals[1] ?? 'daily discipline',
    thirdGoal: goals[2] ?? 'visible progress',
    blocker,
    proofNoun: proofStyleToNoun(context.profile.proofStyle),
    minutes: String(context.profile.dailyMinutes ?? 45),
  };
}

function buildContinuityLabel(context: LocalQuestContext, fallback: string) {
  const title = sanitizeText(context.recentPath ?? '', '');
  const description = sanitizeText(context.recentPathDescription ?? '', '');
  if (title && description) return `${title}: ${description}`;
  return title || description || fallback;
}

function renderTemplate(template: string, slots: SlotValues): string {
  return template.replace(/\{([a-zA-Z]+)\}/g, (match, key: keyof SlotValues) => slots[key] ?? match);
}

function proofTypesToVerify(proofTypes: LocalProofType[], fallback: string): string {
  if (proofTypes.length === 0) {
    return fallback;
  }

  const labels = proofTypes.map((type) => {
    if (type === 'screenshot') return 'screenshot';
    if (type === 'timer') return 'timer record';
    if (type === 'photo') return 'photo';
    return 'note';
  });

  return `Submit ${joinHuman(labels)}. ${fallback}`;
}

function tuneProofTypes(
  baseProofTypes: LocalProofType[],
  proofStyle?: LocalProofStyle,
  preferredProofTypes?: LocalProofType[],
  difficulty: LocalQuestDifficulty = 'normal',
): LocalProofType[] {
  const base = uniqueProofTypes(baseProofTypes);
  if (difficulty === 'boss') {
    const styleProof = proofStyle && proofStyle !== 'mixed' ? [proofStyle] : [];
    return uniqueProofTypes([...(preferredProofTypes ?? []), ...styleProof, ...baseProofTypes]).slice(0, 3);
  }

  const preferred = (preferredProofTypes ?? []).find((type) => base.includes(type));
  const styled = proofStyle && proofStyle !== 'mixed' && base.includes(proofStyle) ? proofStyle : undefined;
  return [preferred ?? styled ?? base[0] ?? 'note'];
}

function buildCompletionCriterion(description: string) {
  const firstSentence = description.match(/^[^.!?]+[.!?]?/)?.[0] ?? description;
  const action = sanitizeText(firstSentence, 'complete the Main Gate').replace(/[.!?]+$/, '');
  return `Done when ${action.charAt(0).toLowerCase()}${action.slice(1)}.`;
}

function buildStatAllocation(
  primary: LocalStatKey,
  weakest?: LocalStatKey,
): Partial<Record<LocalStatKey, number>> {
  return weakest && weakest !== primary
    ? { [primary]: 1, [weakest]: 1 }
    : { [primary]: 2 };
}

function templateScore(
  context: LocalQuestContext,
  template: QuestTemplate,
  index: number,
  arcPlan: LocalQuestArcPlan,
  failureEvent?: LocalQuestFailureEvent,
): number {
  const arcDay = positiveModulo(context.cycle + index, ARC_NAMES.length);
  const tagScore = template.tags.some((tag) => ARC_NAMES[arcDay].toLowerCase().includes(tag)) ? -5 : 0;
  const weeklyScore = arcPlan.isLongTail && template.tags.some((tag) => arcPlan.preferredTags.includes(tag)) ? -6 : 0;
  const failureScore = failureEvent?.statKey === template.statKey &&
    template.tags.some((tag) => failureEvent.preferredTags.includes(tag))
    ? -8
    : 0;
  const hardPenalty = context.memory?.motivatingTone === 'recovery' && template.difficulty === 'hard' ? 10 : 0;
  const seedTieBreak = positiveModulo(hashString(`${template.key}:${context.cycle}:${index}`), 7);
  return tagScore + weeklyScore + failureScore + hardPenalty + seedTieBreak;
}

function inferFocusStat(focus: string, goals: string[]): LocalStatKey {
  const text = `${focus} ${goals.join(' ')}`.toLowerCase();

  if (/\b(workout|gym|run|walk|strength|fitness|body|health|sport)\b/.test(text)) return 'VIT';
  if (/\b(build|ship|finish|execute|sales|business|launch|produce)\b/.test(text)) return 'STR';
  if (/\b(fast|speed|habit|routine|start|momentum|quick)\b/.test(text)) return 'AGI';
  if (/\b(study|learn|code|write|exam|research|plan|focus|school)\b/.test(text)) return 'INT';
  if (/\b(track|proof|review|audit|content|observe|journal)\b/.test(text)) return 'SNS';
  if (/\b(network|social|team|client|message|post|speak|community)\b/.test(text)) return 'CHA';

  return 'INT';
}

function getStrongestStat(stats: LocalQuestStat[]): LocalStatKey {
  return [...stats].sort((a, b) => b.value - a.value)[0]?.key ?? 'INT';
}

function mergeStats(stats: LocalQuestStat[]): LocalQuestStat[] {
  return STAT_KEYS.map((key) => ({
    key,
    value: Number.isFinite(stats.find((stat) => stat.key === key)?.value)
      ? Number(stats.find((stat) => stat.key === key)?.value)
      : 1,
  }));
}

function normalizeMemory(memory?: LocalQuestMemory): LocalQuestMemory | undefined {
  if (!memory) {
    return undefined;
  }

  return {
    strongestStat: normalizeStat(memory.strongestStat),
    weakestStat: normalizeStat(memory.weakestStat),
    preferredQuestStats: normalizeStatList(memory.preferredQuestStats ?? []),
    avoidedQuestStats: normalizeStatList(memory.avoidedQuestStats ?? []),
    repeatedFailures: normalizeStatList(memory.repeatedFailures ?? []),
    preferredProofTypes: uniqueProofTypes(memory.preferredProofTypes ?? []),
    proofQualityTrend: memory.proofQualityTrend,
    motivatingTone: memory.motivatingTone,
    failureReasons: memory.failureReasons?.filter((reason) => typeof reason === 'string').slice(0, 5),
    blockers: memory.blockers?.map((blocker) => sanitizeText(blocker, '')).filter(Boolean).slice(0, 5),
  };
}

function normalizeStatList(stats: LocalStatKey[]): LocalStatKey[] {
  return uniqueStats(stats.map(normalizeStat).filter((stat): stat is LocalStatKey => Boolean(stat)));
}

function normalizeStat(stat?: LocalStatKey): LocalStatKey | undefined {
  return stat && STAT_KEYS.includes(stat) ? stat : undefined;
}

function normalizeProofStyle(style?: LocalProofStyle): LocalProofStyle {
  return style === 'note' || style === 'photo' || style === 'timer' || style === 'mixed' ? style : 'mixed';
}

function uniqueStats(stats: Array<LocalStatKey | undefined>): LocalStatKey[] {
  return Array.from(new Set(stats.filter((stat): stat is LocalStatKey => Boolean(stat))));
}

function uniqueProofTypes(proofTypes: LocalProofType[]): LocalProofType[] {
  const valid: LocalProofType[] = ['note', 'photo', 'timer', 'screenshot'];
  return Array.from(new Set(proofTypes.filter((type) => valid.includes(type))));
}

function buildVerifyText(
  verify: string,
  arcPlan: LocalQuestArcPlan,
  failureEvent: LocalQuestFailureEvent | undefined,
  statKey: LocalStatKey,
): string {
  const signals = [
    ...(arcPlan.isLongTail ? [arcPlan.verifySignal] : []),
    ...(failureEvent?.statKey === statKey ? [failureEvent.verifySignal] : []),
  ];

  return signals.length > 0 ? `${verify} ${signals.join(' ')}` : verify;
}

function rotate<T>(items: T[], offset: number): T[] {
  if (items.length === 0) {
    return [];
  }

  const normalized = positiveModulo(offset, items.length);
  return [...items.slice(normalized), ...items.slice(0, normalized)];
}

function buildSeed(context: LocalQuestContext): number {
  return hashString([
    context.profile.focus,
    context.profile.goals.join('|'),
    context.cycle,
    context.memory?.strongestStat ?? '',
    context.memory?.weakestStat ?? '',
    context.memory?.proofQualityTrend ?? '',
  ].join(':'));
}

function hashString(value: string): number {
  let hash = 2166136261;

  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return hash >>> 0;
}

function positiveModulo(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }

  return Math.max(min, Math.min(max, Math.trunc(value)));
}

function sanitizeText(value: string, fallback: string): string {
  const trimmed = value.replace(/\s+/g, ' ').trim();
  return trimmed.length > 0 ? trimmed.slice(0, 96) : fallback;
}

function proofStyleToNoun(style?: LocalProofStyle): string {
  if (style === 'photo') return 'photo';
  if (style === 'timer') return 'timer record';
  if (style === 'note') return 'note';
  return 'proof';
}

function joinHuman(items: string[]): string {
  if (items.length <= 1) {
    return items[0] ?? 'proof';
  }

  if (items.length === 2) {
    return `${items[0]} or ${items[1]}`;
  }

  return `${items.slice(0, -1).join(', ')}, or ${items[items.length - 1]}`;
}
