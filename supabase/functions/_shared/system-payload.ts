const TOKEN_BUDGET = {
  protocolMaxBytes: 2600,
  snapshotMaxBytes: 1400,
  eventMaxBytes: 700,
  totalMaxBytes: 5200,
};

type PayloadTask = 'generate_quests' | 'chat' | 'review_proof' | 'director_update';

type PayloadEvent = {
  type: string;
  summary: string;
  questId?: string;
  proofDecision?: string;
  xpDelta?: number;
};

export function buildCompactSystemPayload(task: PayloadTask, context: Record<string, unknown>, event?: PayloadEvent) {
  const protocol = normalizeProtocol(context);
  const quests = Array.isArray(context.quests) ? context.quests as Array<Record<string, unknown>> : [];
  const stats = Array.isArray(context.user_stats) ? context.user_stats as Array<Record<string, unknown>> : [];
  const memories = Array.isArray(context.ai_memories) ? context.ai_memories[0] as Record<string, unknown> | undefined : undefined;

  const payload = {
    protocol_version: 1,
    task,
    persona: {
      key: String(context.system_persona ?? 'TACTICIAN'),
      systemVoice: protocol.systemVoice,
    },
    system_protocol: protocol,
    snapshot: {
      rank: context.rank ?? 'E',
      level: context.level ?? 1,
      hp: context.hp ?? 100,
      mp: context.mp ?? 100,
      xp: context.xp ?? 0,
      streaks: {
        daily: context.daily_streak ?? 0,
        proof: context.proof_streak ?? 0,
        boss: context.boss_streak ?? 0,
      },
      profile: {
        focus: clampText(context.focus, 'build discipline', 90),
        goals: clampList(context.goals, [], 3, 90),
        pressure: context.pressure_level ?? 'standard',
        proof: context.proof_style ?? 'mixed',
        dailyMinutes: context.daily_minutes ?? 60,
      },
      stats: stats.slice(0, 6).map((stat) => ({
        key: stat.stat_key,
        value: stat.value,
      })),
      active_quests: quests
        .filter((quest) => quest.status === 'pending')
        .slice(0, 5)
        .map((quest) => ({
          id: quest.id,
          title: clampText(quest.title, 'Quest', 80),
          stat: quest.stat_key,
          difficulty: quest.difficulty,
          proof: clampList(quest.verification_requirements, [], 3, 60),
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
    questDoctrine: clampList(protocol.questDoctrine, ['Create main, side, and proof quests for the current path.'], 4, 140).map(simplifyText),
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

function trimPayload<T extends { snapshot: { active_quests: unknown[]; memory?: unknown }; limits: typeof TOKEN_BUDGET }>(payload: T): T {
  if (JSON.stringify(payload).length <= payload.limits.totalMaxBytes) {
    return payload;
  }

  return {
    ...payload,
    snapshot: {
      ...payload.snapshot,
      active_quests: payload.snapshot.active_quests.slice(0, 3),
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
