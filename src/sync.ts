import {
  allocateRemoteLevelUp,
  backupLocalState,
  generateBossGate,
  generateDailyQuests,
  generateRewardFlavor,
  generateSystemEvolution,
  generateSystemDirective,
  manageAiAllowlist,
  reviewProof,
  systemChat,
  useRemoteSkill,
  AiAllowedUser,
  GeneratedQuestResponse,
  loadCloudState,
} from './backend';
import { isSupabaseConfigured, supabase } from './supabase';
import { AllocationInput, BossGateFlavor, GameState, QuestProofPolicy, SkillKey, SystemDirective, SystemEventType, SystemEvolutionFlavor, SystemRewardFlavor } from './system';
import { canBackupCloudState } from './cloudState';
import { normalizeSystemDirective } from './systemDirector';
import { normalizeProofReview, type ProofReview } from './proofReview';

const projectionOnlyRemoteMutations = new Set<string>();

function warnProjectionOnlyRemoteMutation(name: string) {
  if (projectionOnlyRemoteMutations.has(name)) return;
  projectionOnlyRemoteMutations.add(name);
  console.warn(`[sync] ${name} skipped: local src/system.ts owns HP/MP/Stamina mechanics; remote mutation function is projection-only.`);
}

export async function syncCompleteQuest(questId: string, proofSubmissionId?: string): Promise<void> {
  void questId;
  void proofSubmissionId;
  if (!isSupabaseConfigured) return;
  warnProjectionOnlyRemoteMutation('syncCompleteQuest');
}

export async function syncAllocateLevelUp(allocation: AllocationInput): Promise<void> {
  if (!isSupabaseConfigured) return;
  try {
    await allocateRemoteLevelUp(allocation);
  } catch (err) {
    console.warn('[sync] syncAllocateLevelUp failed:', err);
  }
}

export async function syncUseSkill(skillKey: SkillKey, questId?: string): Promise<void> {
  if (!isSupabaseConfigured) return;
  try {
    await useRemoteSkill(skillKey, questId);
  } catch (err) {
    console.warn('[sync] syncUseSkill failed:', err);
  }
}

export async function syncDailyReset(): Promise<void> {
  if (!isSupabaseConfigured) return;
  warnProjectionOnlyRemoteMutation('syncDailyReset');
}

export async function syncLocalStateBackup(state: GameState): Promise<{ error: string | null }> {
  if (!isSupabaseConfigured) return { error: 'Supabase is not configured.' };
  if (!canBackupCloudState(state)) return { error: 'Local state is empty. Start or restore a profile before backing up.' };
  try {
    return await backupLocalState(state);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Cloud backup failed.';
    console.warn('[sync] syncLocalStateBackup failed:', err);
    return { error: message };
  }
}

export async function syncCloudStateRestore(): Promise<{ state: GameState | null; uploadedAt: string | null; error: string | null }> {
  if (!isSupabaseConfigured) {
    return { state: null, uploadedAt: null, error: 'Supabase is not configured.' };
  }

  try {
    return await loadCloudState();
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Cloud restore failed.';
    console.warn('[sync] syncCloudStateRestore failed:', err);
    return { state: null, uploadedAt: null, error: message };
  }
}

export async function syncReviewProof(input: {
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
}): Promise<ProofReview | null> {
  if (!isSupabaseConfigured) return normalizeProofReview({ error: 'Supabase is not configured.' });
  if (!supabase) return normalizeProofReview({ error: 'Supabase is not configured.' });
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) {
      return normalizeProofReview({ error: 'Sign in in Settings to use System proof check.' });
    }

    const { data, error } = await reviewProof(input);
    if (error || !data) {
      console.warn('[sync] syncReviewProof failed:', error);
      return normalizeProofReview({ error: error ?? 'System proof check failed.' });
    }
    return normalizeProofReview(data as Partial<ProofReview>);
  } catch (err) {
    console.warn('[sync] syncReviewProof failed:', err);
    return normalizeProofReview({ error: err instanceof Error ? err.message : 'System proof check failed.' });
  }
}

export async function syncRegenerateQuests(payload?: unknown): Promise<GeneratedQuestResponse | null> {
  if (!isSupabaseConfigured) return null;
  try {
    const { data, error } = await generateDailyQuests(payload);
    if (error || !data) {
      console.warn('[sync] syncRegenerateQuests failed:', error);
      return null;
    }
    return data;
  } catch (err) {
    console.warn('[sync] syncRegenerateQuests failed:', err);
    return null;
  }
}

export async function syncSystemChat(message: string, intent = 'coach', payload?: unknown): Promise<{ message: string; next_action?: string; action?: unknown } | null> {
  if (!isSupabaseConfigured) return null;
  if (!supabase) return null;
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) return null;

    const timeout = new Promise<{ data: null; error: string }>((resolve) => {
      setTimeout(() => resolve({ data: null, error: 'System chat timed out.' }), 12000);
    });
    const { data, error } = await Promise.race([systemChat(message, intent, payload), timeout]);
    if (error || !data) {
      console.warn('[sync] syncSystemChat failed:', error);
      return null;
    }
    return data as { message: string; next_action?: string; action?: unknown };
  } catch (err) {
    console.warn('[sync] syncSystemChat failed:', err);
    return null;
  }
}

export async function syncAdminAiAllowlist(input: {
  action: 'list' | 'add' | 'remove';
  email?: string;
  role?: AiAllowedUser['role'];
}): Promise<{ users: AiAllowedUser[]; error: string | null }> {
  if (!isSupabaseConfigured) return { users: [], error: 'Supabase is not configured.' };
  if (!supabase) return { users: [], error: 'Supabase is not configured.' };

  try {
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) {
      return { users: [], error: 'Sign in with a developer account first.' };
    }

    const { data, error } = await manageAiAllowlist(input);
    if (error || !data) {
      return { users: [], error: error ?? 'Allowlist request failed.' };
    }

    return { users: data.users ?? [], error: null };
  } catch (err) {
    console.warn('[sync] syncAdminAiAllowlist failed:', err);
    return { users: [], error: err instanceof Error ? err.message : 'Allowlist request failed.' };
  }
}

export async function syncSystemDirective(eventType: SystemEventType, payload?: unknown): Promise<SystemDirective | null> {
  if (!isSupabaseConfigured) return null;
  try {
    const { data, error } = await generateSystemDirective(eventType, payload);
    if (error || !data?.directive) {
      console.warn('[sync] syncSystemDirective failed:', error);
      return null;
    }
    return normalizeSystemDirective(data.directive, eventType);
  } catch (err) {
    console.warn('[sync] syncSystemDirective failed:', err);
    return null;
  }
}

export async function syncSystemRewardFlavor(input: {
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
}): Promise<SystemRewardFlavor | null> {
  if (!isSupabaseConfigured) return null;
  if (!supabase) return null;
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) return null;

    const { data, error } = await generateRewardFlavor(input);
    if (error || !data?.flavor) {
      console.warn('[sync] syncSystemRewardFlavor failed:', error);
      return null;
    }
    return data.flavor;
  } catch (err) {
    console.warn('[sync] syncSystemRewardFlavor failed:', err);
    return null;
  }
}

export async function syncSystemEvolutionFlavor(input: {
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
}): Promise<SystemEvolutionFlavor | null> {
  if (!isSupabaseConfigured) return null;
  if (!supabase) return null;
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) return null;

    const { data, error } = await generateSystemEvolution(input);
    if (error || !data?.evolution) {
      console.warn('[sync] syncSystemEvolutionFlavor failed:', error);
      return null;
    }
    return data.evolution;
  } catch (err) {
    console.warn('[sync] syncSystemEvolutionFlavor failed:', err);
    return null;
  }
}

export async function syncBossGateFlavor(input: {
  key: string;
  trigger: string;
  fallback: {
    title: string;
    description: string;
    verify: string;
    reasoning: string;
  };
  payload?: unknown;
}): Promise<BossGateFlavor | null> {
  if (!isSupabaseConfigured) return null;
  if (!supabase) return null;
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) return null;

    const { data, error } = await generateBossGate(input);
    if (error || !data?.boss_gate) {
      console.warn('[sync] syncBossGateFlavor failed:', error);
      return null;
    }
    return data.boss_gate;
  } catch (err) {
    console.warn('[sync] syncBossGateFlavor failed:', err);
    return null;
  }
}
