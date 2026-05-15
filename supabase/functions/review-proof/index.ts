import { corsHeaders, enforceDailyAiLimit, jsonResponse, requireUser } from '../_shared/http.ts';
import { callAiJson, getProviderDefaults } from '../_shared/ai-provider.ts';

const proofSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['decision', 'reasoning', 'system_log'],
  properties: {
    decision: { type: 'string', enum: ['accepted', 'rejected', 'needs_more_evidence'] },
    reasoning: { type: 'string' },
    system_log: { type: 'string' },
  },
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const auth = await requireUser(req);
  if ('error' in auth) return auth.error;

  const allowed = await enforceDailyAiLimit(auth.user.id, 'review-proof', 20);
  if (!allowed) return jsonResponse({ error: 'Daily proof review limit reached.' }, 429);

  const body = await req.json();
  const { data: quest, error: questError } = await auth.supabase
    .from('quests')
    .select('*')
    .eq('id', body.quest_id)
    .eq('user_id', auth.user.id)
    .single();

  if (questError) return jsonResponse({ error: questError.message }, 400);

  const defaults = getProviderDefaults();
  const review = await callAiJson({
    model: defaults.proofModel,
    instructions: [
      'You are THE SYSTEM proof reviewer.',
      'Judge only whether the submitted note/photo/timer evidence reasonably supports the quest.',
      'Rejected proof does not fail a quest unless the backend deadline has passed.',
      'Be direct, safe, and non-abusive.',
    ].join(' '),
    input: { quest, proof: body },
    schema: proofSchema,
  });

  return jsonResponse({ ...review, ai_provider: defaults.provider, ai_model: defaults.proofModel });
});
