import { corsHeaders, createServiceClient, jsonResponse, requireUser } from '../_shared/http.ts';

const validStats = new Set(['STR', 'AGI', 'VIT', 'INT', 'SNS', 'CHA']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function clampStat(value: number) {
  return Math.max(0, Math.min(100, value));
}

function getRequestedSkillKeys(body: Record<string, unknown>) {
  if ('skill_keys' in body) {
    if (!Array.isArray(body.skill_keys)) {
      return { skillKeys: [], error: 'skill_keys must be an array.' };
    }

    const skillKeys: string[] = [];

    for (const value of body.skill_keys) {
      if (typeof value !== 'string' || value.length === 0) {
        return { skillKeys: [], error: 'Skill keys must be non-empty strings.' };
      }

      skillKeys.push(value);
    }

    if (new Set(skillKeys).size !== skillKeys.length) {
      return { skillKeys: [], error: 'Duplicate skill keys are not allowed.' };
    }

    return { skillKeys, error: null };
  }

  if (typeof body.skill_key === 'string' && body.skill_key.length > 0) {
    return { skillKeys: [body.skill_key], error: null };
  }

  return { skillKeys: [], error: null };
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const auth = await requireUser(req);
  if ('error' in auth) return auth.error ?? jsonResponse({ error: 'Unauthorized' }, 401);

  const body = await req.json();
  if (!isRecord(body)) {
    return jsonResponse({ error: 'Invalid allocation request.' }, 400);
  }

  const stats = body.stats ?? {};
  if (!isRecord(stats)) {
    return jsonResponse({ error: 'Invalid stat allocation.' }, 400);
  }

  const { skillKeys, error: skillKeysError } = getRequestedSkillKeys(body);
  if (skillKeysError) {
    return jsonResponse({ error: skillKeysError }, 400);
  }

  const statEntries: Array<[string, number]> = [];
  let statSpend = 0;

  for (const [key, value] of Object.entries(stats)) {
    if (typeof value !== 'number' || !validStats.has(key) || !Number.isInteger(value) || value < 0) {
      return jsonResponse({ error: 'Stat allocation values must be non-negative integers.' }, 400);
    }
    statEntries.push([key, value]);
    statSpend += value;
  }

  const skillSpend = skillKeys.length;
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
  const pendingStatPoints = Number(allocation.stat_points ?? 0);
  const pendingSkillPoints = Number(allocation.skill_points ?? 0);

  if (statSpend !== pendingStatPoints || skillSpend !== pendingSkillPoints) {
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

  const now = new Date().toISOString();
  const statUpdates: Array<{
    user_id: string;
    stat_key: string;
    value: number;
    updated_at: string;
  }> = [];

  if (statEntries.length > 0) {
    const { data: currentStats, error: currentStatsError } = await service
      .from('user_stats')
      .select('stat_key, value')
      .eq('user_id', auth.user.id)
      .in('stat_key', statEntries.map(([statKey]) => statKey));

    if (currentStatsError) return jsonResponse({ error: currentStatsError.message }, 400);

    const currentStatByKey = new Map(
      (currentStats ?? []).map((stat) => [stat.stat_key, Number(stat.value ?? 0)]),
    );

    for (const [statKey, amount] of statEntries) {
      statUpdates.push({
        user_id: auth.user.id,
        stat_key: statKey,
        value: clampStat(Number(currentStatByKey.get(statKey) ?? 0) + Number(amount)),
        updated_at: now,
      });
    }
  }

  const skillUpdates: Array<{
    user_id: string;
    skill_key: string;
    unlocked: boolean;
    level: number;
    updated_at: string;
  }> = [];

  if (skillKeys.length > 0) {
    const { data: catalogSkills, error: catalogSkillsError } = await service
      .from('skill_catalog')
      .select('skill_key, max_level');

    if (catalogSkillsError) return jsonResponse({ error: catalogSkillsError.message }, 400);

    const catalogSkillByKey = new Map(
      (catalogSkills ?? []).map((skill) => [skill.skill_key, Number(skill.max_level)]),
    );
    const invalidSkillKey = skillKeys.find((skillKey) => !catalogSkillByKey.has(skillKey));

    if (invalidSkillKey) {
      return jsonResponse({ error: `${invalidSkillKey} is not a valid skill.` }, 400);
    }

    const { data: currentSkills, error: currentSkillsError } = await service
      .from('user_skills')
      .select('skill_key, level, unlocked')
      .eq('user_id', auth.user.id)
      .in('skill_key', skillKeys);

    if (currentSkillsError) return jsonResponse({ error: currentSkillsError.message }, 400);

    const currentSkillByKey = new Map((currentSkills ?? []).map((skill) => [skill.skill_key, skill]));

    for (const skillKey of skillKeys) {
      const maxLevel = Number(catalogSkillByKey.get(skillKey));
      const currentSkill = currentSkillByKey.get(skillKey);
      const currentLevel = Number(currentSkill?.level ?? 0);
      const nextLevel = currentSkill?.unlocked ? currentLevel + 1 : 1;

      if (currentSkill?.unlocked && currentLevel >= maxLevel) {
        return jsonResponse({ error: `${skillKey} is already at max level.` }, 400);
      }

      if (nextLevel > maxLevel) {
        return jsonResponse({ error: `${skillKey} cannot exceed max level.` }, 400);
      }

      skillUpdates.push({
        user_id: auth.user.id,
        skill_key: skillKey,
        unlocked: true,
        level: nextLevel,
        updated_at: now,
      });
    }
  }

  if (statUpdates.length > 0) {
    const { error: statUpdateError } = await service.from('user_stats').upsert(statUpdates);
    if (statUpdateError) return jsonResponse({ error: statUpdateError.message }, 400);
  }

  if (skillUpdates.length > 0) {
    const { error: skillUpdateError } = await service.from('user_skills').upsert(skillUpdates);
    if (skillUpdateError) return jsonResponse({ error: skillUpdateError.message }, 400);
  }

  const { error: profileUpdateError } = await service
    .from('profiles')
    .update({
      unallocated_stat_points: availableStatPoints - statSpend,
      unallocated_skill_points: availableSkillPoints - skillSpend,
      updated_at: now,
    })
    .eq('user_id', auth.user.id);

  if (profileUpdateError) return jsonResponse({ error: profileUpdateError.message }, 400);

  const { error: allocationUpdateError } = await service
    .from('level_allocations')
    .update({
      completed: true,
      allocation: {
        ...body,
        skill_keys: skillKeys,
      },
      completed_at: now,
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
