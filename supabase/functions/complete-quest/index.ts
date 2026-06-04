import { corsHeaders, createServiceClient, jsonResponse, requireUser } from '../_shared/http.ts';

const mechanicsAuthorityWarning =
  'Projection only: local src/system.ts owns HP/MP/Stamina mechanics until remote stamina/title schema and transaction tests exist.';

const xpRanges: Record<string, { min: number; max: number }> = {
  easy: { min: 40, max: 70 },
  normal: { min: 80, max: 140 },
  hard: { min: 150, max: 240 },
  boss: { min: 300, max: 600 },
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

function clampXp(difficulty: string, xp: number) {
  const range = xpRanges[difficulty] ?? xpRanges.normal;
  return Math.max(range.min, Math.min(range.max, xp));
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

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const auth = await requireUser(req);
  if ('error' in auth) return auth.error ?? jsonResponse({ error: 'Unauthorized' }, 401);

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

  const proofSubmissionId = typeof body.proof_submission_id === 'string' ? body.proof_submission_id : '';
  if (!proofSubmissionId) {
    return jsonResponse({ error: 'Accepted proof is required before the quest reward can be granted.' }, 400);
  }

  const { data: proofSubmission, error: proofSubmissionError } = await service
    .from('proof_submissions')
    .select('id, ai_decision, quality')
    .eq('id', proofSubmissionId)
    .eq('quest_id', body.quest_id)
    .eq('user_id', auth.user.id)
    .single();

  if (proofSubmissionError) return jsonResponse({ error: proofSubmissionError.message }, 400);
  if (proofSubmission.ai_decision !== 'accepted') {
    return jsonResponse({ error: 'Proof must be accepted before the quest reward can be granted.' }, 400);
  }

  const { data: profile, error: profileError } = await service
    .from('profiles')
    .select('*')
    .eq('user_id', auth.user.id)
    .single();

  if (profileError) return jsonResponse({ error: profileError.message }, 400);

  const activeEffects = profile.active_effects ?? {};
  const overdriveCharges = Number(activeEffects.overdriveCharges ?? 0);
  // Local THE_PERSISTENT title grants +5% XP, but remote schema has no reliable unlocked-title state yet.
  // Local completion also spends Stamina. Remote profile rows do not have stamina/max_stamina scalars yet,
  // so this function must not pretend to be authoritative by spending MP as a substitute.
  const xpReward = Math.round(clampXp(String(quest.difficulty), Number(quest.xp_reward)) * (overdriveCharges > 0 ? 1.5 : 1));
  const nextXp = Number(profile.xp) + xpReward;
  const nextLevel = levelForXp(nextXp);
  const reward = allocationReward(Number(profile.level), nextLevel);
  const { count: pendingQuestCount, error: pendingQuestError } = await service
    .from('quests')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', auth.user.id)
    .eq('cycle_id', quest.cycle_id)
    .eq('status', 'pending')
    .neq('id', quest.id);

  if (pendingQuestError) return jsonResponse({ error: pendingQuestError.message }, 400);

  const dailyClear = (pendingQuestCount ?? 0) === 0;
  const nextCompletedCycles = Number(profile.completed_cycles) + (dailyClear ? 1 : 0);
  const nextBossStreak = Number(profile.boss_streak) + (quest.difficulty === 'boss' ? 1 : 0);
  const nextEffects = {
    ...activeEffects,
    overdriveCharges: Math.max(0, overdriveCharges - 1),
  };

  const { error: updateQuestError } = await service
    .from('quests')
    .update({
      status: 'complete',
      proof_decision: 'accepted',
      proof_quality: proofSubmission.quality ?? null,
      proof_source: 'ai',
      accepted_proof_submission_id: proofSubmission.id,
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
      rank: rankForProgress(nextLevel, nextCompletedCycles, nextBossStreak),
      hp: Math.min(1000, Number(profile.hp) + 3),
      unallocated_stat_points: Number(profile.unallocated_stat_points) + reward.statPoints,
      unallocated_skill_points: Number(profile.unallocated_skill_points) + reward.skillPoints,
      daily_streak: Number(profile.daily_streak) + (dailyClear ? 1 : 0),
      proof_streak: Number(profile.proof_streak) + 1,
      boss_streak: nextBossStreak,
      completed_cycles: nextCompletedCycles,
      active_effects: nextEffects,
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', auth.user.id);

  if (updateProfileError) return jsonResponse({ error: updateProfileError.message }, 400);

  if (reward.statPoints > 0 || reward.skillPoints > 0) {
    const { data: pendingAllocation, error: allocationQueryError } = await service
      .from('level_allocations')
      .select('*')
      .eq('user_id', auth.user.id)
      .eq('completed', false)
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (allocationQueryError) return jsonResponse({ error: allocationQueryError.message }, 400);

    if (pendingAllocation) {
      const { error: allocationUpdateError } = await service
        .from('level_allocations')
        .update({
          level: nextLevel,
          stat_points: Number(pendingAllocation.stat_points) + reward.statPoints,
          skill_points: Number(pendingAllocation.skill_points) + reward.skillPoints,
        })
        .eq('id', pendingAllocation.id)
        .eq('user_id', auth.user.id);

      if (allocationUpdateError) return jsonResponse({ error: allocationUpdateError.message }, 400);
    } else {
      const { error: allocationInsertError } = await service.from('level_allocations').insert({
        user_id: auth.user.id,
        level: nextLevel,
        stat_points: reward.statPoints,
        skill_points: reward.skillPoints,
      });

      if (allocationInsertError) return jsonResponse({ error: allocationInsertError.message }, 400);
    }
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

  return jsonResponse({
    quest_id: quest.id,
    xp_reward: xpReward,
    level: nextLevel,
    allocation: reward,
    daily_clear: dailyClear,
    mechanics_authority: 'local',
    warning: mechanicsAuthorityWarning,
  });
});
