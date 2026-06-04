import { corsHeaders, createServiceClient, jsonResponse, requireUser } from '../_shared/http.ts';

type TargetQuest = {
  id: string;
  title: string;
  xp_reward: number;
  stake: number;
};

type PendingDeadlineQuest = {
  id: string;
  due_at: string;
};

type TargetQuestResult =
  | { quest: TargetQuest | null; error: null }
  | { quest: null; error: Response };

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const auth = await requireUser(req);
  if ('error' in auth) return auth.error ?? jsonResponse({ error: 'Unauthorized' }, 401);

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
  if (skill.skill_catalog?.type !== 'active') return jsonResponse({ error: 'Skill is passive.' }, 400);
  if (!hasActiveSkillHandler(skillKey)) return jsonResponse({ error: `${skillKey} has no active handler.` }, 400);
  if (skill.cooldown_until && new Date(skill.cooldown_until).getTime() > Date.now()) {
    return jsonResponse({ error: 'Skill is cooling down.' }, 400);
  }

  const { data: profile, error: profileError } = await service
    .from('profiles')
    .select('*')
    .eq('user_id', auth.user.id)
    .single();

  if (profileError) return jsonResponse({ error: profileError.message }, 400);

  const { data: stats, error: statsError } = await service
    .from('user_stats')
    .select('stat_key, value')
    .eq('user_id', auth.user.id)
    .in('stat_key', ['INT', 'AGI']);

  if (statsError) return jsonResponse({ error: statsError.message }, 400);

  const intellect = getStatValue(stats, 'INT');
  const agility = getStatValue(stats, 'AGI');
  const mpDiscount = Math.min(8, Math.floor(intellect / 10));
  const cooldownReduction = Math.min(8, Math.floor(agility / 12));
  const cost = Math.max(1, Number(skill.skill_catalog.mp_cost) - mpDiscount);
  const cooldownHours = Math.max(1, Number(skill.skill_catalog.cooldown_hours) - cooldownReduction);
  const skillLevel = Math.max(1, Number(skill.level) || 1);

  const activeEffects = profile.active_effects ?? {};
  const nextEffects = { ...activeEffects };
  const cooldownUntil = new Date(Date.now() + cooldownHours * 60 * 60 * 1000).toISOString();
  let pendingDeadlineQuests: PendingDeadlineQuest[] = [];
  let targetQuest: TargetQuest | null = null;

  if (skillKey === 'OVERDRIVE') {
    nextEffects.overdriveCharges = Number(nextEffects.overdriveCharges ?? 0) + skillLevel;
  }

  if (skillKey === 'SHIELD') {
    nextEffects.shieldCharges = Number(nextEffects.shieldCharges ?? 0) + skillLevel;
  }

  if (skillKey === 'TIME_EXTEND') {
    const { data: pendingQuests, error: pendingQuestError } = await service
      .from('quests')
      .select('id, due_at')
      .eq('user_id', auth.user.id)
      .eq('status', 'pending');

    if (pendingQuestError) return jsonResponse({ error: pendingQuestError.message }, 400);
    pendingDeadlineQuests = pendingQuests ?? [];

    if (pendingDeadlineQuests.length === 0) {
      return jsonResponse({ accepted: true, skill_key: skillKey, skipped: true, reason: 'No pending quests.' });
    }
  }

  if (skillKey === 'BREAKDOWN' || skillKey === 'REROLL') {
    const targetQuestResult = await getTargetPendingQuest(service, auth.user.id, questId);

    if (targetQuestResult.error) return targetQuestResult.error;
    targetQuest = targetQuestResult.quest;
    if (!targetQuest) {
      return jsonResponse({ accepted: true, skill_key: skillKey, skipped: true, reason: 'No pending quest target.' });
    }
  }

  if (Number(profile.mp) < cost) return jsonResponse({ error: 'Not enough MP.' }, 400);

  if (skillKey === 'TIME_EXTEND') {
    const extendHours = getTimeExtendHours(skillLevel);
    for (const quest of pendingDeadlineQuests) {
      const dueAt = new Date(quest.due_at).getTime();
      const nextDueAt = Number.isFinite(dueAt)
        ? new Date(dueAt + extendHours * 60 * 60 * 1000).toISOString()
        : new Date(Date.now() + extendHours * 60 * 60 * 1000).toISOString();

      const { error: timeExtendError } = await service
        .from('quests')
        .update({ due_at: nextDueAt })
        .eq('user_id', auth.user.id)
        .eq('id', quest.id)
        .eq('status', 'pending');

      if (timeExtendError) return jsonResponse({ error: timeExtendError.message }, 400);
    }
  }

  if (skillKey === 'BREAKDOWN') {
    if (targetQuest) {
      const title = targetQuest.title;

      const { error: breakdownError } = await service
        .from('quests')
        .update({
          breakdown: buildBreakdownSteps(title, skillLevel),
        })
        .eq('user_id', auth.user.id)
        .eq('id', targetQuest.id)
        .eq('status', 'pending');

      if (breakdownError) return jsonResponse({ error: breakdownError.message }, 400);
    }
  }

  if (skillKey === 'REROLL') {
    if (targetQuest) {
      const quest = targetQuest;
      const xpMultiplier = Math.max(0.55, 0.85 - skillLevel * 0.1);

      const { error: rerollError } = await service
        .from('quests')
        .update({
          title: 'Smaller Quest',
          description: `Replace ${quest.title} with a smaller level ${skillLevel} action with proof before reset.`,
          difficulty: 'normal',
          xp_reward: clampNormalXp(Math.max(80, Math.round(Number(quest.xp_reward) * xpMultiplier))),
          stake: Math.max(1, Number(quest.stake) - skillLevel),
          proof_decision: 'not_submitted',
          ai_reasoning: `The System rerolled the quest with level ${skillLevel} pressure reduction.`,
          breakdown: [],
        })
        .eq('user_id', auth.user.id)
        .eq('id', quest.id)
        .eq('status', 'pending');

      if (rerollError) return jsonResponse({ error: rerollError.message }, 400);
    }
  }

  const { error: profileUpdateError } = await service.from('profiles').update({
    mp: Number(profile.mp) - cost,
    active_effects: nextEffects,
    updated_at: new Date().toISOString(),
  }).eq('user_id', auth.user.id);

  if (profileUpdateError) return jsonResponse({ error: profileUpdateError.message }, 400);

  const { error: skillUpdateError } = await service.from('user_skills').update({
    cooldown_until: cooldownUntil,
    updated_at: new Date().toISOString(),
  }).eq('user_id', auth.user.id).eq('skill_key', skillKey);

  if (skillUpdateError) return jsonResponse({ error: skillUpdateError.message }, 400);

  const { error: logInsertError } = await service.from('system_logs').insert({
    user_id: auth.user.id,
    log_type: 'SYS',
    text: `${skillKey} activated.`,
    source: 'backend',
  });

  if (logInsertError) return jsonResponse({ error: logInsertError.message }, 400);

  return jsonResponse({ accepted: true, skill_key: skillKey, cooldown_until: cooldownUntil });
});

function getStatValue(stats: Array<{ stat_key: string; value: number }> | null, statKey: string) {
  return Number(stats?.find((stat) => stat.stat_key === statKey)?.value ?? 0);
}

function clampNormalXp(xp: number) {
  return Math.max(80, Math.min(140, xp));
}

function hasActiveSkillHandler(skillKey: string) {
  return ['OVERDRIVE', 'SHIELD', 'TIME_EXTEND', 'BREAKDOWN', 'REROLL'].includes(skillKey);
}

function getTimeExtendHours(level: number) {
  return Math.max(1, level) * 2;
}

function buildBreakdownSteps(title: string, level: number) {
  const steps = [
    `Prepare the environment for ${title}.`,
    'Execute one focused block with distractions removed.',
    'Submit proof before the failure window closes.',
  ];

  if (level >= 2) {
    steps.splice(2, 0, 'Capture the finish state before moving to the next task.');
  }

  if (level >= 3) {
    steps.splice(1, 0, 'Name the blocker and the smallest fallback action.');
  }

  return steps;
}

async function getTargetPendingQuest(
  service: ReturnType<typeof createServiceClient>,
  userId: string,
  questId?: string,
): Promise<TargetQuestResult> {
  let query = service
    .from('quests')
    .select('id, title, xp_reward, stake')
    .eq('user_id', userId)
    .eq('status', 'pending');

  if (questId) {
    query = query.eq('id', questId);
  }

  const { data: quest, error } = await query
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();

  if (error) return { quest: null, error: jsonResponse({ error: error.message }, 400) };

  return { quest, error: null };
}
