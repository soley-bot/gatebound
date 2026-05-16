import {
  allocateRemoteLevelUp,
  backupLocalState,
  completeRemoteQuest,
  generateBossGate,
  generateDailyQuests,
  generateRewardFlavor,
  generateSystemEvolution,
  generateSystemDirective,
  reviewProof,
  runRemoteDailyReset,
  systemChat,
  useRemoteSkill,
  GeneratedQuestResponse,
} from './backend';
import { isSupabaseConfigured, supabase } from './supabase';
import { AllocationInput, BossGateFlavor, GameState, SkillKey, SystemDirective, SystemEventType, SystemEvolutionFlavor, SystemRewardFlavor } from './system';
import { normalizeSystemDirective } from './systemDirector';

export async function syncCompleteQuest(questId: string): Promise<void> {
  if (!isSupabaseConfigured) return;
  try {
    await completeRemoteQuest(questId);
  } catch (err) {
    console.warn('[sync] syncCompleteQuest failed:', err);
  }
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
  try {
    await runRemoteDailyReset();
  } catch (err) {
    console.warn('[sync] syncDailyReset failed:', err);
  }
}

export async function syncLocalStateBackup(state: GameState): Promise<{ error: string | null }> {
  if (!isSupabaseConfigured) return { error: 'Supabase is not configured.' };
  try {
    return await backupLocalState(state);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Cloud backup failed.';
    console.warn('[sync] syncLocalStateBackup failed:', err);
    return { error: message };
  }
}

export async function syncReviewProof(input: {
  quest_id: string;
  note: string;
  photo_path?: string;
  timer_seconds?: number;
  quest?: {
    id: string;
    title: string;
    description: string;
    stat_key: string;
    difficulty: string;
    verification_requirements: string[];
  };
  payload?: unknown;
}): Promise<{ decision: string; reasoning: string; system_log: string; error?: string } | null> {
  if (!isSupabaseConfigured) return { decision: '', reasoning: '', system_log: '', error: 'Supabase is not configured.' };
  if (!supabase) return { decision: '', reasoning: '', system_log: '', error: 'Supabase is not configured.' };
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) {
      return { decision: '', reasoning: '', system_log: '', error: 'Sign in in Settings to use AI proof check.' };
    }

    const { data, error } = await reviewProof(input);
    if (error || !data) {
      console.warn('[sync] syncReviewProof failed:', error);
      return { decision: '', reasoning: '', system_log: '', error: error ?? 'AI proof check failed.' };
    }
    return data as { decision: string; reasoning: string; system_log: string };
  } catch (err) {
    console.warn('[sync] syncReviewProof failed:', err);
    return {
      decision: '',
      reasoning: '',
      system_log: '',
      error: err instanceof Error ? err.message : 'AI proof check failed.',
    };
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

export async function syncSystemChat(message: string, intent = 'coach', payload?: unknown): Promise<{ message: string; next_action?: string } | null> {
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
    return data as { message: string; next_action?: string };
  } catch (err) {
    console.warn('[sync] syncSystemChat failed:', err);
    return null;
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
