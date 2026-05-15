import { corsHeaders, createServiceClient, jsonResponse, requireUser } from '../_shared/http.ts';

function levelForXp(xp: number) {
  return Math.floor(xp / 200) + 1;
}

function allocationReward(previousLevel: number, nextLevel: number) {
  let statPoints = 0;
  let skillPoints = 0;

  for (let level = previousLevel + 1; level <= nextLevel; level += 1) {
    statPoints += 3;
    if (level % 3 === 0) skillPoints += 1;
  }

  return { statPoints, skillPoints };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const auth = await requireUser(req);
  if ('error' in auth) return auth.error;

  const body = await req.json();
  const service = createServiceClient();

  const { data: quest, error: questError } = await service
    .from('quests')
    .select('*')
    .eq('id', body.quest_id)
    .eq('user_id', auth.user.id)
    .eq('status', 'pending')
    .single();

  if (questError) return jsonResponse({ error: questError.message }, 400);

  const { data: profile, error: profileError } = await service
    .from('profiles')
    .select('*')
    .eq('user_id', auth.user.id)
    .single();

  if (profileError) return jsonResponse({ error: profileError.message }, 400);

  const activeEffects = profile.active_effects ?? {};
  const overdriveCharges = Number(activeEffects.overdriveCharges ?? 0);
  const xpReward = Math.round(Number(quest.xp_reward) * (overdriveCharges > 0 ? 1.5 : 1));
  const nextXp = Number(profile.xp) + xpReward;
  const nextLevel = levelForXp(nextXp);
  const reward = allocationReward(Number(profile.level), nextLevel);
  const nextEffects = {
    ...activeEffects,
    overdriveCharges: Math.max(0, overdriveCharges - 1),
  };

  const { error: updateQuestError } = await service
    .from('quests')
    .update({
      status: 'complete',
      proof_decision: 'accepted',
      completed_at: new Date().toISOString(),
    })
    .eq('id', quest.id)
    .eq('user_id', auth.user.id);

  if (updateQuestError) return jsonResponse({ error: updateQuestError.message }, 400);

  const { error: updateProfileError } = await service
    .from('profiles')
    .update({
      xp: nextXp,
      level: nextLevel,
      mp: Math.max(0, Number(profile.mp) - 4),
      unallocated_stat_points: Number(profile.unallocated_stat_points) + reward.statPoints,
      unallocated_skill_points: Number(profile.unallocated_skill_points) + reward.skillPoints,
      proof_streak: Number(profile.proof_streak) + 1,
      active_effects: nextEffects,
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', auth.user.id);

  if (updateProfileError) return jsonResponse({ error: updateProfileError.message }, 400);

  if (reward.statPoints > 0 || reward.skillPoints > 0) {
    await service.from('level_allocations').insert({
      user_id: auth.user.id,
      level: nextLevel,
      stat_points: reward.statPoints,
      skill_points: reward.skillPoints,
    });
  }

  await service.from('system_logs').insert([
    {
      user_id: auth.user.id,
      log_type: 'ACK',
      text: `${quest.title} complete. +${xpReward} XP.`,
      source: 'backend',
    },
    {
      user_id: auth.user.id,
      log_type: 'AI',
      text: 'RESULT ACCEPTED. Growth recorded. Continue until resistance becomes baseline.',
      source: 'backend',
    },
  ]);

  return jsonResponse({ quest_id: quest.id, xp_reward: xpReward, level: nextLevel, allocation: reward });
});
