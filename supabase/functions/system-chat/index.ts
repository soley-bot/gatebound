import { corsHeaders, enforceDailyAiLimit, jsonResponse, requireUser } from '../_shared/http.ts';
import { callAiJson, getProviderDefaults } from '../_shared/ai-provider.ts';
import { buildCompactSystemPayload } from '../_shared/system-payload.ts';

const chatSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['message', 'next_action', 'action'],
  properties: {
    message: { type: 'string' },
    next_action: { type: 'string' },
    action: {
      type: 'object',
      additionalProperties: false,
      required: ['type', 'label', 'quest_id', 'stat_key', 'content'],
      properties: {
        type: { type: 'string', enum: ['none', 'open_quest', 'draft_proof', 'split_quest', 'explain_stat', 'tomorrow_focus'] },
        label: { type: 'string', maxLength: 32 },
        quest_id: { type: 'string', maxLength: 90 },
        stat_key: { type: 'string', enum: ['STR', 'AGI', 'VIT', 'INT', 'SNS', 'CHA', ''] },
        content: { type: 'string', maxLength: 180 },
      },
    },
  },
};

function personaDirective(key: string) {
  const directives: Record<string, string> = {
    MONARCH: 'Monarch tone: calm, decisive, composed. Sound like a steady leader, not a roleplay narrator.',
    TACTICIAN: 'Tactician tone: precise, practical, strategic. Sound like a clear coach, not a military caricature.',
    MENTOR: 'Mentor tone: warm, strict, grounding. Sound like someone helping the user restart without shame.',
    RIVAL: 'Rival tone: challenging, energetic, respectful. Push the user without insulting or mocking them.',
  };

  return directives[key] ?? directives.TACTICIAN;
}

function payloadPersonaKey(payload: unknown) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  const maybePersona = (payload as { persona?: unknown }).persona;
  if (!maybePersona || typeof maybePersona !== 'object' || Array.isArray(maybePersona)) return null;
  const key = (maybePersona as { key?: unknown }).key;

  return typeof key === 'string' ? key : null;
}

function isChatAllowed(email: string | undefined | null) {
  const raw = Deno.env.get('SYSTEM_CHAT_ALLOWED_EMAILS')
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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const auth = await requireUser(req);
    if ('error' in auth) return auth.error;
    if (!isChatAllowed(auth.user.email)) {
      return jsonResponse({ error: 'System chat is not enabled for this account.' }, 403);
    }

    const body = await req.json();
    const allowed = await enforceDailyAiLimit(auth.user.id, 'system-chat', 30);
    if (!allowed) return jsonResponse({ error: 'Daily System chat limit reached.' }, 429);
    const clientPayload = body.payload && JSON.stringify(body.payload).length <= 5200 ? body.payload : null;

    const { data: context, error } = await auth.supabase
      .from('profiles')
      .select('*, user_stats(*), user_skills(*), quests(*), ai_memories(*)')
      .eq('user_id', auth.user.id)
      .maybeSingle();

    if (error && !clientPayload) return jsonResponse({ error: error.message }, 400);
    if (!context && !clientPayload) return jsonResponse({ error: 'System profile is not calibrated yet.' }, 400);

    const defaults = getProviderDefaults();
    const compactPayload = clientPayload ?? buildCompactSystemPayload('chat', context ?? {}, {
      type: 'user_message',
      summary: typeof body.message === 'string' ? body.message : 'User requested System guidance.',
    });
    const reply = await callAiJson({
      model: defaults.chatModel,
      instructions: [
        'You are THE SYSTEM inside a self-improvement RPG app.',
        personaDirective(String(context?.system_persona ?? payloadPersonaKey(compactPayload) ?? 'TACTICIAN')),
        'Answer like a normal helpful chat assistant first. The System identity is flavor and structure, not a replacement for a real answer.',
        'Do not begin with persona labels or mode labels. Never say phrases like "TACTICIAN mode", "MONARCH mode", "System mode", or "as The System".',
        'If the user greets you or chats casually, respond naturally in one or two sentences and offer useful paths.',
        'If the user asks a normal question, answer the question directly before tying it to quests or proof.',
        'Use simple English. Avoid hard words like calibration, protocol, artifact, directive, transmission, operator, and objective unless the user used them first.',
        'Use the compact System payload, not raw history. Treat system_protocol as the global ruleset.',
        'If the payload came from local app state, still answer from that payload instead of asking for setup.',
        'Use class, arc, hidden trial, stats, active quests, rank, streaks, and stated focus only when they are helpful.',
        'Do not scold the user or describe their message as filler.',
        'Keep the message conversational and under 85 words. Give one concrete next_action the app can display separately.',
        'The next_action should be short, actionable, and proof-friendly. Do not repeat the whole message there.',
        'Return action.type as none unless a safe local action clearly helps.',
        'Allowed actions only: open_quest, draft_proof, split_quest, explain_stat, tomorrow_focus.',
        'Only use quest_id values from payload.snapshot.active_quests. Never invent quest ids. Use empty strings for unused quest_id, stat_key, or content.',
        'Actions must never grant XP, change stats, change rank, complete quests, accept proof, delete data, or bypass app rules.',
        'Stay safe, constructive, and non-abusive. No medical, financial, or dangerous advice.',
      ].join(' '),
      input: {
        message: body.message,
        intent: body.intent ?? 'coach',
        payload: compactPayload,
      },
      schema: chatSchema,
    });

    return jsonResponse({ ...reply, ai_provider: defaults.provider, ai_model: defaults.chatModel });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'System chat failed.';
    console.error('system-chat failed', error);
    return jsonResponse({ error: message }, 500);
  }
});
