import { corsHeaders, createServiceClient, jsonResponse, requireUser } from '../_shared/http.ts';

const mechanicsAuthorityWarning =
  'Projection only: local src/system.ts owns HP/MP/Stamina mechanics until remote stamina/title schema and transaction tests exist.';

const difficultyPenaltyRatio: Record<string, number> = {
  easy: 0.25,
  normal: 0.4,
  hard: 0.55,
  boss: 0.7,
};

const rankMilestones = [
  { rank: 'S', level: 50, completedCycles: 180, bossStreak: 12 },
  { rank: 'A', level: 35, completedCycles: 100, bossStreak: 8 },
  { rank: 'B', level: 22, completedCycles: 55, bossStreak: 5 },
  { rank: 'C', level: 12, completedCycles: 25, bossStreak: 3 },
  { rank: 'D', level: 5, completedCycles: 7, bossStreak: 1 },
  { rank: 'E', level: 1, completedCycles: 0, bossStreak: 0 },
];

function levelForXp(xp: number) {
  const safeXp = Math.max(0, Math.floor(xp));
  let level = 1;

  while (safeXp >= levelXpThreshold(level + 1)) {
    level += 1;
  }

  return level;
}

function levelXpThreshold(level: number) {
  const stepsBeyondLevelOne = Math.max(0, level - 1);
  return Math.floor((stepsBeyondLevelOne * (stepsBeyondLevelOne + 5)) / 2) * 100;
}

function rankForProgress(level: number, completedCycles: number, bossStreak: number) {
  return rankMilestones.find((threshold) =>
    level >= threshold.level &&
    completedCycles >= threshold.completedCycles &&
    bossStreak >= threshold.bossStreak
  )?.rank ?? 'E';
}

function calculateQuestPenalty(quest: Record<string, unknown>, vitality: number) {
  const ratio = difficultyPenaltyRatio[String(quest.difficulty)] ?? difficultyPenaltyRatio.normal;
  const vitalityResistance = Math.max(0.75, 1 - vitality / 500);
  return Math.ceil(Number(quest.xp_reward ?? 0) * ratio * vitalityResistance);
}

function calculateStatLoss(quest: Record<string, unknown>, vitality: number) {
  const stake = Math.max(1, Number(quest.stake ?? 1));
  const resistance = Math.max(0, Math.floor(vitality / 25));
  return Math.max(1, stake - resistance);
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const auth = await requireUser(req);
  if ('error' in auth) return auth.error ?? jsonResponse({ error: 'Unauthorized' }, 401);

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
    .lte('due_at', new Date().toISOString())
    .order('due_at', { ascending: true })
    .order('created_at', { ascending: true });

  if (questError) return jsonResponse({ error: questError.message }, 400);
  if (!quests?.length) return jsonResponse({ failed_count: 0, xp_lost: 0 });

  const { data: stats, error: statsError } = await service
    .from('user_stats')
    .select('stat_key, value')
    .eq('user_id', auth.user.id);

  if (statsError) return jsonResponse({ error: statsError.message }, 400);

  const statValues = new Map<string, number>(
    (stats ?? []).map((stat) => [String(stat.stat_key), Number(stat.value ?? 0)]),
  );
  const vitality = statValues.get('VIT') ?? 0;
  const activeEffects = profile.active_effects ?? {};
  const currentShieldCharges = Math.max(0, Number(activeEffects.shieldCharges ?? 0));
  const shieldedCount = Math.min(currentShieldCharges, quests.length);
  const unshieldedQuests = quests.slice(shieldedCount);
  const questIds = quests.map((quest) => quest.id);
  const failedBossQuest = quests.some((quest) => quest.difficulty === 'boss');
  const xpLoss = unshieldedQuests.reduce((sum, quest) => sum + calculateQuestPenalty(quest, vitality), 0);
  const nextXp = Math.max(0, Number(profile.xp) - xpLoss);
  const nextLevel = levelForXp(nextXp);
  const nextBossStreak = failedBossQuest ? 0 : Number(profile.boss_streak ?? 0);
  const statLosses = new Map<string, number>();

  for (const quest of unshieldedQuests) {
    const statKey = String(quest.stat_key);
    statLosses.set(statKey, (statLosses.get(statKey) ?? 0) + calculateStatLoss(quest, vitality));
  }

  const { error: updateQuestError } = await service
    .from('quests')
    .update({
      status: 'failed',
      proof_decision: 'rejected',
      failed_at: new Date().toISOString(),
    })
    .eq('user_id', auth.user.id)
    .eq('status', 'pending')
    .lte('due_at', new Date().toISOString())
    .in('id', questIds);

  if (updateQuestError) return jsonResponse({ error: updateQuestError.message }, 400);

  for (const [statKey, loss] of statLosses) {
    const nextValue = Math.max(0, (statValues.get(statKey) ?? 0) - loss);
    const { error: statUpdateError } = await service
      .from('user_stats')
      .upsert({
        user_id: auth.user.id,
        stat_key: statKey,
        value: nextValue,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'user_id,stat_key' });

    if (statUpdateError) return jsonResponse({ error: statUpdateError.message }, 400);
  }

  const { error: updateProfileError } = await service
    .from('profiles')
    .update({
      xp: nextXp,
      level: nextLevel,
      rank: rankForProgress(nextLevel, Number(profile.completed_cycles ?? 0), nextBossStreak),
      hp: unshieldedQuests.length > 0 ? Math.max(1, Number(profile.hp) - unshieldedQuests.length * 8) : Number(profile.hp),
      // Local reset spends Stamina only for unshielded failed quests. Remote profile rows do not have
      // stamina/max_stamina scalars yet, so this function must not spend MP as a stale substitute.
      daily_streak: 0,
      proof_streak: 0,
      boss_streak: nextBossStreak,
      failed_quest_count: Number(profile.failed_quest_count ?? 0) + quests.length,
      active_effects: {
        ...activeEffects,
        shieldCharges: Math.max(0, currentShieldCharges - quests.length),
      },
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', auth.user.id);

  if (updateProfileError) return jsonResponse({ error: updateProfileError.message }, 400);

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

  return jsonResponse({
    failed_count: quests.length,
    unshielded_count: unshieldedQuests.length,
    xp_lost: xpLoss,
    mechanics_authority: 'local',
    warning: mechanicsAuthorityWarning,
  });
});
