import { corsHeaders, enforceDailyAiLimit, jsonResponse, requireUser } from '../_shared/http.ts';
import { callAiJson, getProviderDefaults } from '../_shared/ai-provider.ts';
import { buildCompactSystemPayload } from '../_shared/system-payload.ts';

const chatSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['message', 'next_action'],
  properties: {
    message: { type: 'string' },
    next_action: { type: 'string' },
  },
};

function personaDirective(key: string) {
  const directives: Record<string, string> = {
    MONARCH: 'Monarch: speak like a calm ruler. Be decisive, composed, and direct. End with one order.',
    TACTICIAN: 'Tactician: speak like a battle strategist. Diagnose, plan, then assign one move.',
    MENTOR: 'Mentor: speak like a strict teacher. Clarify, steady the user, then assign one achievable step.',
    RIVAL: 'Rival: speak like a competitive challenger. Push with controlled pressure, never insult, then set a finish line.',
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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const auth = await requireUser(req);
    if ('error' in auth) return auth.error;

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
        'Use the compact System payload, not raw history. Treat system_protocol as the global ruleset.',
        'If the payload came from local app state, still answer from that payload instead of asking for setup.',
        'If the user greets you or speaks casually, acknowledge it naturally before giving the next action.',
        'Do not produce generic motivation. Use class, arc, hidden trial, stats, active quests, rank, streaks, and stated focus.',
        'Do not scold the user or describe their message as filler.',
        'Keep the message under 90 words. Give one concrete next action the app can display separately.',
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
