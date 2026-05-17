import { corsHeaders, createServiceClient, jsonResponse, requireUser } from '../_shared/http.ts';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const auth = await requireUser(req);
  if ('error' in auth) return auth.error;

  const service = createServiceClient();
  const { data: profile, error: profileError } = await service
    .from('profiles')
    .select('*')
    .eq('user_id', auth.user.id)
    .single();

  if (profileError) return jsonResponse({ error: profileError.message }, 400);

  const { data: quests, error: questError } = await service
    .from('quests')
    .select('*')
    .eq('user_id', auth.user.id)
    .eq('status', 'pending')
    .lte('due_at', new Date().toISOString());

  if (questError) return jsonResponse({ error: questError.message }, 400);
  if (!quests?.length) return jsonResponse({ failed_count: 0, xp_lost: 0 });

  const activeEffects = profile.active_effects ?? {};
  let shieldCharges = Number(activeEffects.shieldCharges ?? 0);
  let xpLoss = 0;

  for (const quest of quests) {
    if (shieldCharges > 0) {
      shieldCharges -= 1;
      continue;
    }
    xpLoss += Math.ceil(Number(quest.xp_reward) * 0.4);
  }

  await service
    .from('quests')
    .update({
      status: 'failed',
      proof_decision: 'rejected',
      failed_at: new Date().toISOString(),
    })
    .eq('user_id', auth.user.id)
    .in('id', quests.map((quest) => quest.id));

  await service
    .from('profiles')
    .update({
      xp: Math.max(0, Number(profile.xp) - xpLoss),
      daily_streak: 0,
      proof_streak: 0,
      failed_quest_count: Number(profile.failed_quest_count) + quests.length,
      active_effects: { ...activeEffects, shieldCharges },
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', auth.user.id);

  await service.from('system_logs').insert([
    {
      user_id: auth.user.id,
      log_type: 'ERR',
      text: `DAILY RESET CONSEQUENCE: ${quests.length} unfinished quest(s) failed. -${xpLoss} XP.`,
      source: 'backend',
    },
    {
      user_id: auth.user.id,
      log_type: 'AI',
      text: 'Daily cycle closed. Penalties have been applied.',
      source: 'backend',
    },
  ]);

  return jsonResponse({ failed_count: quests.length, xp_lost: xpLoss });
});
