import { buildQuestMix, normalizeGoalsForFocus, normalizeQuestMix } from './quest-mix.ts';
import { sortQuestRecordsByRecency } from './ordinary-quest-contract.ts';

export const TOKEN_BUDGET = {
  protocolMaxBytes: 2600,
  snapshotMaxBytes: 1400,
  eventMaxBytes: 700,
  totalMaxBytes: 5200,
};

export type PayloadTask = 'generate_quests' | 'chat' | 'review_proof' | 'director_update';

type PayloadEvent = {
  type: string;
  summary: string;
  questId?: string;
  proofDecision?: string;
  xpDelta?: number;
};

export function buildCompactSystemPayload(task: PayloadTask, context: Record<string, unknown>, event?: PayloadEvent) {
  const state = normalizeSystemStateContext(context.system_state);
  const profile = state?.profile ?? {};
  const protocol = normalizeProtocol({
    ...context,
    system_protocol: state?.systemProtocol ?? context.system_protocol,
    system_persona: profile.systemPersona ?? context.system_persona,
    focus: profile.focus ?? context.focus,
    proof_style: profile.proofStyle ?? context.proof_style,
  });
  const quests = state?.quests ?? (Array.isArray(context.quests) ? context.quests as Array<Record<string, unknown>> : []);
  const stats = state?.stats ?? (Array.isArray(context.user_stats) ? context.user_stats as Array<Record<string, unknown>> : []);
  const memories = state?.memory
    ?? (Array.isArray(context.ai_memories) ? context.ai_memories[0] as Record<string, unknown> | undefined : undefined);
  const dailyMinutes = numberOrFallback(profile.dailyMinutes, numberOrFallback(context.daily_minutes, 1440));
  const questMix = buildQuestMix(profile.focus ?? context.focus, profile.goals ?? context.goals);

  const payload = {
    protocol_version: 1,
    task,
    persona: {
      key: String(context.system_persona ?? 'TACTICIAN'),
      systemVoice: protocol.systemVoice,
    },
    system_protocol: task === 'generate_quests'
      ? { ...protocol, questDoctrine: [questMix.rule] }
      : protocol,
    snapshot: {
      rank: state?.rank ?? context.rank ?? 'E',
      level: state?.level ?? context.level ?? 1,
      hp: state?.hp ?? context.hp ?? 100,
      mp: state?.mp ?? context.mp ?? 100,
      xp: state?.xp ?? context.xp ?? 0,
      streaks: {
        daily: state?.dailyStreak ?? context.daily_streak ?? 0,
        proof: state?.proofStreak ?? context.proof_streak ?? 0,
        boss: state?.bossStreak ?? context.boss_streak ?? 0,
      },
      profile: {
        focus: questMix.focus,
        goals: questMix.explicitGoals,
        pressure: profile.pressureLevel ?? context.pressure_level ?? 'standard',
        proof: profile.proofStyle ?? context.proof_style ?? 'mixed',
        dailyMinutes,
        dailyCycleHours: Math.max(1, Math.min(24, Math.round(dailyMinutes / 60))),
      },
      quest_mix: questMix,
      stats: stats.slice(0, 6).map((stat) => ({
        key: stat.stat_key ?? stat.key,
        value: stat.value,
      })),
      active_quests: quests
        .filter((quest) => quest.status === 'pending')
        .slice(0, 5)
        .map((quest) => ({
          id: quest.id,
          title: clampText(quest.title, 'Quest', 80),
          stat: quest.stat_key ?? quest.statKey,
          difficulty: quest.difficulty,
          proof: typeof quest.verify === 'string'
            ? [clampText(quest.verify, 'Submit proof.', 60)]
            : clampList(quest.verification_requirements, [], 3, 60),
        })),
      recent_quests: sortQuestRecordsByRecency(
        quests.filter((quest) => quest.status !== 'pending'),
      )
        .slice(0, 3)
        .map((quest) => ({
          id: quest.id,
          title: clampText(quest.title, 'Quest', 80),
          description: clampText(quest.description, '', 120),
          status: quest.status,
          stat: quest.stat_key ?? quest.statKey,
          difficulty: quest.difficulty,
        })),
      memory: {
        repeatedFailures: clampList(memories?.repeated_failures, [], 3, 60),
        preferredQuestStats: clampList(memories?.preferred_quest_stats, [], 3, 20),
        proofQualityTrend: memories?.proof_quality_trend ?? 'unknown',
        blockers: clampList(memories?.blockers, [], 3, 80),
      },
    },
    event: event ? {
      type: clampText(event.type, 'event', 48),
      summary: clampText(event.summary, 'System event.', 220),
      questId: event.questId,
      proofDecision: event.proofDecision,
      xpDelta: event.xpDelta,
    } : null,
    limits: TOKEN_BUDGET,
  };

  return trimPayload(payload);
}

function normalizeSystemStateContext(input: unknown) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const state = input as Record<string, unknown>;
  const profile = state.profile && typeof state.profile === 'object' && !Array.isArray(state.profile)
    ? state.profile as Record<string, unknown>
    : {};
  const memory = state.aiMemory && typeof state.aiMemory === 'object' && !Array.isArray(state.aiMemory)
    ? state.aiMemory as Record<string, unknown>
    : null;

  return {
    profile,
    systemProtocol: state.systemProtocol,
    quests: Array.isArray(state.quests) ? state.quests as Array<Record<string, unknown>> : [],
    stats: Array.isArray(state.stats) ? state.stats as Array<Record<string, unknown>> : [],
    memory: memory ? {
      repeated_failures: memory.repeatedFailures,
      preferred_quest_stats: memory.preferredQuestStats,
      proof_quality_trend: memory.proofQualityTrend,
      blockers: memory.blockers,
    } : undefined,
    rank: state.rank,
    level: state.level,
    hp: state.hp,
    mp: state.mp,
    xp: state.xp,
    dailyStreak: state.dailyStreak,
    proofStreak: state.proofStreak,
    bossStreak: state.bossStreak,
  };
}

export function normalizeClientSystemPayload(input: unknown, expectedTask?: PayloadTask) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;

  const raw = input as Record<string, unknown>;
  const task = normalizeTask(raw.task);
  if (!task || expectedTask && task !== expectedTask) return null;

  const snapshot = normalizeSnapshot(raw.snapshot);
  if (!snapshot) return null;

  const persona = normalizePersona(raw.persona);
  const systemProtocol = normalizeProtocol({
    system_protocol: raw.system_protocol,
    system_persona: persona.key,
    focus: snapshot.profile.focus,
    proof_style: snapshot.profile.proof,
  });
  const payload = trimPayload({
    protocol_version: 1,
    task,
    persona,
    system_protocol: task === 'generate_quests'
      ? { ...systemProtocol, questDoctrine: [snapshot.quest_mix.rule] }
      : systemProtocol,
    snapshot,
    event: normalizeEvent(raw.event),
    limits: TOKEN_BUDGET,
  });

  return JSON.stringify(payload).length <= TOKEN_BUDGET.totalMaxBytes ? payload : null;
}

function normalizeTask(value: unknown): PayloadTask | null {
  return value === 'generate_quests' || value === 'chat' || value === 'review_proof' || value === 'director_update'
    ? value
    : null;
}

function normalizePersona(input: unknown) {
  const persona = input && typeof input === 'object' && !Array.isArray(input)
    ? input as Record<string, unknown>
    : {};

  return {
    key: clampText(persona.key, 'TACTICIAN', 32),
    systemVoice: simplifyText(clampText(persona.systemVoice ?? persona.chatDirective ?? persona.archetype, 'Direct, safe, and specific.', 180)),
  };
}

function normalizeSnapshot(input: unknown) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const snapshot = input as Record<string, unknown>;
  const profile = normalizeSnapshotProfile(snapshot.profile);
  const questMix = normalizeQuestMix(snapshot.quest_mix, profile);

  return {
    rank: clampText(snapshot.rank, 'E', 8),
    level: clampNumber(snapshot.level, 1, 1, 999),
    title: clampText(snapshot.title, '', 48),
    hp: normalizeMeter(snapshot.hp, 100),
    mp: normalizeMeter(snapshot.mp, 100),
    xp: clampNumber(snapshot.xp, 0, 0, 1_000_000),
    streaks: normalizeStreaks(snapshot.streaks),
    profile: {
      ...profile,
      goals: questMix.explicitGoals,
    },
    quest_mix: questMix,
    stats: clampArray(snapshot.stats, 6)
      .map(normalizeStat)
      .filter((stat): stat is { key: string; value: number; band?: string } => Boolean(stat)),
    active_quests: clampArray(snapshot.active_quests, 5)
      .map(normalizeActiveQuest)
      .filter((quest): quest is {
        id: string;
        title: string;
        stat: string;
        difficulty: string;
        dueInMinutes?: number;
        proof: string[];
      } => Boolean(quest)),
    recent_quests: clampArray(snapshot.recent_quests, 3)
      .map(normalizeRecentQuest)
      .filter((quest): quest is {
        id: string;
        title: string;
        description: string;
        status: string;
        stat: string;
        difficulty: string;
      } => Boolean(quest)),
    memory: normalizeMemory(snapshot.memory),
    phone_capabilities: normalizePhoneCapabilities(snapshot.phone_capabilities),
    risk: clampText(snapshot.risk, '', 140),
  };
}

function normalizeSnapshotProfile(input: unknown) {
  const profile = input && typeof input === 'object' && !Array.isArray(input)
    ? input as Record<string, unknown>
    : {};
  const focus = clampText(profile.focus, 'build discipline', 90);

  return {
    focus,
    goals: normalizeGoalsForFocus(profile.goals, focus),
    pressure: clampText(profile.pressure, 'standard', 32),
    proof: clampText(profile.proof, 'mixed', 32),
    dailyMinutes: clampNumber(profile.dailyMinutes, 45, 5, 1440),
    dailyCycleHours: clampNumber(profile.dailyCycleHours, 24, 1, 24),
  };
}

function normalizeStreaks(input: unknown) {
  const streaks = input && typeof input === 'object' && !Array.isArray(input)
    ? input as Record<string, unknown>
    : {};

  return {
    daily: clampNumber(streaks.daily, 0, 0, 3650),
    proof: clampNumber(streaks.proof, 0, 0, 3650),
    boss: clampNumber(streaks.boss, 0, 0, 3650),
  };
}

function normalizeStat(input: unknown) {
  const stat = input && typeof input === 'object' && !Array.isArray(input)
    ? input as Record<string, unknown>
    : {};
  const key = normalizeStatKey(stat.key);
  if (!key) return null;

  return {
    key,
    value: clampNumber(stat.value, 0, 0, 999),
    ...(typeof stat.band === 'string' ? { band: clampText(stat.band, '', 32) } : {}),
  };
}

function normalizeActiveQuest(input: unknown) {
  const quest = input && typeof input === 'object' && !Array.isArray(input)
    ? input as Record<string, unknown>
    : {};
  const id = clampText(quest.id, '', 90);
  const title = clampText(quest.title, '', 80);
  if (!id || !title) return null;

  return {
    id,
    title,
    stat: normalizeStatKey(quest.stat) ?? 'INT',
    difficulty: normalizeDifficulty(quest.difficulty),
    ...(quest.dueInMinutes === undefined ? {} : { dueInMinutes: clampNumber(quest.dueInMinutes, 0, 0, 1440) }),
    proof: normalizeQuestProof(quest.proof),
  };
}

function normalizeRecentQuest(input: unknown) {
  const quest = input && typeof input === 'object' && !Array.isArray(input)
    ? input as Record<string, unknown>
    : {};
  const id = clampText(quest.id, '', 90);
  const title = clampText(quest.title, '', 80);
  if (!id || !title) return null;

  return {
    id,
    title,
    description: clampText(quest.description, '', 120),
    status: clampText(quest.status, 'complete', 16),
    stat: normalizeStatKey(quest.stat) ?? 'INT',
    difficulty: normalizeDifficulty(quest.difficulty),
  };
}

function normalizeMemory(input: unknown) {
  const memory = input && typeof input === 'object' && !Array.isArray(input)
    ? input as Record<string, unknown>
    : {};

  return {
    ...(memory.bestCompletionHour === null || memory.bestCompletionHour === undefined
      ? {}
      : { bestCompletionHour: clampNumber(memory.bestCompletionHour, 0, 0, 23) }),
    repeatedFailures: clampList(memory.repeatedFailures, [], 3, 60),
    preferredQuestStats: clampList(memory.preferredQuestStats, [], 3, 20),
    avoidedQuestStats: clampList(memory.avoidedQuestStats, [], 3, 20),
    preferredProofTypes: clampList(memory.preferredProofTypes, [], 3, 40),
    motivatingTone: clampText(memory.motivatingTone, '', 60),
    failureReasons: clampList(memory.failureReasons, [], 3, 80),
    proofQualityTrend: clampText(memory.proofQualityTrend, 'unknown', 32),
    blockers: clampList(memory.blockers, [], 3, 80),
    weakestStat: normalizeStatKey(memory.weakestStat) ?? '',
  };
}

function normalizePhoneCapabilities(input: unknown) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return undefined;
  const capabilities = input as Record<string, unknown>;

  return {
    version: 1,
    local_first: capabilities.local_first === true,
    current: clampArray(capabilities.current, 4).map((item) => {
      const capability = item && typeof item === 'object' && !Array.isArray(item)
        ? item as Record<string, unknown>
        : {};

      return {
        key: clampText(capability.key, '', 40),
        status: clampText(capability.status, '', 28),
        ai_use: clampText(capability.ai_use, '', 120),
        permission: capability.permission === null ? null : clampText(capability.permission, '', 40),
      };
    }).filter((item) => item.key && item.status),
    locked_later: clampList(capabilities.locked_later, [], 4, 40),
    privacy: normalizePhonePrivacy(capabilities.privacy),
  };
}

function normalizePhonePrivacy(input: unknown) {
  const privacy = input && typeof input === 'object' && !Array.isArray(input)
    ? input as Record<string, unknown>
    : {};

  return {
    aiPayload: clampText(privacy.aiPayload, 'Compact context only.', 90),
    proofPhotos: clampText(privacy.proofPhotos, 'User-attached proof only.', 90),
    reminders: clampText(privacy.reminders, 'Local notification schedule only.', 90),
  };
}

function normalizeEvent(input: unknown): PayloadEvent | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const event = input as Record<string, unknown>;
  const type = clampText(event.type, '', 48);
  const summary = clampText(event.summary, '', 220);
  if (!type || !summary) return null;

  return {
    type,
    summary,
    ...(typeof event.questId === 'string' ? { questId: clampText(event.questId, '', 90) } : {}),
    ...(typeof event.proofDecision === 'string' ? { proofDecision: clampText(event.proofDecision, '', 40) } : {}),
    ...(event.xpDelta === undefined ? {} : { xpDelta: clampNumber(event.xpDelta, 0, -10000, 10000) }),
  };
}

function normalizeMeter(value: unknown, fallback: number) {
  if (typeof value === 'string') return clampText(value, String(fallback), 24);
  return clampNumber(value, fallback, 0, 9999);
}

function normalizeStatKey(value: unknown) {
  const key = typeof value === 'string' ? value.trim().toUpperCase() : '';
  return ['STR', 'AGI', 'VIT', 'INT', 'SNS', 'CHA'].includes(key) ? key : null;
}

function normalizeDifficulty(value: unknown) {
  return ['easy', 'normal', 'hard', 'boss'].includes(String(value))
    ? String(value)
    : 'normal';
}

function normalizeQuestProof(value: unknown) {
  if (typeof value === 'string') return [clampText(value, 'Submit proof.', 80)];
  return clampList(value, ['Submit proof.'], 3, 80);
}

function clampNumber(value: unknown, fallback: number, min: number, max: number) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.max(min, Math.min(max, Math.round(number)));
}

function numberOrFallback(value: unknown, fallback: number) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function clampArray(value: unknown, maxItems: number) {
  return Array.isArray(value) ? value.slice(0, maxItems) : [];
}

function normalizeProtocol(context: Record<string, unknown>) {
  const existing = context.system_protocol;
  const protocol = existing && typeof existing === 'object' && !Array.isArray(existing)
    ? existing as Record<string, unknown>
    : {};
  const persona = String(context.system_persona ?? 'TACTICIAN');
  const focus = clampText(context.focus, 'build discipline', 80);

  return {
    version: 1,
    playerClass: simplifyText(clampText(protocol.playerClass, `${toTitle(persona)} User`, 48)),
    currentArc: simplifyText(clampText(protocol.currentArc, `${toTitle(focus)} Starting Path`, 72)),
    hiddenTrial: simplifyText(clampText(protocol.hiddenTrial, `Turn ${focus} into proof.`, 120)),
    statDoctrine: simplifyText(clampText(protocol.statDoctrine, 'Stats alter quests, skills, proof, and penalties.', 180)),
    rankPath: clampList(protocol.rankPath, ['E: stabilize', 'D: specialize', 'C+: evolve'], 4, 72).map(simplifyText),
    questDoctrine: clampList(protocol.questDoctrine, ['Create one ordinary Main Gate for the current path.'], 4, 140).map(simplifyText),
    rewardDoctrine: clampList(protocol.rewardDoctrine, ['Reward action with proof using XP, stat pressure, and unlock hints.'], 3, 140).map(simplifyText),
    penaltyDoctrine: clampList(protocol.penaltyDoctrine, ['Use in-app consequences only.'], 3, 140).map(simplifyText),
    proofRules: clampList(protocol.proofRules, [`Preferred proof: ${context.proof_style ?? 'mixed'}.`], 4, 120).map(simplifyText),
    skillTreeFocus: clampList(protocol.skillTreeFocus, ['Skills evolve from repeated behavior and stat growth.'], 4, 100).map(simplifyText),
    systemVoice: simplifyText(clampText(protocol.systemVoice, `${toTitle(persona)} voice. Direct, safe, and specific.`, 180)),
    safetyLimits: clampList(protocol.safetyLimits, ['No dangerous, abusive, financial, medical, or coercive instructions.'], 4, 130),
    tokenBudget: TOKEN_BUDGET,
  };
}

function simplifyText(text: string) {
  return text
    .replace(/observe and calibrate/gi, 'build discipline')
    .replace(/\bcalibration\b/gi, 'setup')
    .replace(/\bcalibrating\b/gi, 'learning')
    .replace(/\bcalibrate\b/gi, 'learn')
    .replace(/\bobjective(s?)\b/gi, 'quest$1')
    .replace(/\bartifact(s?)\b/gi, 'proof$1')
    .replace(/\bdirective(s?)\b/gi, 'message$1')
    .replace(/\bevidence\b/gi, 'proof')
    .replace(/\barc\b/gi, 'path')
    .replace(/\boperator(s?)\b/gi, 'user$1');
}

function trimPayload<T extends { snapshot: { active_quests: unknown[]; recent_quests?: unknown[]; memory?: unknown }; limits: typeof TOKEN_BUDGET }>(payload: T): T {
  if (JSON.stringify(payload).length <= payload.limits.totalMaxBytes) {
    return payload;
  }

  return {
    ...payload,
    snapshot: {
      ...payload.snapshot,
      active_quests: payload.snapshot.active_quests.slice(0, 3),
      recent_quests: payload.snapshot.recent_quests?.slice(0, 1),
      memory: undefined,
    },
  };
}

function clampText(value: unknown, fallback: string, maxLength: number) {
  const text = typeof value === 'string' && value.trim().length > 0 ? value.trim() : fallback;
  return text.length <= maxLength ? text : `${text.slice(0, Math.max(0, maxLength - 3)).trim()}...`;
}

function clampList(value: unknown, fallback: string[], maxItems: number, maxLength: number) {
  const source = Array.isArray(value) && value.length > 0 ? value : fallback;
  return source
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .slice(0, maxItems)
    .map((item) => clampText(item, '', maxLength));
}

function toTitle(value: string) {
  return value
    .replace(/[_-]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 6)
    .map((word) => `${word.charAt(0).toUpperCase()}${word.slice(1).toLowerCase()}`)
    .join(' ');
}
