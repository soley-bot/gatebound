import { callAiJson, getProviderDefaults } from '../_shared/ai-provider.ts';
import { corsHeaders, createServiceClient, enforceDailyAiLimit, jsonResponse, requireUser } from '../_shared/http.ts';
import { buildCompactSystemPayload } from '../_shared/system-payload.ts';

type EvolutionKind = 'class' | 'skill';

type EvolutionFallback = {
  name: string;
  icon: string;
  desc: string;
  effect: string;
  branch: string;
};

const evolutionSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['evolution', 'system_log'],
  properties: {
    system_log: { type: 'string', maxLength: 180 },
    evolution: {
      type: 'object',
      additionalProperties: false,
      required: ['kind', 'key', 'name', 'icon', 'desc', 'effect', 'branch'],
      properties: {
        kind: { type: 'string', enum: ['class', 'skill'] },
        key: { type: 'string', maxLength: 80 },
        name: { type: 'string', maxLength: 36 },
        icon: { type: 'string', maxLength: 16 },
        desc: { type: 'string', maxLength: 120 },
        effect: { type: 'string', maxLength: 100 },
        branch: { type: 'string', maxLength: 72 },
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
      return jsonResponse({ error: 'System evolution AI is not enabled for this account.' }, 403);
    }

    const allowed = await enforceDailyAiLimit(auth.user.id, 'generate-system-evolution', 12);
    if (!allowed) return jsonResponse({ error: 'Daily System evolution limit reached.' }, 429);

    const body = await req.json();
    const kind = normalizeKind(body.kind);
    const key = clampText(body.key, '', 80);
    const trigger = clampText(body.trigger, 'evolution_signal', 60);
    const fallback = normalizeFallback(body.fallback, kind);

    if (!kind || !key || !fallback) {
      return jsonResponse({ error: 'System evolution request is invalid.' }, 400);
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
      type: 'evolution_signal',
      summary: `${kind} evolution ${fallback.name} became eligible after ${trigger}.`,
    });
    const generated = await callAiJson({
      model: defaults.chatModel,
      instructions: [
        'You are THE SYSTEM evolution namer for Gatebound, a self-improvement RPG app.',
        'The deterministic app already decided this class or skill is eligible. You only provide name and flavor.',
        'For class evolution, create a short class name and a short branch/path name.',
        'For skill evolution, create a short branch name for the existing skill. Do not change the skill mechanic.',
        'Use simple English. Avoid hard words like calibration, protocol, artifact, directive, transmission, operator, objective, resonance, and comprehensive.',
        'Never create unlock rules, XP, stats, ranks, penalties, prices, cooldowns, health claims, or real-world guarantees.',
        'Never change kind or key. The backend will force the original kind and key.',
        'Names should be 2 to 4 words, readable on a phone, no colon, no long subtitle.',
        'Stay constructive and non-abusive.',
      ].join(' '),
      input: {
        kind,
        key,
        trigger,
        fallback,
        payload,
      },
      schema: evolutionSchema,
    });

    const evolution = normalizeEvolution(generated.evolution, kind, key, fallback);
    const systemLog = clampText(generated.system_log, `Evolution flavor formed: ${evolution.name}.`, 180);
    const service = createServiceClient();

    await service.from('system_logs').insert({
      user_id: auth.user.id,
      log_type: 'AI',
      text: systemLog,
      source: 'ai',
    });

    return jsonResponse({
      evolution,
      system_log: systemLog,
      ai_provider: defaults.provider,
      ai_model: defaults.chatModel,
    });
  } catch (error) {
    console.error('generate-system-evolution failed', error);
    return jsonResponse({
      error: error instanceof Error ? error.message : 'Unknown System evolution failure.',
    }, 502);
  }
});

function normalizeKind(value: unknown): EvolutionKind | null {
  return value === 'class' || value === 'skill' ? value : null;
}

function normalizeFallback(input: unknown, kind: EvolutionKind | null): EvolutionFallback | null {
  if (!kind || !input || typeof input !== 'object' || Array.isArray(input)) return null;
  const fallback = input as Record<string, unknown>;
  const name = simplifyText(clampText(fallback.name, '', 36)).toUpperCase();
  const desc = simplifyText(clampText(fallback.desc, '', 120));

  if (!name || !desc) return null;

  return {
    name,
    icon: clampText(fallback.icon, kind === 'class' ? 'diamond-stone' : 'star-four-points-outline', 16),
    desc,
    effect: simplifyText(clampText(fallback.effect, 'Flavor only. No mechanic change.', 100)),
    branch: simplifyText(clampText(fallback.branch, kind === 'class' ? `${name} Path` : `${name} Branch`, 72)),
  };
}

function normalizeEvolution(input: unknown, kind: EvolutionKind, key: string, fallback: EvolutionFallback) {
  const raw = input && typeof input === 'object' && !Array.isArray(input)
    ? input as Record<string, unknown>
    : {};
  const name = simplifyText(clampText(raw.name, fallback.name, 36)).toUpperCase();

  return {
    kind,
    key,
    name: name || fallback.name,
    icon: clampText(raw.icon, fallback.icon, 16),
    desc: simplifyText(clampText(raw.desc, fallback.desc, 120)) || fallback.desc,
    effect: simplifyText(clampText(raw.effect, fallback.effect, 100)) || fallback.effect,
    branch: simplifyText(clampText(raw.branch, fallback.branch, 72)) || fallback.branch,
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
  const raw = Deno.env.get('SYSTEM_EVOLUTION_ALLOWED_EMAILS')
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
