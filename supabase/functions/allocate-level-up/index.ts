import { corsHeaders, createServiceClient, jsonResponse, requireUser } from '../_shared/http.ts';

const validStats = new Set(['STR', 'AGI', 'VIT', 'INT', 'SNS', 'CHA']);

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const auth = await requireUser(req);
  if ('error' in auth) return auth.error;

  const body = await req.json();
  const stats = body.stats ?? {};
  const skillKey = body.skill_key as string | undefined;
  const statEntries = Object.entries(stats) as Array<[string, number]>;
  const statSpend = statEntries.reduce((sum, [key, value]) => {
    if (!validStats.has(key) || !Number.isInteger(value) || value < 0) {
      throw new Error('Invalid stat allocation.');
    }
    return sum + value;
  }, 0);
  const skillSpend = skillKey ? 1 : 0;
  const service = createServiceClient();

  const { data: allocation, error: allocationError } = await service
    .from('level_allocations')
    .select('*')
    .eq('user_id', auth.user.id)
    .eq('completed', false)
    .order('created_at', { ascending: true })
    .limit(1)
    .single();

  if (allocationError) return jsonResponse({ error: allocationError.message }, 400);
  if (statSpend !== allocation.stat_points || skillSpend !== allocation.skill_points) {
    return jsonResponse({ error: 'Allocation must spend the exact pending point totals.' }, 400);
  }

  const { data: profile, error: profileError } = await service
    .from('profiles')
    .select('*')
    .eq('user_id', auth.user.id)
    .single();

  if (profileError) return jsonResponse({ error: profileError.message }, 400);

  for (const [statKey, amount] of statEntries) {
    const { data: current } = await service
      .from('user_stats')
      .select('value')
      .eq('user_id', auth.user.id)
      .eq('stat_key', statKey)
      .single();

    await service.from('user_stats').upsert({
      user_id: auth.user.id,
      stat_key: statKey,
      value: Math.max(0, Math.min(100, Number(current?.value ?? 0) + amount)),
      updated_at: new Date().toISOString(),
    });
  }

  if (skillKey) {
    const { data: currentSkill } = await service
      .from('user_skills')
      .select('level, unlocked')
      .eq('user_id', auth.user.id)
      .eq('skill_key', skillKey)
      .single();

    await service.from('user_skills').upsert({
      user_id: auth.user.id,
      skill_key: skillKey,
      unlocked: true,
      level: currentSkill?.unlocked ? Number(currentSkill.level) + 1 : 1,
      updated_at: new Date().toISOString(),
    });
  }

  await service
    .from('profiles')
    .update({
      unallocated_stat_points: Number(profile.unallocated_stat_points) - statSpend,
      unallocated_skill_points: Number(profile.unallocated_skill_points) - skillSpend,
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', auth.user.id);

  await service
    .from('level_allocations')
    .update({
      completed: true,
      allocation: body,
      completed_at: new Date().toISOString(),
    })
    .eq('id', allocation.id)
    .eq('user_id', auth.user.id);

  await service.from('system_logs').insert({
    user_id: auth.user.id,
    log_type: 'SYS',
    text: `ALLOCATION COMPLETE. ${statSpend} stat point(s) and ${skillSpend} skill point(s) assigned.`,
    source: 'backend',
  });

  return jsonResponse({ accepted: true, stat_points_spent: statSpend, skill_points_spent: skillSpend });
});
