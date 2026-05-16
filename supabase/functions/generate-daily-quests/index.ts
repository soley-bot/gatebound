import { corsHeaders, createServiceClient, enforceDailyAiLimit, jsonResponse, requireUser } from '../_shared/http.ts';
import { callAiJson, getProviderDefaults } from '../_shared/ai-provider.ts';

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
        required: ['title', 'description', 'stat_key', 'difficulty', 'xp_reward', 'stake', 'verification_requirements', 'ai_reasoning'],
        properties: {
          title: { type: 'string' },
          description: { type: 'string' },
          stat_key: { type: 'string', enum: ['STR', 'AGI', 'VIT', 'INT', 'SNS', 'CHA'] },
          difficulty: { type: 'string', enum: ['easy', 'normal', 'hard', 'boss'] },
          xp_reward: { type: 'integer' },
          stake: { type: 'integer' },
          verification_requirements: { type: 'array', items: { type: 'string' } },
          ai_reasoning: { type: 'string' },
        },
      },
    },
  },
};

const xpRanges = {
  easy: { min: 40, max: 70 },
  normal: { min: 80, max: 140 },
  hard: { min: 150, max: 240 },
  boss: { min: 300, max: 600 },
} as const;

function clampQuest(quest: Record<string, unknown>) {
  const difficulty = String(quest.difficulty) as keyof typeof xpRanges;
  const range = xpRanges[difficulty] ?? xpRanges.normal;

  return {
    ...quest,
    difficulty,
    xp_reward: Math.max(range.min, Math.min(range.max, Number(quest.xp_reward))),
    stake: Math.max(1, Math.min(10, Number(quest.stake))),
  };
}

function nextResetAt() {
  const reset = new Date();
  reset.setUTCHours(4, 0, 0, 0);

  if (Date.now() >= reset.getTime()) {
    reset.setUTCDate(reset.getUTCDate() + 1);
  }

  return reset;
}

function personaDirectives(key: string) {
  const directives: Record<string, string> = {
    MONARCH: 'Persona: Monarch, a cold ruler. Quests should feel commanding, ambitious, and uncompromising while staying safe.',
    TACTICIAN: 'Persona: Tactician, a battle strategist. Quests should be practical, sequenced, and measurable.',
    MENTOR: 'Persona: Mentor, a strict teacher. Quests should be sustainable, clear, and firm without being harsh.',
    RIVAL: 'Persona: Rival, a provoking challenger. Quests should feel competitive, energetic, and direct while staying safe.',
  };

  return directives[key] ?? directives.TACTICIAN;
}

Deno.serve(async (req) => {
  try {
    if (req.method === 'OPTIONS') {
      return new Response('ok', { headers: corsHeaders });
    }

    const auth = await requireUser(req);
    if ('error' in auth) return auth.error;

    const allowed = await enforceDailyAiLimit(auth.user.id, 'generate-daily-quests', 3);
    if (!allowed) return jsonResponse({ error: 'Daily quest generation limit reached.' }, 429);

    const { data: profile, error: profileError } = await auth.supabase
      .from('profiles')
      .select('*, user_stats(*), ai_memories(*)')
      .eq('user_id', auth.user.id)
      .single();

    if (profileError) return jsonResponse({ error: profileError.message }, 400);

    const defaults = getProviderDefaults();
    const generated = await callAiJson({
      model: defaults.questModel,
      instructions: [
        'You are THE SYSTEM, a cold but safe self-improvement RPG engine.',
        personaDirectives(profile.system_persona),
        'Generate 3 normal daily quests and 1 optional hard quest.',
        `User daily time budget: ${profile.daily_minutes ?? 60} minutes.`,
        `Pressure level: ${profile.pressure_level ?? 'standard'}. Proof preference: ${profile.proof_style ?? 'mixed'}.`,
        'Use note, optional photo, and optional timer proof only.',
        'No shame, medical diagnosis, dangerous fitness advice, money penalties, device locks, or extreme punishments.',
        'Respect XP ranges: easy 40-70, normal 80-140, hard 150-240, boss 300-600.',
      ].join(' '),
      input: profile,
      schema: questSchema,
    });

    const quests = (generated.quests as Array<Record<string, unknown>>).map(clampQuest);
    const service = createServiceClient();
    const resetAt = nextResetAt();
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
      ai_reasoning: quest.ai_reasoning,
      due_at: resetAt.toISOString(),
    }));

    const { data: insertedQuests, error: insertError } = await service
      .from('quests')
      .insert(rows)
      .select('id, title, description, stat_key, difficulty, xp_reward, stake, verification_requirements, ai_reasoning, due_at');

    if (insertError) return jsonResponse({ error: insertError.message }, 400);

    await service.from('system_logs').insert({
      user_id: auth.user.id,
      log_type: 'AI',
      text: generated.system_log,
      source: 'ai',
    });

    return jsonResponse({
      ...generated,
      quests: insertedQuests,
      cycle_id: cycle.id,
      ai_provider: defaults.provider,
      ai_model: defaults.questModel,
    });
  } catch (error) {
    console.error('generate-daily-quests failed', error);
    return jsonResponse({
      error: error instanceof Error ? error.message : 'Unknown daily quest generation failure.',
    }, 500);
  }
});
