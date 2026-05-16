import { corsHeaders, createServiceClient, enforceDailyAiLimit, jsonResponse, requireUser } from '../_shared/http.ts';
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

function arrayBufferToBase64(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';

  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
  }

  return btoa(binary);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const auth = await requireUser(req);
  if ('error' in auth) return auth.error;

  const allowed = await enforceDailyAiLimit(auth.user.id, 'review-proof', 20);
  if (!allowed) return jsonResponse({ error: 'Daily proof review limit reached.' }, 429);

  const body = await req.json();
  const service = createServiceClient();
  const { data: quest, error: questError } = await auth.supabase
    .from('quests')
    .select('*')
    .eq('id', body.quest_id)
    .eq('user_id', auth.user.id)
    .single();

  if (questError) return jsonResponse({ error: questError.message }, 400);

  const attachments: Array<{ mimeType: string; base64: string }> = [];

  if (typeof body.photo_path === 'string' && body.photo_path.length > 0) {
    const { data: photo, error: photoError } = await service.storage
      .from('quest-proof')
      .download(body.photo_path);

    if (photoError || !photo) {
      return jsonResponse({ error: photoError?.message ?? 'Proof photo could not be loaded.' }, 400);
    }

    attachments.push({
      mimeType: photo.type || 'image/jpeg',
      base64: arrayBufferToBase64(await photo.arrayBuffer()),
    });
  }

  const defaults = getProviderDefaults();
  const review = await callAiJson({
    model: defaults.proofModel,
    instructions: [
      'You are THE SYSTEM proof reviewer.',
      'Judge only whether the submitted note/photo/timer evidence reasonably supports the quest.',
      'Rejected proof does not fail a quest unless the backend deadline has passed.',
      'Be direct, safe, and non-abusive.',
    ].join(' '),
    input: {
      quest,
      proof: {
        ...body,
        photo_attached: attachments.length > 0,
      },
    },
    schema: proofSchema,
    attachments,
  });

  await service.from('proof_submissions').insert({
    user_id: auth.user.id,
    quest_id: body.quest_id,
    note: body.note ?? '',
    photo_path: body.photo_path ?? null,
    timer_seconds: body.timer_seconds ?? null,
    ai_decision: review.decision,
    ai_reasoning: review.reasoning,
  });

  return jsonResponse({ ...review, ai_provider: defaults.provider, ai_model: defaults.proofModel });
});
