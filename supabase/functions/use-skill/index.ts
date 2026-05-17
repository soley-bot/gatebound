import { corsHeaders, createServiceClient, jsonResponse, requireUser } from '../_shared/http.ts';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const auth = await requireUser(req);
  if ('error' in auth) return auth.error;

  const body = await req.json();
  const skillKey = body.skill_key;
  const questId = body.quest_id;
  const service = createServiceClient();

  const { data: skill, error: skillError } = await service
    .from('user_skills')
    .select('*, skill_catalog(*)')
    .eq('user_id', auth.user.id)
    .eq('skill_key', skillKey)
    .single();

  if (skillError) return jsonResponse({ error: skillError.message }, 400);
  if (!skill.unlocked) return jsonResponse({ error: 'Skill is locked.' }, 400);
  if (skill.cooldown_until && new Date(skill.cooldown_until).getTime() > Date.now()) {
    return jsonResponse({ error: 'Skill is cooling down.' }, 400);
  }

  const { data: profile, error: profileError } = await service
    .from('profiles')
    .select('*')
    .eq('user_id', auth.user.id)
    .single();

  if (profileError) return jsonResponse({ error: profileError.message }, 400);

  const cost = Number(skill.skill_catalog.mp_cost);
  if (Number(profile.mp) < cost) return jsonResponse({ error: 'Not enough MP.' }, 400);

  const activeEffects = profile.active_effects ?? {};
  const nextEffects = { ...activeEffects };
  const cooldownUntil = new Date(Date.now() + Number(skill.skill_catalog.cooldown_hours) * 60 * 60 * 1000).toISOString();

  if (skillKey === 'OVERDRIVE') {
    nextEffects.overdriveCharges = Number(nextEffects.overdriveCharges ?? 0) + Number(skill.level);
  }

  if (skillKey === 'SHIELD') {
    nextEffects.shieldCharges = Number(nextEffects.shieldCharges ?? 0) + Number(skill.level);
  }

  if (skillKey === 'TIME_EXTEND') {
    const { data: pendingQuests, error: pendingQuestError } = await service
      .from('quests')
      .select('id, due_at')
      .eq('user_id', auth.user.id)
      .eq('status', 'pending');

    if (pendingQuestError) return jsonResponse({ error: pendingQuestError.message }, 400);

    for (const quest of pendingQuests ?? []) {
      const dueAt = new Date(quest.due_at).getTime();
      const nextDueAt = Number.isFinite(dueAt)
        ? new Date(dueAt + 2 * 60 * 60 * 1000).toISOString()
        : new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();

      await service
        .from('quests')
        .update({ due_at: nextDueAt })
        .eq('user_id', auth.user.id)
        .eq('id', quest.id)
        .eq('status', 'pending');
    }
  }

  if (skillKey === 'BREAKDOWN' && questId) {
    await service
      .from('quests')
      .update({
        breakdown: [
          'Prepare the environment.',
          'Execute one focused block.',
          'Submit proof before reset.',
        ],
      })
      .eq('user_id', auth.user.id)
      .eq('id', questId)
      .eq('status', 'pending');
  }

  if (skillKey === 'REROLL' && questId) {
    await service
      .from('quests')
      .update({
        title: 'Smaller Quest',
        description: 'Complete a smaller action with proof before reset.',
        difficulty: 'normal',
        xp_reward: 100,
        stake: 2,
        ai_reasoning: 'The System rerolled the quest while keeping the pressure fair.',
      })
      .eq('user_id', auth.user.id)
      .eq('id', questId)
      .eq('status', 'pending');
  }

  await service.from('profiles').update({
    mp: Number(profile.mp) - cost,
    active_effects: nextEffects,
    updated_at: new Date().toISOString(),
  }).eq('user_id', auth.user.id);

  await service.from('user_skills').update({
    cooldown_until: cooldownUntil,
    updated_at: new Date().toISOString(),
  }).eq('user_id', auth.user.id).eq('skill_key', skillKey);

  await service.from('system_logs').insert({
    user_id: auth.user.id,
    log_type: 'SYS',
    text: `${skillKey} activated.`,
    source: 'backend',
  });

  return jsonResponse({ accepted: true, skill_key: skillKey, cooldown_until: cooldownUntil });
});
