import {
  AllocationInput,
  BossGateFlavor,
  GameState,
  GeneratedQuestInput,
  Profile,
  QuestProofPolicy,
  SkillKey,
  SystemDirective,
  SystemEventType,
  SystemEvolutionFlavor,
  SystemProtocol,
  SystemRewardFlavor,
  createSystemProtocol,
  defaultStats,
  normalizeProfile,
  skillCatalog,
} from './system';
import { canBackupCloudState } from './cloudState';
import { requireSupabase } from './supabase';

type EdgeFunctionResult<T> = {
  data: T | null;
  error: string | null;
};

export type GeneratedQuestResponse = {
  quests: GeneratedQuestInput[];
  system_log: string;
  ai_provider?: string;
  ai_model?: string;
};

export type GeneratedSystemProtocolResponse = {
  protocol: SystemProtocol;
  system_log: string;
  ai_provider?: string;
  ai_model?: string;
};

export type GeneratedSystemDirectiveResponse = {
  directive: SystemDirective;
  system_log: string;
  ai_provider?: string;
  ai_model?: string;
};

export type GeneratedRewardFlavorResponse = {
  flavor: SystemRewardFlavor;
  system_log: string;
  ai_provider?: string;
  ai_model?: string;
};

export type GeneratedSystemEvolutionResponse = {
  evolution: SystemEvolutionFlavor;
  system_log: string;
  ai_provider?: string;
  ai_model?: string;
};

export type GeneratedBossGateResponse = {
  boss_gate: BossGateFlavor;
  system_log: string;
  ai_provider?: string;
  ai_model?: string;
};

export type AiAllowedUser = {
  email: string;
  role: 'developer' | 'admin' | 'tester';
  created_at?: string;
  updated_at?: string;
};

export type AiAllowlistResponse = {
  users: AiAllowedUser[];
};

async function getFunctionErrorMessage(error: unknown) {
  const maybeContext = error as { message?: string; context?: Response };

  if (maybeContext.context instanceof Response) {
    try {
      const payload = await maybeContext.context.clone().json();
      if (typeof payload?.error === 'string') {
        return payload.error;
      }
    } catch {
      try {
        const text = await maybeContext.context.clone().text();
        if (text) return text;
      } catch {
        // Fall back to the SDK message below.
      }
    }
  }

  return maybeContext.message ?? 'Edge Function request failed.';
}

async function invokeFunction<T>(name: string, body?: unknown): Promise<EdgeFunctionResult<T>> {
  const client = requireSupabase();
  const { data, error } = await client.functions.invoke<T>(name, {
    body: body as Record<string, unknown> | undefined,
  });

  if (error) {
    return { data: null, error: await getFunctionErrorMessage(error) };
  }

  return { data: data ?? null, error: null };
}

export async function signInWithEmail(email: string, password: string) {
  const client = requireSupabase();
  return client.auth.signInWithPassword({ email, password });
}

export async function signUpWithEmail(email: string, password: string) {
  const client = requireSupabase();
  return client.auth.signUp({ email, password });
}

export async function signOut() {
  const client = requireSupabase();
  return client.auth.signOut();
}

export async function saveProfile(profile: Profile) {
  const client = requireSupabase();
  const normalizedProfile = normalizeProfile(profile);
  const { data: userData, error: userError } = await client.auth.getUser();

  if (userError || !userData.user) {
    return { error: userError?.message ?? 'Not signed in.' };
  }

  const { error } = await upsertProfileRow(userData.user.id, normalizedProfile);

  if (error) {
    return { error: error.message };
  }

  const { error: statsError } = await client.from('user_stats').upsert(
    defaultStats.map((stat) => ({
      user_id: userData.user.id,
      stat_key: stat.key,
      value: stat.value,
    })),
    { onConflict: 'user_id,stat_key', ignoreDuplicates: true },
  );

  if (statsError) {
    return { error: statsError.message };
  }

  const { error: skillsError } = await client.from('user_skills').upsert(
    skillCatalog.map((skill) => ({
      user_id: userData.user.id,
      skill_key: skill.key,
      level: skill.level,
      unlocked: skill.unlocked,
      cooldown_until: skill.cooldownUntil,
    })),
    { onConflict: 'user_id,skill_key', ignoreDuplicates: true },
  );

  return { error: skillsError?.message ?? null };
}

export function generateDailyQuests(payload?: unknown) {
  return invokeFunction<GeneratedQuestResponse>('generate-daily-quests', payload ? { payload } : undefined);
}

export function generateSystemProtocol() {
  return invokeFunction<GeneratedSystemProtocolResponse>('generate-system-protocol');
}

export function generateSystemDirective(eventType: SystemEventType, payload?: unknown) {
  return invokeFunction<GeneratedSystemDirectiveResponse>('generate-system-directive', {
    event_type: eventType,
    payload,
  });
}

export function generateRewardFlavor(input: {
  kind: 'title' | 'skill';
  key: string;
  trigger: string;
  fallback: {
    name: string;
    icon?: string;
    desc: string;
    effect?: string;
  };
  payload?: unknown;
}) {
  return invokeFunction<GeneratedRewardFlavorResponse>('generate-reward-flavor', input);
}

export function generateSystemEvolution(input: {
  kind: 'class' | 'skill';
  key: string;
  trigger: string;
  fallback: {
    name: string;
    icon?: string;
    desc: string;
    effect?: string;
    branch?: string;
  };
  payload?: unknown;
}) {
  return invokeFunction<GeneratedSystemEvolutionResponse>('generate-system-evolution', input);
}

export function generateBossGate(input: {
  key: string;
  trigger: string;
  fallback: {
    title: string;
    description: string;
    verify: string;
    reasoning: string;
  };
  payload?: unknown;
}) {
  return invokeFunction<GeneratedBossGateResponse>('generate-boss-gate', input);
}

export function reviewProof(input: {
  quest_id: string;
  note: string;
  photo_path?: string;
  photo_metadata?: unknown;
  evidence_items?: unknown;
  timer_seconds?: number;
  client_proof_rules?: unknown;
  quest?: {
    id: string;
    title: string;
    description: string;
    stat_key: string;
    difficulty: string;
    stake?: number;
    verification_requirements: string[];
    proof_policy?: QuestProofPolicy;
  };
  payload?: unknown;
}) {
  return invokeFunction('review-proof', input);
}

export function systemChat(message: string, intent = 'coach', payload?: unknown) {
  return invokeFunction('system-chat', { message, intent, payload });
}

export function manageAiAllowlist(input: {
  action: 'list' | 'add' | 'remove';
  email?: string;
  role?: AiAllowedUser['role'];
}) {
  return invokeFunction<AiAllowlistResponse>('admin-ai-allowlist', input);
}

export function completeRemoteQuest(questId: string, proofSubmissionId?: string) {
  return invokeFunction('complete-quest', { quest_id: questId, proof_submission_id: proofSubmissionId });
}

export function allocateRemoteLevelUp(allocation: AllocationInput) {
  const skillKeys = allocation.skillKeys ?? (allocation.skillKey ? [allocation.skillKey] : []);

  return invokeFunction('allocate-level-up', {
    stats: allocation.stats,
    skill_keys: skillKeys,
  });
}

export function useRemoteSkill(skillKey: SkillKey, questId?: string) {
  return invokeFunction('use-skill', {
    skill_key: skillKey,
    quest_id: questId,
  });
}

export function runRemoteDailyReset() {
  return invokeFunction('run-daily-reset');
}

export async function requestPasswordReset(email: string) {
  const client = requireSupabase();
  return client.auth.resetPasswordForEmail(email);
}

export async function resendConfirmation(email: string) {
  const client = requireSupabase();
  return client.auth.resend({ type: 'signup', email });
}

export async function updateProfile(profile: Profile) {
  const client = requireSupabase();
  const normalizedProfile = normalizeProfile(profile);
  const { data: userData, error: userError } = await client.auth.getUser();

  if (userError || !userData.user) {
    return { error: userError?.message ?? 'Not signed in.' };
  }

  const { error } = await upsertProfileRow(userData.user.id, normalizedProfile);

  return { error: error?.message ?? null };
}

export async function backupLocalState(state: GameState) {
  if (!canBackupCloudState(state)) {
    return { error: 'Local state is empty. Start or restore a profile before backing up.' };
  }

  const client = requireSupabase();
  const { data: userData, error: userError } = await client.auth.getUser();

  if (userError || !userData.user) {
    return { error: userError?.message ?? 'Not signed in.' };
  }

  const profile = normalizeProfile(state.profile ?? {});
  const { error: profileError } = await upsertProfileRow(userData.user.id, profile);

  if (profileError) {
    return { error: profileError.message };
  }

  const uploadedAt = new Date().toISOString();
  const { error } = await client
    .from('profiles')
    .update({
      display_name: profile.name,
      focus: profile.focus,
      goals: profile.goals,
      system_persona: profile.systemPersona,
      baseline: profile.baseline,
      pressure_level: profile.pressureLevel,
      daily_minutes: profile.dailyMinutes,
      proof_style: profile.proofStyle,
      system_protocol: state.systemProtocol,
      daily_reset_hour: state.dailyResetHour,
      level: state.level,
      rank: state.rank,
      xp: state.xp,
      hp: state.hp,
      mp: state.mp,
      unallocated_stat_points: state.unallocatedStatPoints,
      unallocated_skill_points: state.unallocatedSkillPoints,
      daily_streak: state.dailyStreak,
      proof_streak: state.proofStreak,
      boss_streak: state.bossStreak,
      completed_cycles: state.completedCycles,
      failed_quest_count: state.failedQuestCount,
      respec_credits: state.respecCredits,
      active_effects: state.activeEffects,
      equipped_title_key: state.equippedTitleKey,
      system_state: state,
      system_state_uploaded_at: uploadedAt,
      updated_at: uploadedAt,
    })
    .eq('user_id', userData.user.id);

  if (error) {
    return { error: error.message };
  }

  const { error: statsError } = await client.from('user_stats').upsert(
    state.stats.map((stat) => ({
      user_id: userData.user.id,
      stat_key: stat.key,
      value: stat.value,
      updated_at: uploadedAt,
    })),
    { onConflict: 'user_id,stat_key' },
  );

  if (statsError) {
    return { error: statsError.message };
  }

  const knownSkillKeys = new Set(skillCatalog.map((skill) => skill.key));
  const { error: skillsError } = await client.from('user_skills').upsert(
    state.skills
      .filter((skill) => knownSkillKeys.has(skill.key))
      .map((skill) => ({
        user_id: userData.user.id,
        skill_key: skill.key,
        level: skill.level,
        unlocked: skill.unlocked,
        cooldown_until: skill.cooldownUntil ? new Date(skill.cooldownUntil).toISOString() : null,
        updated_at: uploadedAt,
      })),
    { onConflict: 'user_id,skill_key' },
  );

  if (skillsError) {
    return { error: skillsError.message };
  }

  if (state.titles.length > 0) {
    const { error: titlesError } = await client.from('user_titles').upsert(
      state.titles.map((title) => ({
        user_id: userData.user.id,
        title_key: title.key,
        name: title.name,
        icon: title.icon ?? null,
        unlocked: title.unlocked,
        description: title.desc,
        effect: title.effect,
        effect_type: title.effectType ?? 'identity',
        origin: title.origin ?? 'core',
        equipped: title.key === state.equippedTitleKey,
        updated_at: uploadedAt,
      })),
      { onConflict: 'user_id,title_key' },
    );

    if (titlesError) {
      return { error: titlesError.message };
    }
  }

  const { error: memoryError } = await client.from('ai_memories').upsert({
    user_id: userData.user.id,
    best_completion_hour: state.aiMemory.bestCompletionHour,
    repeated_failures: state.aiMemory.repeatedFailures,
    preferred_quest_stats: state.aiMemory.preferredQuestStats,
    proof_quality_trend: state.aiMemory.proofQualityTrend,
    strongest_stat: state.aiMemory.strongestStat,
    weakest_stat: state.aiMemory.weakestStat,
    blockers: state.aiMemory.blockers,
    updated_at: uploadedAt,
  });

  if (memoryError) {
    return { error: memoryError.message };
  }

  const projectionError = await syncQuestProjection(userData.user.id, state, uploadedAt);

  return { error: projectionError };
}

async function syncQuestProjection(userId: string, state: GameState, uploadedAt: string) {
  const client = requireSupabase();
  const cycleIds = new Set<string>();

  for (const quest of state.quests.filter((item) => isRemoteQuestId(item.id))) {
    const reviewedAt = quest.proofReviewedAt ? new Date(quest.proofReviewedAt).toISOString() : uploadedAt;
    const { data, error } = await client
      .from('quests')
      .update({
        status: quest.status,
        proof_decision: quest.proofDecision,
        proof_quality: quest.proofQuality ?? null,
        proof_source: quest.proofSource ?? null,
        accepted_proof_submission_id: quest.proofSubmissionId ?? null,
        proof_attempt_count: quest.proofAttemptCount ?? null,
        completed_at: quest.status === 'complete' ? reviewedAt : null,
        failed_at: quest.status === 'failed' ? reviewedAt : null,
      })
      .eq('id', quest.id)
      .eq('user_id', userId)
      .select('cycle_id')
      .maybeSingle();

    if (error) {
      return error.message;
    }

    if (data?.cycle_id) {
      cycleIds.add(String(data.cycle_id));
    }
  }

  for (const cycleId of cycleIds) {
    const { count, error: countError } = await client
      .from('quests')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('cycle_id', cycleId)
      .eq('status', 'pending');

    if (countError) {
      return countError.message;
    }

    const closed = (count ?? 0) === 0;
    const { error } = await client
      .from('quest_cycles')
      .update({
        status: closed ? 'closed' : 'active',
        closed_at: closed ? uploadedAt : null,
      })
      .eq('id', cycleId)
      .eq('user_id', userId);

    if (error) {
      return error.message;
    }
  }

  const staleCycleQuery = client
    .from('quest_cycles')
    .update({ status: 'closed', closed_at: uploadedAt })
    .eq('user_id', userId)
    .eq('status', 'active')
    .lt('reset_at', uploadedAt);

  const { error: staleCycleError } = cycleIds.size > 0
    ? await staleCycleQuery.not('id', 'in', `(${Array.from(cycleIds).join(',')})`)
    : await staleCycleQuery;

  if (staleCycleError) {
    return staleCycleError.message;
  }

  return null;
}

function isRemoteQuestId(id: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
}

export async function loadCloudState(): Promise<{ state: GameState | null; uploadedAt: string | null; error: string | null }> {
  const client = requireSupabase();
  const { data: userData, error: userError } = await client.auth.getUser();

  if (userError || !userData.user) {
    return { state: null, uploadedAt: null, error: userError?.message ?? 'Not signed in.' };
  }

  const { data, error } = await client
    .from('profiles')
    .select('system_state, system_state_uploaded_at')
    .eq('user_id', userData.user.id)
    .maybeSingle();

  if (error) {
    return { state: null, uploadedAt: null, error: error.message };
  }

  const state = data?.system_state && typeof data.system_state === 'object'
    ? data.system_state as GameState
    : null;

  return {
    state,
    uploadedAt: data?.system_state_uploaded_at ?? null,
    error: null,
  };
}

export async function uploadProofPhoto(localUri: string, questId: string, evidenceId?: string) {
  const client = requireSupabase();
  const { data: userData, error: userError } = await client.auth.getUser();

  if (userError || !userData.user) {
    return { path: null, error: userError?.message ?? 'Not signed in.' };
  }

  const ext = localUri.split('.').pop()?.split('?')[0] ?? 'jpg';
  const contentType = getImageContentType(ext);
  const safeEvidenceId = typeof evidenceId === 'string'
    ? evidenceId.replace(/[^A-Za-z0-9._-]/g, '').slice(0, 64)
    : Date.now().toString();
  const uniqueEvidenceId = safeEvidenceId || Date.now().toString();
  const path = `${userData.user.id}/${questId}-${uniqueEvidenceId}.${ext}`;
  const response = await fetch(localUri);
  const arrayBuffer = await response.arrayBuffer();

  const { error } = await client.storage.from('quest-proof').upload(path, arrayBuffer, {
    contentType: response.headers.get('content-type') ?? contentType,
    upsert: false,
  });

  if (error) {
    return { path: null, error: error.message };
  }

  return { path, error: null };
}

function getImageContentType(ext: string) {
  const normalized = ext.toLowerCase();

  if (normalized === 'png') return 'image/png';
  if (normalized === 'webp') return 'image/webp';
  return 'image/jpeg';
}

async function upsertProfileRow(userId: string, profile: Profile) {
  const client = requireSupabase();
  const baseRow = {
    user_id: userId,
    display_name: profile.name,
    focus: profile.focus,
    goals: profile.goals,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  };
  const fullRow = {
    ...baseRow,
    system_persona: profile.systemPersona,
    baseline: profile.baseline,
    pressure_level: profile.pressureLevel,
    daily_minutes: profile.dailyMinutes,
    proof_style: profile.proofStyle,
    system_protocol: createSystemProtocol(profile),
  };
  const result = await client.from('profiles').upsert(fullRow);

  if (!result.error || !/column .* does not exist|schema cache/i.test(result.error.message)) {
    return result;
  }

  return client.from('profiles').upsert(baseRow);
}
