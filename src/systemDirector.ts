import {
  LOG_CAP,
  fallbackDirectiveCopy,
} from './systemCatalog';
import {
  buildSystemContext,
  createLog,
  getStatBand,
  normalizeSystemProtocol,
  type AiPayloadEvent,
  type AiPayloadTask,
  type GameState,
  type SystemDirective,
  type SystemEventType,
  type SystemProtocol,
  type SystemProtocolPatch,
} from './system';
import { buildPhoneCapabilityAiContext } from './phoneCapabilities';
import { sortQuestsByRecency } from './questRecency';

export function buildCompactAiPayload(state: GameState, task: AiPayloadTask, event?: AiPayloadEvent) {
  const context = buildSystemContext(state);
  const pendingQuests = state.quests.filter((quest) => quest.status === 'pending');
  const recentQuests = sortQuestsByRecency(
    state.quests.filter((quest) => quest.status !== 'pending'),
  ).slice(0, 3);
  const now = Date.now();
  const snapshot = {
    rank: state.rank,
    level: state.level,
    title: context.title,
    hp: `${state.hp}/${state.maxHp}`,
    mp: `${state.mp}/${state.maxMp}`,
    xp: state.xp,
    streaks: {
      daily: state.dailyStreak,
      proof: state.proofStreak,
      boss: state.bossStreak,
    },
    profile: {
      focus: context.profile.focus,
      goals: context.profile.goals.slice(0, 3),
      pressure: context.profile.pressureLevel,
      proof: context.profile.proofStyle,
      dailyMinutes: context.profile.dailyMinutes,
      dailyCycleHours: Math.max(1, Math.min(24, Math.ceil(context.profile.dailyMinutes / 60))),
    },
    stats: state.stats.map((stat) => ({
      key: stat.key,
      value: stat.value,
      band: getStatBand(stat.value).label,
    })),
    active_quests: pendingQuests.slice(0, 5).map((quest) => ({
      id: quest.id,
      title: quest.title,
      stat: quest.statKey,
      difficulty: quest.difficulty,
      dueInMinutes: Math.max(0, Math.ceil((quest.dueAt - now) / 60000)),
      proof: quest.verify,
    })),
    recent_quests: recentQuests.map((quest) => ({
      id: quest.id,
      title: quest.title.slice(0, 80),
      description: quest.description.slice(0, 120),
      status: quest.status,
      stat: quest.statKey,
      difficulty: quest.difficulty,
    })),
    memory: {
      bestCompletionHour: state.aiMemory.bestCompletionHour,
      repeatedFailures: state.aiMemory.repeatedFailures.slice(0, 3),
      preferredQuestStats: state.aiMemory.preferredQuestStats.slice(0, 3),
      avoidedQuestStats: state.aiMemory.avoidedQuestStats.slice(0, 3),
      preferredProofTypes: state.aiMemory.preferredProofTypes.slice(0, 3),
      motivatingTone: state.aiMemory.motivatingTone,
      failureReasons: state.aiMemory.failureReasons.slice(0, 3),
      proofQualityTrend: state.aiMemory.proofQualityTrend,
      blockers: state.aiMemory.blockers.slice(0, 3).map(sanitizeMemoryTag),
      weakestStat: state.aiMemory.weakestStat,
    },
    phone_capabilities: buildPhoneCapabilityAiContext(),
    risk: pendingQuests.length > 0 ? `${pendingQuests.length} pending quest(s) before reset.` : 'No pending quests.',
  };

  const payload = {
    protocol_version: 1,
    task,
    persona: {
      key: context.persona.key,
      name: context.persona.name,
      archetype: context.persona.archetype,
      chatDirective: context.persona.chatDirective,
    },
    system_protocol: context.protocol,
    snapshot,
    event: event ? compactEvent(event) : null,
    limits: context.protocol.tokenBudget,
  };

  return trimPayloadToBudget(payload);
}

export function buildSystemEventPayload(
  state: GameState,
  eventType: SystemEventType,
  event: Partial<Omit<AiPayloadEvent, 'type'>> = {},
) {
  return buildCompactAiPayload(state, 'director_update', {
    type: eventType,
    summary: event.summary ?? getSystemEventSummary(state, eventType),
    questId: event.questId,
    proofDecision: event.proofDecision,
    xpDelta: event.xpDelta,
  });
}

export function normalizeSystemDirective(
  input: (Partial<Omit<SystemDirective, 'protocolPatch'>> & { protocolPatch?: unknown }) | null | undefined,
  fallbackEvent: SystemEventType = 'quest_completed',
): SystemDirective {
  const fallback = fallbackDirectiveCopy[fallbackEvent];
  const directive = input ?? {};
  const protocolPatch = normalizeProtocolPatch(directive.protocolPatch);
  const title = simplifyDirectiveTitle(directive.notificationTitle, fallback.notificationTitle, fallbackEvent);

  return {
    notificationTitle: title,
    systemMessage: simplifySystemText(clampText(directive.systemMessage, fallback.systemMessage, 240)),
    nextAction: simplifySystemText(clampText(directive.nextAction, fallback.nextAction, 120)),
    unlockHint: simplifySystemText(clampText(directive.unlockHint, fallback.unlockHint, 120)),
    ...(Object.keys(protocolPatch).length > 0 ? { protocolPatch } : {}),
  };
}

function simplifyDirectiveTitle(value: unknown, fallback: string, eventType: SystemEventType) {
  const text = simplifySystemText(clampText(value, fallback, 48));
  if (text.length <= 28 && !text.includes(':')) return text;
  const titles: Record<SystemEventType, string> = {
    quest_completed: 'QUEST COMPLETE',
    level_up: 'LEVEL UP READY',
    title_unlocked: 'TITLE UNLOCKED',
    daily_reset: 'DAILY RESET',
    proof_reviewed: 'PROOF REVIEWED',
    daily_clear: 'DAILY CLEAR',
  };
  return titles[eventType];
}

function simplifySystemText(text: string) {
  return text
    .replace(/\bDiagnosis:/gi, 'Read:')
    .replace(/\bPlan:/gi, 'Next:')
    .replace(/observe and calibrate/gi, 'build discipline')
    .replace(/\bcalibration\b/gi, 'setup')
    .replace(/\bcalibrating\b/gi, 'learning')
    .replace(/\bcalibrate\b/gi, 'learn')
    .replace(/\bvalidating\b/gi, 'confirming')
    .replace(/\bcomprehensive\b/gi, 'clear')
    .replace(/\bobjective(s?)\b/gi, 'quest$1')
    .replace(/\bartifact(s?)\b/gi, 'proof$1')
    .replace(/\bdirective(s?)\b/gi, 'message$1')
    .replace(/\bprotocol(s?)\b/gi, 'setup$1')
    .replace(/\btransmission(s?)\b/gi, 'message$1')
    .replace(/\boperator(s?)\b/gi, 'user$1')
    .replace(/\bevidence\b/gi, 'proof')
    .replace(/\bresonance\b/gi, 'signal')
    .replace(/\barc\b/gi, 'path');
}

export function createFallbackSystemDirective(state: GameState, eventType: SystemEventType): SystemDirective {
  const protocol = normalizeSystemProtocol(state.systemProtocol, state.profile, state.stats);
  const pendingCount = state.quests.filter((quest) => quest.status === 'pending').length;
  const title = state.titles.find((item) => item.unlocked)?.name ?? `${state.rank}-RANK`;
  const nextQuest = state.quests.find((quest) => quest.status === 'pending');
  const fallbackByEvent: Record<SystemEventType, SystemDirective> = {
    quest_completed: {
      notificationTitle: 'QUEST RESULT',
      systemMessage: `${protocol.playerClass} proof accepted. ${protocol.currentArc} stays active until the daily quests are done.`,
      nextAction: nextQuest ? `Open ${nextQuest.title}.` : 'Create or wait for the next Main Gate.',
      unlockHint: pendingCount > 0 ? `${pendingCount} quest(s) remain today.` : 'Finishing daily Gates can unlock future titles.',
    },
    level_up: {
      notificationTitle: 'LEVEL UP READY',
      systemMessage: `Level ${state.level} reached. Choose your stat and skill points to continue growing.`,
      nextAction: 'Use every pending stat and skill point.',
      unlockHint: 'Repeated proof streaks and boss clears reveal future class paths.',
    },
    title_unlocked: {
      notificationTitle: 'TITLE SIGNAL',
      systemMessage: `${title} unlocked. This title came from repeated behavior, not random luck.`,
      nextAction: 'Check Status and continue your current path.',
      unlockHint: protocol.hiddenTrial,
    },
    daily_reset: {
      notificationTitle: 'DAILY RESET',
      systemMessage: 'Daily reset closed. Unfinished quests became in-app penalties only.',
      nextAction: 'Review failed quests, then start one smaller action with proof.',
      unlockHint: 'Recovery streaks can unlock resistance-oriented titles.',
    },
    proof_reviewed: {
      notificationTitle: 'PROOF REVIEW',
      systemMessage: `Proof was checked under ${protocol.playerClass} rules. Proof quality now affects future messages.`,
      nextAction: 'If accepted, complete the quest. If rejected, submit clearer proof.',
      unlockHint: 'A strong proof streak sharpens the next title signal.',
    },
    daily_clear: {
      notificationTitle: 'DAILY CLEAR',
      systemMessage: `Daily clear recorded. ${protocol.playerClass} improved through completed proof, not intention.`,
      nextAction: 'Check the Log recap and protect tomorrow’s first quest.',
      unlockHint: 'Daily clears strengthen title, class, and boss gate signals.',
    },
  };

  return normalizeSystemDirective(fallbackByEvent[eventType], eventType);
}

export function applySystemDirective(state: GameState, directiveInput: SystemDirective): GameState {
  const directive = normalizeSystemDirective(directiveInput);
  const protocolPatch = directive.protocolPatch ?? {};
  const systemProtocol = normalizeSystemProtocol({
    ...state.systemProtocol,
    ...protocolPatch,
    updatedAt: Object.keys(protocolPatch).length > 0 ? Date.now() : state.systemProtocol.updatedAt,
  }, state.profile, state.stats);

  return {
    ...state,
    systemProtocol,
    lastDirective: directive,
    logs: capLogs([
      createLog('AI', `${directive.notificationTitle}: ${directive.systemMessage}`),
      ...state.logs,
    ]),
  };
}

function capLogs(logs: GameState['logs']): GameState['logs'] {
  return logs.length > LOG_CAP ? logs.slice(0, LOG_CAP) : logs;
}

function getSystemEventSummary(state: GameState, eventType: SystemEventType) {
  const pendingCount = state.quests.filter((quest) => quest.status === 'pending').length;
  const summaries: Record<SystemEventType, string> = {
    quest_completed: `Quest completed. ${pendingCount} pending quest(s) remain.`,
    level_up: `Level ${state.level} reached with ${state.unallocatedStatPoints} stat point(s) and ${state.unallocatedSkillPoints} skill point(s) pending.`,
    title_unlocked: 'A title unlock signal was detected from deterministic progression rules.',
    daily_reset: `Daily reset ran with ${state.failedQuestCount} total failed quest(s) recorded.`,
    proof_reviewed: 'A quest proof review finished and needs a compact System reaction.',
    daily_clear: `All daily quests cleared. Daily streak is ${state.dailyStreak}. Summarize what improved, what resisted, the detected pattern, and tomorrow’s warning.`,
  };

  return summaries[eventType];
}

function normalizeProtocolPatch(input: unknown): SystemProtocolPatch {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return {};
  }

  const patch = input as Record<string, unknown>;
  const normalized: SystemProtocolPatch = {};

  if (typeof patch.currentArc === 'string') {
    normalized.currentArc = clampText(patch.currentArc, '', 72);
  }
  if (typeof patch.hiddenTrial === 'string') {
    normalized.hiddenTrial = clampText(patch.hiddenTrial, '', 120);
  }
  if (Array.isArray(patch.questDoctrine)) {
    normalized.questDoctrine = clampStringList(patch.questDoctrine, [], 4, 140);
  }
  if (Array.isArray(patch.skillTreeFocus)) {
    normalized.skillTreeFocus = clampStringList(patch.skillTreeFocus, [], 4, 100);
  }
  if (typeof patch.systemVoice === 'string') {
    normalized.systemVoice = clampText(patch.systemVoice, '', 180);
  }

  return normalized;
}

function compactEvent(event: AiPayloadEvent): AiPayloadEvent {
  return {
    type: clampText(event.type, 'event', 48) as SystemEventType,
    summary: clampText(event.summary, 'System event.', 220),
    questId: event.questId ? clampText(event.questId, event.questId, 80) : undefined,
    proofDecision: event.proofDecision,
    xpDelta: Number.isFinite(event.xpDelta) ? event.xpDelta : undefined,
  };
}

function sanitizeMemoryTag(value: string) {
  return clampText(value, 'pattern withheld', 80)
    .replace(/private\s+raw\s+proof\s+text/gi, 'proof detail withheld')
    .replace(/private\s+proof\s+text/gi, 'proof detail withheld')
    .replace(/raw\s+proof\s+text/gi, 'proof detail withheld');
}

function trimPayloadToBudget<T extends {
  system_protocol: SystemProtocol;
  snapshot: {
    active_quests: Array<Record<string, unknown>>;
    stats: Array<Record<string, unknown>>;
    memory?: Record<string, unknown>;
  };
  limits: SystemProtocol['tokenBudget'];
}>(payload: T): T {
  if (byteSize(payload) <= payload.limits.totalMaxBytes) {
    return payload;
  }

  const compact = {
    ...payload,
    system_protocol: {
      ...payload.system_protocol,
      rankPath: payload.system_protocol.rankPath.slice(0, 3),
      questDoctrine: payload.system_protocol.questDoctrine.slice(0, 2),
      rewardDoctrine: payload.system_protocol.rewardDoctrine.slice(0, 2),
      penaltyDoctrine: payload.system_protocol.penaltyDoctrine.slice(0, 2),
      proofRules: payload.system_protocol.proofRules.slice(0, 3),
      skillTreeFocus: payload.system_protocol.skillTreeFocus.slice(0, 3),
      safetyLimits: payload.system_protocol.safetyLimits.slice(0, 3),
    },
    snapshot: {
      ...payload.snapshot,
      active_quests: payload.snapshot.active_quests.slice(0, 3),
      stats: payload.snapshot.stats.map((stat) => ({
        key: stat.key,
        value: stat.value,
        band: stat.band,
      })),
      memory: payload.snapshot.memory ? {
        proofQualityTrend: payload.snapshot.memory.proofQualityTrend,
        motivatingTone: payload.snapshot.memory.motivatingTone,
        avoidedQuestStats: Array.isArray(payload.snapshot.memory.avoidedQuestStats)
          ? payload.snapshot.memory.avoidedQuestStats.slice(0, 2)
          : [],
        preferredProofTypes: Array.isArray(payload.snapshot.memory.preferredProofTypes)
          ? payload.snapshot.memory.preferredProofTypes.slice(0, 2)
          : [],
        failureReasons: Array.isArray(payload.snapshot.memory.failureReasons)
          ? payload.snapshot.memory.failureReasons.slice(0, 2)
          : [],
        blockers: Array.isArray(payload.snapshot.memory.blockers)
          ? payload.snapshot.memory.blockers.slice(0, 2)
          : [],
      } : undefined,
    },
  };

  if (byteSize(compact) <= compact.limits.totalMaxBytes) {
    return compact as T;
  }

  return {
    ...compact,
    system_protocol: {
      ...compact.system_protocol,
      statDoctrine: clampText(compact.system_protocol.statDoctrine, compact.system_protocol.statDoctrine, 120),
      hiddenTrial: clampText(compact.system_protocol.hiddenTrial, compact.system_protocol.hiddenTrial, 80),
    },
    snapshot: {
      ...compact.snapshot,
      active_quests: compact.snapshot.active_quests.slice(0, 2),
      memory: undefined,
    },
  } as T;
}

function byteSize(value: unknown) {
  return JSON.stringify(value).length;
}

function clampText(value: unknown, fallback: string, maxLength: number) {
  const text = typeof value === 'string' && value.trim().length > 0 ? value.trim() : fallback;
  return text.length <= maxLength ? text : `${text.slice(0, Math.max(0, maxLength - 3)).trim()}...`;
}

function clampStringList(value: unknown, fallback: string[], maxItems: number, maxLength: number) {
  const source = Array.isArray(value) && value.length > 0 ? value : fallback;
  return source
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .slice(0, maxItems)
    .map((item) => clampText(item, '', maxLength));
}
