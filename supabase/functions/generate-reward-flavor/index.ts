import { callAiJson, getProviderDefaults } from '../_shared/ai-provider.ts';
import { corsHeaders, createServiceClient, enforceDailyAiLimit, jsonResponse, requireUser } from '../_shared/http.ts';
import { buildCompactSystemPayload } from '../_shared/system-payload.ts';

type RewardKind = 'title' | 'skill';

type RewardFallback = {
  name: string;
  icon: string;
  desc: string;
  effect: string;
};

const rewardFlavorSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['flavor', 'system_log'],
  properties: {
    system_log: { type: 'string', maxLength: 180 },
    flavor: {
      type: 'object',
      additionalProperties: false,
      required: ['kind', 'key', 'name', 'icon', 'desc', 'effect'],
      properties: {
        kind: { type: 'string', enum: ['title', 'skill'] },
        key: { type: 'string', maxLength: 80 },
        name: { type: 'string', maxLength: 36 },
        icon: { type: 'string', maxLength: 16 },
        desc: { type: 'string', maxLength: 120 },
        effect: { type: 'string', maxLength: 100 },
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
      return jsonResponse({ error: 'System reward AI is not enabled for this account.' }, 403);
    }

    const allowed = await enforceDailyAiLimit(auth.user.id, 'generate-reward-flavor', 20);
    if (!allowed) return jsonResponse({ error: 'Daily reward flavor limit reached.' }, 429);

    const body = await req.json();
    const kind = normalizeKind(body.kind);
    const key = clampText(body.key, '', 80);
    const trigger = clampText(body.trigger, 'quest_completed', 60);
    const fallback = normalizeFallback(body.fallback, kind);

    if (!kind || !key || !fallback) {
      return jsonResponse({ error: 'Reward flavor request is invalid.' }, 400);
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
      type: 'reward_drop',
      summary: `${kind} reward ${fallback.name} appeared after ${trigger}.`,
    });

    const generated = await callAiJson({
      model: defaults.chatModel,
      instructions: [
        'You are THE SYSTEM reward namer for Gatebound, a self-improvement RPG app.',
        'A deterministic app already granted this reward. You only rename and flavor it.',
        'Return a short manhwa-style reward name, one icon token, one plain-English description, and one flavor effect.',
        'Use simple English. Avoid hard words like calibration, protocol, artifact, directive, transmission, operator, objective, resonance, and comprehensive.',
        'Do not create new rewards, unlock rules, XP, stats, ranks, penalties, prices, cooldowns, or health claims.',
        'Never change kind or key. The backend will force the original kind and key.',
        'Names should be readable at phone size: 2 to 4 words, no colon, no long subtitle.',
        'Descriptions should make the user excited but stay grounded in behavior and proof.',
        'For skills, effect must be flavor only and must not promise a mechanic.',
        'Stay constructive and non-abusive.',
      ].join(' '),
      input: {
        kind,
        key,
        trigger,
        fallback,
        payload,
      },
      schema: rewardFlavorSchema,
    });

    const flavor = normalizeFlavor(generated.flavor, kind, key, fallback);
    const systemLog = clampText(
      generated.system_log,
      `${kind === 'title' ? 'Title' : 'Skill'} flavor formed: ${flavor.name}.`,
      180,
    );
    const service = createServiceClient();

    await service.from('system_logs').insert({
      user_id: auth.user.id,
      log_type: 'AI',
      text: systemLog,
      source: 'ai',
    });

    return jsonResponse({
      flavor,
      system_log: systemLog,
      ai_provider: defaults.provider,
      ai_model: defaults.chatModel,
    });
  } catch (error) {
    console.error('generate-reward-flavor failed', error);
    return jsonResponse({
      error: error instanceof Error ? error.message : 'Unknown reward flavor failure.',
    }, 502);
  }
});

function normalizeKind(value: unknown): RewardKind | null {
  return value === 'title' || value === 'skill' ? value : null;
}

function normalizeFallback(input: unknown, kind: RewardKind | null): RewardFallback | null {
  if (!kind || !input || typeof input !== 'object' || Array.isArray(input)) return null;
  const fallback = input as Record<string, unknown>;
  const name = simplifyRewardText(clampText(fallback.name, '', 36)).toUpperCase();
  const desc = simplifyRewardText(clampText(fallback.desc, '', 120));

  if (!name || !desc) return null;

  return {
    name,
    icon: clampText(fallback.icon, kind === 'title' ? 'diamond-stone' : 'star-four-points-outline', 16),
    desc,
    effect: simplifyRewardText(clampText(
      fallback.effect,
      kind === 'title' ? 'Marks a behavior pattern The System noticed.' : 'Flavor only. No mechanic change.',
      100,
    )),
  };
}

function normalizeFlavor(input: unknown, kind: RewardKind, key: string, fallback: RewardFallback) {
  const raw = input && typeof input === 'object' && !Array.isArray(input)
    ? input as Record<string, unknown>
    : {};
  const name = simplifyRewardText(clampText(raw.name, fallback.name, 36)).toUpperCase();
  const desc = simplifyRewardText(clampText(raw.desc, fallback.desc, 120));
  const effect = simplifyRewardText(clampText(
    raw.effect,
    kind === 'title' ? fallback.effect : 'Flavor only. No mechanic change.',
    100,
  ));

  return {
    kind,
    key,
    name: name || fallback.name,
    icon: clampText(raw.icon, fallback.icon, 16),
    desc: desc || fallback.desc,
    effect: kind === 'title' ? effect : 'Flavor only. No mechanic change.',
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
  const raw = Deno.env.get('SYSTEM_REWARD_ALLOWED_EMAILS')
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

function simplifyRewardText(text: string) {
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
