import { corsHeaders, createServiceClient, jsonResponse, requireUser } from '../_shared/http.ts';

const validStats = new Set(['STR', 'AGI', 'VIT', 'INT', 'SNS', 'CHA']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function clampStat(value: number) {
  return Math.max(0, Math.min(100, value));
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const auth = await requireUser(req);
  if ('error' in auth) return auth.error ?? jsonResponse({ error: 'Unauthorized' }, 401);

  const body = await req.json();
  const stats = body.stats ?? {};
  if (!isRecord(stats)) {
    return jsonResponse({ error: 'Invalid stat allocation.' }, 400);
  }

  const skillKey = typeof body.skill_key === 'string' && body.skill_key.length > 0
    ? body.skill_key
    : undefined;
  const statEntries: Array<[string, number]> = [];
  let statSpend = 0;

  for (const [key, value] of Object.entries(stats)) {
    if (typeof value !== 'number' || !validStats.has(key) || !Number.isInteger(value) || value < 0) {
      return jsonResponse({ error: 'Stat allocation values must be non-negative integers.' }, 400);
    }
    statEntries.push([key, value]);
    statSpend += value;
  }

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

  const availableStatPoints = Number(profile.unallocated_stat_points ?? 0);
  const availableSkillPoints = Number(profile.unallocated_skill_points ?? 0);

  if (statSpend > availableStatPoints || skillSpend > availableSkillPoints) {
    return jsonResponse({ error: 'Allocation exceeds available points.' }, 400);
  }

  for (const [statKey, amount] of statEntries) {
    const { data: current, error: currentStatError } = await service
      .from('user_stats')
      .select('value')
      .eq('user_id', auth.user.id)
      .eq('stat_key', statKey)
      .maybeSingle();

    if (currentStatError) return jsonResponse({ error: currentStatError.message }, 400);

    const { error: statUpdateError } = await service.from('user_stats').upsert({
      user_id: auth.user.id,
      stat_key: statKey,
      value: clampStat(Number(current?.value ?? 0) + Number(amount)),
      updated_at: new Date().toISOString(),
    });

    if (statUpdateError) return jsonResponse({ error: statUpdateError.message }, 400);
  }

  if (skillKey) {
    const { data: catalogSkill, error: catalogSkillError } = await service
      .from('skill_catalog')
      .select('max_level')
      .eq('skill_key', skillKey)
      .single();

    if (catalogSkillError) return jsonResponse({ error: catalogSkillError.message }, 400);

    const { data: currentSkill, error: currentSkillError } = await service
      .from('user_skills')
      .select('level, unlocked')
      .eq('user_id', auth.user.id)
      .eq('skill_key', skillKey)
      .maybeSingle();

    if (currentSkillError) return jsonResponse({ error: currentSkillError.message }, 400);

    const maxLevel = Number(catalogSkill.max_level);
    const currentLevel = Number(currentSkill?.level ?? 0);
    const nextLevel = currentSkill?.unlocked ? currentLevel + 1 : 1;

    if (currentSkill?.unlocked && currentLevel >= maxLevel) {
      return jsonResponse({ error: `${skillKey} is already at max level.` }, 400);
    }

    if (nextLevel > maxLevel) {
      return jsonResponse({ error: `${skillKey} cannot exceed max level.` }, 400);
    }

    const { error: skillUpdateError } = await service.from('user_skills').upsert({
      user_id: auth.user.id,
      skill_key: skillKey,
      unlocked: true,
      level: nextLevel,
      updated_at: new Date().toISOString(),
    });

    if (skillUpdateError) return jsonResponse({ error: skillUpdateError.message }, 400);
  }

  const { error: profileUpdateError } = await service
    .from('profiles')
    .update({
      unallocated_stat_points: availableStatPoints - statSpend,
      unallocated_skill_points: availableSkillPoints - skillSpend,
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', auth.user.id);

  if (profileUpdateError) return jsonResponse({ error: profileUpdateError.message }, 400);

  const { error: allocationUpdateError } = await service
    .from('level_allocations')
    .update({
      completed: true,
      allocation: body,
      completed_at: new Date().toISOString(),
    })
    .eq('id', allocation.id)
    .eq('user_id', auth.user.id);

  if (allocationUpdateError) return jsonResponse({ error: allocationUpdateError.message }, 400);

  const { error: logInsertError } = await service.from('system_logs').insert({
    user_id: auth.user.id,
    log_type: 'SYS',
    text: `ALLOCATION COMPLETE. ${statSpend} stat point(s) and ${skillSpend} skill point(s) assigned.`,
    source: 'backend',
  });

  if (logInsertError) return jsonResponse({ error: logInsertError.message }, 400);

  return jsonResponse({ accepted: true, stat_points_spent: statSpend, skill_points_spent: skillSpend });
});
