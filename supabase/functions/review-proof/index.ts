import { corsHeaders, createServiceClient, enforceDailyAiLimit, jsonResponse, requireUser } from '../_shared/http.ts';
import { callAiJson, getProviderDefaults } from '../_shared/ai-provider.ts';
import { buildCompactSystemPayload } from '../_shared/system-payload.ts';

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

  const { data: profile, error: profileError } = await auth.supabase
    .from('profiles')
    .select('*, user_stats(*), quests(*), ai_memories(*)')
    .eq('user_id', auth.user.id)
    .single();

  if (profileError) return jsonResponse({ error: profileError.message }, 400);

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
  const payload = buildCompactSystemPayload('review_proof', profile, {
    type: 'proof_submitted',
    summary: `Proof submitted for ${quest.title}.`,
    questId: body.quest_id,
  });
  const review = await callAiJson({
    model: defaults.proofModel,
    instructions: [
      'You are THE SYSTEM proof reviewer.',
      'Use the compact System payload and current quest proof only. Do not request full history.',
      'Judge only whether the submitted note/photo/timer proof reasonably supports the quest.',
      'Use simple English in reasoning and system_log. Prefer proof over evidence.',
      'Rejected proof does not fail a quest unless the backend deadline has passed.',
      'Be direct, safe, and non-abusive.',
    ].join(' '),
    input: {
      payload,
      quest: {
        id: quest.id,
        title: quest.title,
        description: quest.description,
        stat_key: quest.stat_key,
        difficulty: quest.difficulty,
        verification_requirements: quest.verification_requirements,
      },
      proof: {
        note: typeof body.note === 'string' ? body.note.slice(0, 1200) : '',
        timer_seconds: body.timer_seconds ?? null,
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
