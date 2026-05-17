import { callAiJson, getProviderDefaults } from '../_shared/ai-provider.ts';
import { corsHeaders, createServiceClient, jsonResponse, requireAiAccess } from '../_shared/http.ts';
import { buildCompactSystemPayload } from '../_shared/system-payload.ts';

const ALLOWED_EVENTS = ['quest_completed', 'level_up', 'title_unlocked', 'daily_reset', 'proof_reviewed', 'daily_clear'] as const;
type SystemEventType = typeof ALLOWED_EVENTS[number];

const TOKEN_BUDGET = {
  protocolMaxBytes: 2600,
  snapshotMaxBytes: 1400,
  eventMaxBytes: 700,
  totalMaxBytes: 5200,
};

const directiveSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['directive', 'system_log'],
  properties: {
    system_log: { type: 'string', maxLength: 220 },
    directive: {
      type: 'object',
      additionalProperties: false,
      required: ['notificationTitle', 'systemMessage', 'nextAction', 'unlockHint'],
      properties: {
        notificationTitle: { type: 'string', maxLength: 48 },
        systemMessage: { type: 'string', maxLength: 240 },
        nextAction: { type: 'string', maxLength: 120 },
        unlockHint: { type: 'string', maxLength: 120 },
        protocolPatch: {
          type: 'object',
          additionalProperties: false,
          properties: {
            currentArc: { type: 'string', maxLength: 72 },
            hiddenTrial: { type: 'string', maxLength: 120 },
            questDoctrine: { type: 'array', maxItems: 4, items: { type: 'string', maxLength: 140 } },
            skillTreeFocus: { type: 'array', maxItems: 4, items: { type: 'string', maxLength: 100 } },
            systemVoice: { type: 'string', maxLength: 180 },
          },
        },
      },
    },
  },
};

Deno.serve(async (req) => {
  let logAiError: ((model: string, error: unknown) => Promise<void>) | null = null;
  let aiModel = 'none';

  try {
    if (req.method === 'OPTIONS') {
      return new Response('ok', { headers: corsHeaders });
    }

    const auth = await requireAiAccess(req, {
      functionName: 'generate-system-directive',
      maxRequests: 40,
      lockedMessage: 'System directive AI is not enabled for this account.',
      limitMessage: 'Daily System directive limit reached.',
      allowedEmailEnvVars: ['SYSTEM_DIRECTIVE_ALLOWED_EMAILS', 'SYSTEM_CHAT_ALLOWED_EMAILS', 'AI_CHAT_ALLOWED_EMAILS'],
    });
    if ('error' in auth) return auth.error;
    logAiError = auth.logAiError;

    const body = await req.json();
    const eventType = normalizeEventType(body.event_type);

    if (!eventType) {
      return jsonResponse({ error: 'Unsupported System event type.' }, 400);
    }

    const { data: profile, error } = await auth.supabase
      .from('profiles')
      .select('*, user_stats(*), user_skills(*), quests(*), ai_memories(*)')
      .eq('user_id', auth.user.id)
      .single();

    if (error) return jsonResponse({ error: error.message }, 400);

    const defaults = getProviderDefaults();
    aiModel = defaults.chatModel;
    const clientPayload = body.payload && JSON.stringify(body.payload).length <= TOKEN_BUDGET.totalMaxBytes
      ? body.payload
      : null;
    const payload = clientPayload ?? buildCompactSystemPayload('director_update', profile, {
      type: eventType,
      summary: eventSummary(eventType),
    });
    const generated = await callAiJson({
      model: defaults.chatModel,
      instructions: [
        'You are THE SYSTEM director for a self-improvement RPG app inspired by manhwa and LitRPG systems.',
        'React to the event with a compact notification, a short System message, one next action, and one unlock hint.',
        'For daily_clear, write it like an end-of-day judgment: what improved, what resisted, the detected pattern, and tomorrow’s warning. Keep it short.',
        'Use simple English for user-facing text. Prefer quest, mission, proof, next step, daily reset, and current path. Avoid calibration, protocol, artifact, directive, transmission, operator, and objective.',
        'Keep notificationTitle under 28 characters. Do not include a colon or quest name in notificationTitle.',
        'You may only update narrative protocol fields through protocolPatch: currentArc, hiddenTrial, questDoctrine, skillTreeFocus, systemVoice.',
        'Never invent or change XP, stats, level, rank, title ownership, penalties, deadlines, prices, health claims, or unlock mechanics.',
        'The deterministic app owns all numbers and mechanics. Your output is narrative direction only.',
        'Stay safe, constructive, and non-abusive. No shame, coercion, money punishment, device locks, medical claims, or dangerous advice.',
      ].join(' '),
      input: {
        event_type: eventType,
        payload,
      },
      schema: directiveSchema,
    });
    await auth.logAiSuccess(aiModel);

    const directive = normalizeDirective(generated.directive, eventType);
    const service = createServiceClient();
    const patch = directive.protocolPatch ?? {};

    if (Object.keys(patch).length > 0) {
      const currentProtocol = profile.system_protocol && typeof profile.system_protocol === 'object'
        ? profile.system_protocol as Record<string, unknown>
        : {};

      const { error: updateError } = await service
        .from('profiles')
        .update({
          system_protocol: {
            ...currentProtocol,
            ...patch,
            tokenBudget: TOKEN_BUDGET,
            updatedAt: Date.now(),
          },
        })
        .eq('user_id', auth.user.id);

      if (updateError) return jsonResponse({ error: updateError.message }, 400);
    }

    const systemLog = clampText(generated.system_log, `${directive.notificationTitle}: ${directive.systemMessage}`, 220);

    await service.from('system_logs').insert({
      user_id: auth.user.id,
      log_type: 'AI',
      text: systemLog,
      source: 'ai',
    });

    return jsonResponse({
      directive,
      system_log: systemLog,
      ai_provider: defaults.provider,
      ai_model: defaults.chatModel,
    });
  } catch (error) {
    console.error('generate-system-directive failed', error);
    await logAiError?.(aiModel, error);
    return jsonResponse({
      error: error instanceof Error ? error.message : 'Unknown System directive failure.',
    }, 500);
  }
});

function normalizeEventType(value: unknown): SystemEventType | null {
  return typeof value === 'string' && ALLOWED_EVENTS.includes(value as SystemEventType)
    ? value as SystemEventType
    : null;
}

function eventSummary(eventType: SystemEventType) {
  const summaries: Record<SystemEventType, string> = {
    quest_completed: 'A quest was completed and needs a System reaction.',
    level_up: 'A level-up or point-choice event needs a System reaction.',
    title_unlocked: 'A deterministic title unlock needs a System reaction.',
    daily_reset: 'Daily reset or penalty event needs a System message.',
    proof_reviewed: 'Proof review completed and needs a System reaction.',
    daily_clear: 'All daily quests were completed and need an end-of-day System recap.',
  };

  return summaries[eventType];
}

function normalizeDirective(input: Record<string, unknown>, eventType: SystemEventType) {
  const fallback = fallbackDirective(eventType);
  const protocolPatch = normalizeProtocolPatch(input.protocolPatch);
  const notificationTitle = simplifyDirectiveTitle(input.notificationTitle, fallback.notificationTitle, eventType);

  return {
    notificationTitle,
    systemMessage: simplifySystemText(clampText(input.systemMessage, fallback.systemMessage, 240)),
    nextAction: simplifySystemText(clampText(input.nextAction, fallback.nextAction, 120)),
    unlockHint: simplifySystemText(clampText(input.unlockHint, fallback.unlockHint, 120)),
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

function fallbackDirective(eventType: SystemEventType) {
  const directives: Record<SystemEventType, {
    notificationTitle: string;
    systemMessage: string;
    nextAction: string;
    unlockHint: string;
  }> = {
    quest_completed: {
      notificationTitle: 'QUEST RESULT',
      systemMessage: 'Proof accepted. Your path advances through checked action.',
      nextAction: 'Open the next pending quest.',
      unlockHint: 'Repeated accepted proof reveals title signals.',
    },
    level_up: {
      notificationTitle: 'LEVEL UP READY',
      systemMessage: 'A level was gained. The app rules still control all points and rewards.',
      nextAction: 'Use all pending points.',
      unlockHint: 'Future class paths require proof streaks and boss clears.',
    },
    title_unlocked: {
      notificationTitle: 'TITLE SIGNAL',
      systemMessage: 'A new title was detected from repeated behavior.',
      nextAction: 'Open the Status screen.',
      unlockHint: 'Titles foreshadow future class evolution.',
    },
    daily_reset: {
      notificationTitle: 'DAILY RESET',
      systemMessage: 'Daily reset closed and unfinished quests were handled by app rules.',
      nextAction: 'Start a smaller recovery quest.',
      unlockHint: 'Recovery streaks can reveal resistance titles.',
    },
    proof_reviewed: {
      notificationTitle: 'PROOF REVIEW',
      systemMessage: 'Proof was reviewed using the current System rules.',
      nextAction: 'Continue with clearer proof.',
      unlockHint: 'Proof quality affects future messages.',
    },
    daily_clear: {
      notificationTitle: 'DAILY CLEAR',
      systemMessage: 'All daily quests were cleared. The System records the pattern and prepares tomorrow’s warning.',
      nextAction: 'Review the recap and protect tomorrow’s first quest.',
      unlockHint: 'Daily clears strengthen title, class, and boss gate signals.',
    },
  };

  return directives[eventType];
}

function normalizeProtocolPatch(input: unknown) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return {};
  }

  const patch = input as Record<string, unknown>;
  const normalized: Record<string, unknown> = {};

  if (typeof patch.currentArc === 'string') {
    normalized.currentArc = clampText(patch.currentArc, '', 72);
  }
  if (typeof patch.hiddenTrial === 'string') {
    normalized.hiddenTrial = clampText(patch.hiddenTrial, '', 120);
  }
  if (Array.isArray(patch.questDoctrine)) {
    normalized.questDoctrine = clampList(patch.questDoctrine, 4, 140);
  }
  if (Array.isArray(patch.skillTreeFocus)) {
    normalized.skillTreeFocus = clampList(patch.skillTreeFocus, 4, 100);
  }
  if (typeof patch.systemVoice === 'string') {
    normalized.systemVoice = clampText(patch.systemVoice, '', 180);
  }

  return normalized;
}

function clampText(value: unknown, fallback: string, maxLength: number) {
  const text = typeof value === 'string' && value.trim().length > 0 ? value.trim() : fallback;
  return text.length <= maxLength ? text : `${text.slice(0, Math.max(0, maxLength - 3)).trim()}...`;
}

function clampList(value: unknown[], maxItems: number, maxLength: number) {
  return value
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .slice(0, maxItems)
    .map((item) => clampText(item, '', maxLength));
}
