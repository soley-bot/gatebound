import { corsHeaders, enforceDailyAiLimit, jsonResponse, requireUser } from '../_shared/http.ts';
import { callAiJson, getProviderDefaults } from '../_shared/ai-provider.ts';

const chatSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['message'],
  properties: {
    message: { type: 'string' },
  },
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const auth = await requireUser(req);
  if ('error' in auth) return auth.error;

  const allowed = await enforceDailyAiLimit(auth.user.id, 'system-chat', 30);
  if (!allowed) return jsonResponse({ error: 'Daily System chat limit reached.' }, 429);

  const body = await req.json();
  const { data: context, error } = await auth.supabase
    .from('profiles')
    .select('*, user_stats(*), user_skills(*), quests(*), ai_memories(*)')
    .eq('user_id', auth.user.id)
    .single();

  if (error) return jsonResponse({ error: error.message }, 400);

  const defaults = getProviderDefaults();
  const reply = await callAiJson({
    model: defaults.chatModel,
    instructions: 'You are THE SYSTEM. Speak coldly and directly, but remain safe, constructive, and non-abusive.',
    input: { message: body.message, context },
    schema: chatSchema,
  });

  return jsonResponse({ ...reply, ai_provider: defaults.provider, ai_model: defaults.chatModel });
});
