import { callAiJson, getProviderDefaults } from '../_shared/ai-provider.ts';
import { corsHeaders, createServiceClient, enforceDailyAiLimit, jsonResponse, requireUser } from '../_shared/http.ts';
import { buildCompactSystemPayload } from '../_shared/system-payload.ts';

type BossGateFallback = {
  title: string;
  description: string;
  verify: string;
  reasoning: string;
};

const bossGateSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['boss_gate', 'system_log'],
  properties: {
    system_log: { type: 'string', maxLength: 180 },
    boss_gate: {
      type: 'object',
      additionalProperties: false,
      required: ['key', 'title', 'description', 'verify', 'reasoning'],
      properties: {
        key: { type: 'string', maxLength: 80 },
        title: { type: 'string', maxLength: 48 },
        description: { type: 'string', maxLength: 180 },
        verify: { type: 'string', maxLength: 100 },
        reasoning: { type: 'string', maxLength: 140 },
      },
    },
  },
};

Deno.serve(async (req) => {
  try {
    if (req.method === 'OPTIONS') {
      return new Response('ok', { headers: corsHeaders });
    }

    const auth = await requireUser(req);
    if ('error' in auth) return auth.error;
    if (!isAiAllowed(auth.user.email)) {
      return jsonResponse({ error: 'Boss Gate AI is not enabled for this account.' }, 403);
    }

    const allowed = await enforceDailyAiLimit(auth.user.id, 'generate-boss-gate', 8);
    if (!allowed) return jsonResponse({ error: 'Daily Boss Gate AI limit reached.' }, 429);

    const body = await req.json();
    const key = clampText(body.key, '', 80);
    const trigger = clampText(body.trigger, 'boss_gate_opened', 60);
    const fallback = normalizeFallback(body.fallback);

    if (!key || !fallback) {
      return jsonResponse({ error: 'Boss Gate request is invalid.' }, 400);
    }

    const { data: profile, error } = await auth.supabase
      .from('profiles')
      .select('*, user_stats(*), user_skills(*), quests(*), ai_memories(*)')
      .eq('user_id', auth.user.id)
      .maybeSingle();

    if (error) return jsonResponse({ error: error.message }, 400);

    const defaults = getProviderDefaults();
    const clientPayload = normalizeClientPayload(body.payload);
    const payload = clientPayload ?? buildCompactSystemPayload('director_update', profile ?? createMinimalProfileContext(auth.user.id), {
      type: 'boss_gate_opened',
      summary: `Boss gate ${fallback.title} opened after ${trigger}.`,
    });

    const generated = await callAiJson({
      model: defaults.chatModel,
      instructions: [
        'You are THE SYSTEM boss gate designer for Gatebound, a self-improvement RPG app.',
        'A deterministic app already created this boss quest and owns all mechanics.',
        'You only rewrite the title, description, proof instruction, and reasoning.',
        'Never change XP, stats, rank, stake, difficulty, deadlines, penalties, prices, cooldowns, or unlock rules.',
        'Never create medical, mental health, safety, financial, or legal guarantees.',
        'Use simple English. Avoid hard words like calibration, protocol, artifact, directive, transmission, operator, objective, resonance, and comprehensive.',
        'Make the boss gate feel special, but stay constructive and non-abusive.',
        'Never change key. The backend will force the original key.',
      ].join(' '),
      input: {
        key,
        trigger,
        fallback,
        payload,
      },
      schema: bossGateSchema,
    });

    const bossGate = normalizeBossGate(generated.boss_gate, key, fallback);
    const systemLog = clampText(generated.system_log, `Boss Gate formed: ${bossGate.title}.`, 180);
    const service = createServiceClient();

    await service.from('system_logs').insert({
      user_id: auth.user.id,
      log_type: 'AI',
      text: systemLog,
      source: 'ai',
    });

    return jsonResponse({
      boss_gate: bossGate,
      system_log: systemLog,
      ai_provider: defaults.provider,
      ai_model: defaults.chatModel,
    });
  } catch (error) {
    console.error('generate-boss-gate failed', error);
    return jsonResponse({
      error: error instanceof Error ? error.message : 'Unknown Boss Gate failure.',
    }, 502);
  }
});

function normalizeFallback(input: unknown): BossGateFallback | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const fallback = input as Record<string, unknown>;
  const title = simplifyText(clampText(fallback.title, '', 48));
  const description = simplifyText(clampText(fallback.description, '', 180));
  const verify = simplifyText(clampText(fallback.verify, '', 100));
  const reasoning = simplifyText(clampText(fallback.reasoning, '', 140));

  if (!title || !description || !verify || !reasoning) return null;

  return {
    title,
    description,
    verify,
    reasoning,
  };
}

function normalizeBossGate(input: unknown, key: string, fallback: BossGateFallback) {
  const raw = input && typeof input === 'object' && !Array.isArray(input)
    ? input as Record<string, unknown>
    : {};

  return {
    key,
    title: simplifyText(clampText(raw.title, fallback.title, 48)) || fallback.title,
    description: simplifyText(clampText(raw.description, fallback.description, 180)) || fallback.description,
    verify: simplifyText(clampText(raw.verify, fallback.verify, 100)) || fallback.verify,
    reasoning: simplifyText(clampText(raw.reasoning, fallback.reasoning, 140)) || fallback.reasoning,
  };
}

function normalizeClientPayload(input: unknown) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const text = JSON.stringify(input);
  if (text.length > 6200) return null;
  return input;
}

function createMinimalProfileContext(userId: string) {
  return {
    user_id: userId,
    display_name: 'Gatebound user',
    focus: 'daily discipline',
    goals: ['Clear one quest today'],
    system_persona: 'TACTICIAN',
    proof_style: 'mixed',
    pressure_level: 'standard',
    baseline: 'beginner',
    daily_minutes: 1440,
    user_stats: [],
    user_skills: [],
    quests: [],
    ai_memories: [],
  };
}

function isAiAllowed(email: string | undefined | null) {
  const raw = Deno.env.get('SYSTEM_BOSS_GATE_ALLOWED_EMAILS')
    ?? Deno.env.get('SYSTEM_EVOLUTION_ALLOWED_EMAILS')
    ?? Deno.env.get('SYSTEM_REWARD_ALLOWED_EMAILS')
    ?? Deno.env.get('SYSTEM_CHAT_ALLOWED_EMAILS')
    ?? Deno.env.get('AI_CHAT_ALLOWED_EMAILS')
    ?? Deno.env.get('AI_ALLOWED_EMAILS')
    ?? '';
  const allowedEmails = raw
    .split(/[,\s]+/)
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

  if (allowedEmails.length === 0) return true;
  return Boolean(email && allowedEmails.includes(email.toLowerCase()));
}

function simplifyText(text: string) {
  return text
    .replace(/\bcalibration\b/gi, 'setup')
    .replace(/\bcalibrating\b/gi, 'learning')
    .replace(/\bcalibrate\b/gi, 'learn')
    .replace(/\bprotocol(s?)\b/gi, 'setup$1')
    .replace(/\bartifact(s?)\b/gi, 'proof$1')
    .replace(/\bdirective(s?)\b/gi, 'message$1')
    .replace(/\btransmission(s?)\b/gi, 'message$1')
    .replace(/\boperator(s?)\b/gi, 'user$1')
    .replace(/\bobjective(s?)\b/gi, 'quest$1')
    .replace(/\bresonance\b/gi, 'signal')
    .replace(/\bcomprehensive\b/gi, 'clear');
}

function clampText(value: unknown, fallback: string, maxLength: number) {
  const text = typeof value === 'string' && value.trim().length > 0 ? value.trim() : fallback;
  return text.length <= maxLength ? text : `${text.slice(0, Math.max(0, maxLength - 3)).trim()}...`;
}
