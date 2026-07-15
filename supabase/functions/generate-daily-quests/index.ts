import { corsHeaders, createServiceClient, jsonResponse, requireAiAccess, toSystemErrorMessage } from '../_shared/http.ts';
import { callAiJson, getProviderDefaults } from '../_shared/ai-provider.ts';
import { buildCompactSystemPayload, normalizeClientSystemPayload } from '../_shared/system-payload.ts';
import { isGoalSource } from '../_shared/quest-mix.ts';
import {
  normalizeGeneratedOrdinaryQuests,
  normalizeOrdinaryQuest,
  ordinaryQuestResponseSchema,
} from '../_shared/ordinary-quest-contract.ts';

const statKeys = ['STR', 'AGI', 'VIT', 'INT', 'SNS', 'CHA'] as const;
const skillFocusKeys = ['REROLL', 'SHIELD', 'OVERDRIVE', 'TIME_EXTEND', 'BREAKDOWN'] as const;
const rewardStyles = ['balanced', 'power', 'guard', 'rush', 'focus', 'social'] as const;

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
      'This is an awakening or low-history cycle. Return one easy Main Gate that takes 5 to 15 minutes.',
      'Use the focus or one concrete explicit goal. Ask for one tiny real action with one visible outcome.',
      'Do not generate hard difficulty, a stretch quest, a generic reflection, or a multi-step life-admin task.',
      'The system log should frame this Main Gate as first signal gathering, not a full daily load.',
    ].join(' ');
  }

  return 'Return exactly one ordinary Main Gate sized to snapshot.profile.dailyMinutes. Use hard difficulty only for genuinely substantial work that still fits this cycle; pressure level alone never makes a quest hard.';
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

function clampQuest(quest: Record<string, unknown>): Record<string, unknown> & {
  difficulty: keyof typeof xpRanges;
  xp_reward: number;
  stake: number;
  reward_profile: RewardProfile;
} {
  const normalizedQuest = normalizeOrdinaryQuest(quest);
  const rawDifficulty = String(normalizedQuest.difficulty);
  const difficulty = rawDifficulty === 'easy' || rawDifficulty === 'normal' || rawDifficulty === 'hard'
    ? rawDifficulty
    : 'normal';
  const range = xpRanges[difficulty] ?? xpRanges.normal;

  return {
    ...normalizedQuest,
    difficulty,
    xp_reward: Math.max(range.min, Math.min(range.max, Number(normalizedQuest.xp_reward))),
    stake: Math.max(1, Math.min(10, Number(normalizedQuest.stake))),
    goal_source: isGoalSource(normalizedQuest.goal_source) ? normalizedQuest.goal_source : 'focus',
    reward_profile: normalizeRewardProfile(normalizedQuest.reward_profile, normalizedQuest),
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
      summary: 'Generate one compact Main Gate from the active System setup.',
    });
    const useAwakeningPlan = shouldUseAwakeningQuestPlan(profile, payload);
    const generated = await callAiJson({
      model: defaults.questModel,
      instructions: [
        'You are THE SYSTEM, a cold but safe self-improvement RPG engine.',
        'Use only the compact System payload. Do not ask for raw logs or full history.',
        'Follow the user-specific System setup: class, current path, hidden trial, rank path, proof rules, voice, and compact memory.',
        'Return exactly one ordinary Main Gate: the smallest meaningful action the user can complete today that genuinely advances the current path.',
        'Choose continuity in this order: unfinished active quest, most relevant recent quest, primary focus, one relevant explicit goal, recent completion or failure patterns, then a conservative focus-linked fallback.',
        'Use snapshot.active_quests and snapshot.recent_quests before inventing novel work. Set goal_source to active_path, focus, explicit_goal, or fallback to match the source actually used.',
        'Memory may resize or clarify the action. Never create an unrelated weak-stat, body, wellness, or RPG-balancing chore.',
        buildQuestPlanInstructions(useAwakeningPlan),
        'The Main Gate must contain one clear action, one meaningful outcome, and no bundled checklist, broad aspiration, full project, vague reflection, or generic filler.',
        'Return exactly one concise verification_requirements item beginning with Done when. It describes what makes the action complete, not how proof is submitted.',
        'Every ai_reasoning must be one short phone-readable reason beginning with Assigned because and must name the continuity or focus signal used.',
        'Use simple English for quest titles, descriptions, proof instructions, reasons, and logs. Avoid hard words like calibration, protocol, artifact, directive, transmission, operator, and objective.',
        'Choose exactly one primary proof mode. self_check requires no fields and uses auto_accept. note requires only note and uses coach. timer requires only timer and uses coach. photo or screenshot requires only attachment and uses coach. Never use mixed or strict.',
        'Use photo or screenshot only for an inherently visual result, timer only when sustained time is the task, note when a short result description is useful, and self_check when extra proof would be pointless.',
        'No shame, medical diagnosis, dangerous fitness advice, money penalties, device locks, or extreme punishments.',
        'Respect XP ranges: easy 40-70, normal 80-140, hard 150-240. Boss quests are generated only by deterministic app code; never return boss difficulty from this function.',
        'For every quest, return reward_profile. The System may choose reward_profile fields only inside this strict flavor contract: stat_allocation has STR, AGI, VIT, INT, SNS, CHA integers from 0 to 2 and should total 3 as a recommended growth profile; skill_focus is one of REROLL, SHIELD, OVERDRIVE, TIME_EXTEND, BREAKDOWN; title_signal is a short phone-readable phrase; reward_style is one of balanced, power, guard, rush, focus, social; reason is one short phone-readable reason.',
        'Return xp_reward and reward_profile only as System suggestions within the schema; deterministic app code clamps XP and owns deadlines, rewards, rank, penalties, cooldowns, skill costs, skill unlock requirements, title unlock requirements, stat totals, quest completion, and proof acceptance.',
      ].join(' '),
      input: payload,
      schema: ordinaryQuestResponseSchema,
    });
    await auth.logAiSuccess(aiModel);

    const quests = normalizeGeneratedOrdinaryQuests(generated).map(clampQuest);
    if (quests.length !== 1) {
      throw new Error('AI returned no usable Main Gate.');
    }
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
