import { corsHeaders, createServiceClient, jsonResponse, requireAiAccess, toSystemErrorMessage } from '../_shared/http.ts';
import { callAiJson, getProviderDefaults } from '../_shared/ai-provider.ts';
import { buildCompactSystemPayload, normalizeClientSystemPayload } from '../_shared/system-payload.ts';
import { goalSources, isGoalSource, type GoalSource } from '../_shared/quest-mix.ts';

const statKeys = ['STR', 'AGI', 'VIT', 'INT', 'SNS', 'CHA'] as const;
const skillFocusKeys = ['REROLL', 'SHIELD', 'OVERDRIVE', 'TIME_EXTEND', 'BREAKDOWN'] as const;
const rewardStyles = ['balanced', 'power', 'guard', 'rush', 'focus', 'social'] as const;
const proofModes = ['self_check', 'note', 'timer', 'photo', 'screenshot', 'mixed'] as const;

type StatKey = typeof statKeys[number];
type SkillFocusKey = typeof skillFocusKeys[number];
type RewardStyle = typeof rewardStyles[number];

type RewardProfile = {
  stat_allocation: Record<StatKey, number>;
  skill_focus: SkillFocusKey;
  title_signal: string;
  reward_style: RewardStyle;
  reason: string;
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
};

const proofPolicySchema = {
  type: 'object',
  additionalProperties: false,
  required: ['mode', 'noteRequired', 'attachmentRequired', 'timerRequired', 'reviewMode'],
  properties: {
    mode: { type: 'string', enum: proofModes },
    noteRequired: { type: 'boolean' },
    attachmentRequired: { type: 'boolean' },
    timerRequired: { type: 'boolean' },
    reviewMode: { type: 'string', enum: ['auto_accept', 'coach'] },
  },
};

const questSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['quests', 'system_log'],
  properties: {
    system_log: { type: 'string' },
    quests: {
      type: 'array',
      minItems: 4,
      maxItems: 5,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['title', 'description', 'stat_key', 'difficulty', 'xp_reward', 'stake', 'verification_requirements', 'proof_policy', 'ai_reasoning', 'reward_profile', 'goal_source'],
        properties: {
          title: { type: 'string' },
          description: { type: 'string' },
          goal_source: { type: 'string', enum: goalSources },
          stat_key: { type: 'string', enum: statKeys },
          difficulty: { type: 'string', enum: ['easy', 'normal', 'hard'] },
          xp_reward: { type: 'integer' },
          stake: { type: 'integer' },
          verification_requirements: { type: 'array', items: { type: 'string' } },
          proof_policy: proofPolicySchema,
          ai_reasoning: { type: 'string' },
          reward_profile: rewardProfileSchema,
        },
      },
    },
  },
};

const xpRanges = {
  easy: { min: 40, max: 70 },
  normal: { min: 80, max: 140 },
  hard: { min: 150, max: 240 },
} as const;

function asRecord(input: unknown): Record<string, unknown> {
  return input && typeof input === 'object' && !Array.isArray(input)
    ? input as Record<string, unknown>
    : {};
}

function asArray(input: unknown): unknown[] {
  return Array.isArray(input) ? input : [];
}

function numberValue(input: unknown, fallback = 0) {
  const value = Number(input);
  return Number.isFinite(value) ? value : fallback;
}

function hasNonEmptyArray(input: unknown) {
  return Array.isArray(input) && input.length > 0;
}

function includesOnboardingSignal(input: unknown) {
  const text = JSON.stringify(input ?? '').toLowerCase();
  return [
    'awakening',
    'first-run',
    'first run',
    'first launch',
    'starter',
    'begin awakening',
    'zero-input',
    'zero input',
    'new user',
  ].some((signal) => text.includes(signal));
}

function hasUsefulMemory(input: unknown) {
  const memory = asRecord(input);
  return (
    hasNonEmptyArray(memory.repeatedFailures) ||
    hasNonEmptyArray(memory.preferredQuestStats) ||
    hasNonEmptyArray(memory.avoidedQuestStats) ||
    hasNonEmptyArray(memory.preferredProofTypes) ||
    hasNonEmptyArray(memory.failureReasons) ||
    hasNonEmptyArray(memory.blockers) ||
    memory.bestCompletionHour !== null && memory.bestCompletionHour !== undefined ||
    typeof memory.proofQualityTrend === 'string' && memory.proofQualityTrend !== 'unknown'
  );
}

function getPayloadSnapshot(payload: unknown) {
  return asRecord(asRecord(payload).snapshot);
}

function shouldUseAwakeningQuestPlan(profile: Record<string, unknown>, payload: unknown) {
  const snapshot = getPayloadSnapshot(payload);
  const profileSnapshot = asRecord(snapshot.profile);
  const streaks = asRecord(snapshot.streaks);
  const memory = asRecord(snapshot.memory);
  const profileQuests = asArray(profile.quests);
  const activeQuests = asArray(snapshot.active_quests);
  const completedQuestCount = profileQuests.filter((quest) => asRecord(quest).status === 'complete').length;
  const hasQuestHistory = completedQuestCount > 0 || activeQuests.length > 0;
  const noProgressYet = (
    numberValue(profile.completed_cycles) === 0 &&
    numberValue(profile.level, 1) <= 1 &&
    numberValue(profile.xp) === 0 &&
    numberValue(profile.daily_streak) === 0 &&
    numberValue(profile.proof_streak) === 0 &&
    numberValue(streaks.daily) === 0 &&
    numberValue(streaks.proof) === 0
  );
  const lowPressureStarter = profile.baseline === 'beginner' || profile.pressure_level === 'low' || profileSnapshot.pressure === 'low';
  const lowHistory = !hasQuestHistory && !hasUsefulMemory(memory);

  return includesOnboardingSignal(payload) || (lowHistory && (noProgressYet || lowPressureStarter));
}

function buildQuestPlanInstructions(useAwakeningPlan: boolean) {
  if (useAwakeningPlan) {
    return [
      'This is an awakening/low-history quest cycle. Keep schema shape the same, but make the work tiny.',
      'Return exactly 4 quests: 2 easy micro-action quests, 1 easy setup or reflection quest, and 1 clearly optional easy stretch quest.',
      'Do not generate hard quests in awakening mode. Use normal only if the payload contains a concrete goal that can be done in 15 minutes or less.',
      'Each awakening quest should take 5 to 15 minutes, have one clear action, and require only one proof item.',
      'Do not assign four full chores, long cleaning sessions, full workouts, study marathons, or multi-step life admin.',
      'The optional stretch quest should feel safe to skip and should say optional in the title or description.',
      'System log should frame this as first signal gathering, not a full daily load.',
    ].join(' ');
  }

  return 'Generate 3 normal daily quests and 1 optional hard quest tied to the current path.';
}

function clampText(input: unknown, fallback: string, maxLength: number) {
  const text = typeof input === 'string' ? input.trim() : '';
  return (text || fallback).slice(0, maxLength);
}

function isSkillFocus(input: unknown): input is SkillFocusKey {
  return typeof input === 'string' && (skillFocusKeys as readonly string[]).includes(input);
}

function isRewardStyle(input: unknown): input is RewardStyle {
  return typeof input === 'string' && (rewardStyles as readonly string[]).includes(input);
}

function isStatKey(input: unknown): input is StatKey {
  return typeof input === 'string' && (statKeys as readonly string[]).includes(input);
}

function normalizeStatAllocation(input: unknown, preferredStat: unknown) {
  const raw = input && typeof input === 'object' && !Array.isArray(input)
    ? input as Record<string, unknown>
    : {};
  const allocation = Object.fromEntries(statKeys.map((key) => [
    key,
    Math.max(0, Math.min(2, Math.trunc(Number(raw[key]) || 0))),
  ])) as Record<StatKey, number>;

  let total = statKeys.reduce((sum, key) => sum + allocation[key], 0);
  while (total > 3) {
    const key = [...statKeys].reverse().find((stat) => allocation[stat] > 0);
    if (!key) break;
    allocation[key] -= 1;
    total -= 1;
  }

  const fillOrder = [
    isStatKey(preferredStat) ? preferredStat : 'STR',
    ...statKeys.filter((key) => key !== preferredStat),
  ];
  while (total < 3) {
    const key = fillOrder.find((stat) => allocation[stat] < 2) ?? 'STR';
    allocation[key] += 1;
    total += 1;
  }

  return allocation;
}

function normalizeRewardProfile(input: unknown, quest: Record<string, unknown>): RewardProfile {
  const raw = input && typeof input === 'object' && !Array.isArray(input)
    ? input as Record<string, unknown>
    : {};

  return {
    stat_allocation: normalizeStatAllocation(raw.stat_allocation, quest.stat_key),
    skill_focus: isSkillFocus(raw.skill_focus) ? raw.skill_focus : 'REROLL',
    title_signal: clampText(raw.title_signal, 'steady path', 32),
    reward_style: isRewardStyle(raw.reward_style) ? raw.reward_style : 'balanced',
    reason: clampText(raw.reason, 'Matches this quest path.', 96),
  };
}

function normalizeProofPolicy(input: unknown) {
  const raw = input && typeof input === 'object' && !Array.isArray(input)
    ? input as Record<string, unknown>
    : {};
  const mode = proofModes.includes(raw.mode as typeof proofModes[number])
    ? raw.mode as typeof proofModes[number]
    : 'note';
  const defaults = {
    noteRequired: mode === 'note',
    attachmentRequired: mode === 'photo' || mode === 'screenshot',
    timerRequired: mode === 'timer',
  };
  const noteRequired = typeof raw.noteRequired === 'boolean' ? raw.noteRequired : defaults.noteRequired;
  const attachmentRequired = typeof raw.attachmentRequired === 'boolean' ? raw.attachmentRequired : defaults.attachmentRequired;
  const timerRequired = typeof raw.timerRequired === 'boolean' ? raw.timerRequired : defaults.timerRequired;
  const hasRequiredSignal = noteRequired || attachmentRequired || timerRequired || mode === 'self_check';

  return {
    mode,
    noteRequired: hasRequiredSignal ? noteRequired : true,
    attachmentRequired,
    timerRequired,
    reviewMode: mode === 'self_check' && raw.reviewMode === 'auto_accept' ? 'auto_accept' : 'coach',
  };
}

function clampQuest(quest: Record<string, unknown>): Record<string, unknown> & {
  difficulty: keyof typeof xpRanges;
  xp_reward: number;
  stake: number;
  reward_profile: RewardProfile;
} {
  const rawDifficulty = String(quest.difficulty);
  const difficulty = rawDifficulty === 'easy' || rawDifficulty === 'normal' || rawDifficulty === 'hard'
    ? rawDifficulty
    : 'normal';
  const range = xpRanges[difficulty] ?? xpRanges.normal;

  return {
    ...quest,
    difficulty,
    xp_reward: Math.max(range.min, Math.min(range.max, Number(quest.xp_reward))),
    stake: Math.max(1, Math.min(10, Number(quest.stake))),
    goal_source: isGoalSource(quest.goal_source) ? quest.goal_source : 'focus',
    proof_policy: normalizeProofPolicy(quest.proof_policy),
    reward_profile: normalizeRewardProfile(quest.reward_profile, quest),
  };
}

function nextCycleDeadline(dailyMinutes: unknown) {
  const minutes = Number.isFinite(Number(dailyMinutes))
    ? Math.max(15, Math.min(1440, Math.round(Number(dailyMinutes))))
    : 1440;

  return new Date(Date.now() + minutes * 60 * 1000);
}

Deno.serve(async (req) => {
  let logAiError: ((model: string, error: unknown) => Promise<void>) | null = null;
  let aiModel = 'none';

  try {
    if (req.method === 'OPTIONS') {
      return new Response('ok', { headers: corsHeaders });
    }

    const auth = await requireAiAccess(req, {
      functionName: 'generate-daily-quests',
      maxRequests: 3,
      lockedMessage: 'Daily quest System generation is not enabled for this account.',
      limitMessage: 'Daily quest generation limit reached.',
      allowedEmailEnvVars: ['SYSTEM_QUEST_ALLOWED_EMAILS', 'AI_QUEST_ALLOWED_EMAILS', 'SYSTEM_CHAT_ALLOWED_EMAILS', 'AI_CHAT_ALLOWED_EMAILS'],
    });
    if ('error' in auth) return auth.error;
    logAiError = auth.logAiError;

    const body = await req.json().catch(() => ({}));
    const { data: profile, error: profileError } = await auth.supabase
      .from('profiles')
      .select('*, user_stats(*), ai_memories(*), quests(*)')
      .eq('user_id', auth.user.id)
      .single();

    if (profileError) return jsonResponse({ error: profileError.message }, 400);

    const defaults = getProviderDefaults();
    aiModel = defaults.questModel;
    const clientPayload = normalizeClientSystemPayload(body.payload, 'generate_quests');
    const payload = clientPayload ?? buildCompactSystemPayload('generate_quests', profile, {
      type: 'quest_cycle_requested',
      summary: 'Generate the next compact daily quest set from the active System setup.',
    });
    const useAwakeningPlan = shouldUseAwakeningQuestPlan(profile, payload);
    const generated = await callAiJson({
      model: defaults.questModel,
      instructions: [
        'You are THE SYSTEM, a cold but safe self-improvement RPG engine.',
        'Use only the compact System payload. Do not ask for raw logs or full history.',
        'Follow the user-specific System setup: class, current path, hidden trial, rank path, proof rules, voice, and compact memory.',
        'Use the focus as the main path, but include sub-goals from snapshot.profile.goals when assigning quest variety. Do not collapse every quest into only the focus if sub-goals exist.',
        'Follow snapshot.quest_mix when present: create 2 focus quests, 1 side-goal quest from sideGoals, and 1 body or weak-stat quest for a 4 quest cycle. The optional hard quest may be a focus quest or rotate through a side goal. Set goal_source to match the slot used.',
        'Use memory to explain why each quest exists: best completion time, repeated failed stat, preferred quest stat, blocker, and proof trend when available.',
        buildQuestPlanInstructions(useAwakeningPlan),
        'Every ai_reasoning must be one short phone-readable reason beginning with Assigned because.',
        'Use simple English for quest titles, descriptions, proof instructions, reasons, and logs. Avoid hard words like calibration, protocol, artifact, directive, transmission, operator, and objective.',
        'Give each ordinary quest one primary proof mode through proof_policy: self_check, note, timer, photo, screenshot, or mixed only when two explicit fields are truly needed. Keep reviewMode coach except self_check may auto_accept. Phrase one short verification instruction that matches the structured policy.',
        'No shame, medical diagnosis, dangerous fitness advice, money penalties, device locks, or extreme punishments.',
        'Respect XP ranges: easy 40-70, normal 80-140, hard 150-240. Boss quests are generated only by deterministic app code; never return boss difficulty from this function.',
        'For every quest, return reward_profile. The System may choose reward_profile fields only inside this strict flavor contract: stat_allocation has STR, AGI, VIT, INT, SNS, CHA integers from 0 to 2 and should total 3 as a recommended growth profile; skill_focus is one of REROLL, SHIELD, OVERDRIVE, TIME_EXTEND, BREAKDOWN; title_signal is a short phone-readable phrase; reward_style is one of balanced, power, guard, rush, focus, social; reason is one short phone-readable reason.',
        'Return xp_reward and reward_profile only as System suggestions within the schema; deterministic app code clamps XP and owns deadlines, rewards, rank, penalties, cooldowns, skill costs, skill unlock requirements, title unlock requirements, stat totals, quest completion, and proof acceptance.',
      ].join(' '),
      input: payload,
      schema: questSchema,
    });
    await auth.logAiSuccess(aiModel);

    const quests = (generated.quests as Array<Record<string, unknown>>).map(clampQuest);
    const service = createServiceClient();
    const resetAt = nextCycleDeadline(profile.daily_minutes);
    const cycleDate = resetAt.toISOString().slice(0, 10);

    const { data: cycle, error: cycleError } = await service
      .from('quest_cycles')
      .upsert({
        user_id: auth.user.id,
        cycle_date: cycleDate,
        reset_at: resetAt.toISOString(),
        status: 'active',
        generated_by: 'ai',
      }, { onConflict: 'user_id,cycle_date' })
      .select('id')
      .single();

    if (cycleError) return jsonResponse({ error: cycleError.message }, 400);

    const { error: deleteError } = await service
      .from('quests')
      .delete()
      .eq('user_id', auth.user.id)
      .eq('cycle_id', cycle.id)
      .eq('status', 'pending');

    if (deleteError) return jsonResponse({ error: deleteError.message }, 400);

    const rows = quests.map((quest) => ({
      user_id: auth.user.id,
      cycle_id: cycle.id,
      title: quest.title,
      description: quest.description,
      stat_key: quest.stat_key,
      difficulty: quest.difficulty,
      xp_reward: quest.xp_reward,
      stake: quest.stake,
      verification_requirements: quest.verification_requirements,
      proof_policy: quest.proof_policy,
      ai_reasoning: quest.ai_reasoning,
      due_at: resetAt.toISOString(),
    }));

    const { data: insertedQuests, error: insertError } = await service
      .from('quests')
      .insert(rows)
      .select('id, title, description, stat_key, difficulty, xp_reward, stake, verification_requirements, proof_policy, ai_reasoning, due_at');

    if (insertError) return jsonResponse({ error: insertError.message }, 400);

    await service.from('system_logs').insert({
      user_id: auth.user.id,
      log_type: 'AI',
      text: generated.system_log,
      source: 'ai',
    });

    const questsWithRewardProfiles = (insertedQuests ?? []).map((quest, index) => ({
      ...quest,
      reward_profile: quests[index]?.reward_profile,
    }));

    return jsonResponse({
      ...generated,
      quests: questsWithRewardProfiles,
      cycle_id: cycle.id,
      ai_provider: defaults.provider,
      ai_model: defaults.questModel,
    });
  } catch (error) {
    console.error('generate-daily-quests failed', error);
    await logAiError?.(aiModel, error);
    return jsonResponse({
      error: toSystemErrorMessage(error, 'Daily quest generation failed'),
    }, 500);
  }
});
