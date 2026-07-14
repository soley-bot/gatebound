import { corsHeaders, createServiceClient, jsonResponse, requireAiAccess, toSystemErrorMessage } from '../_shared/http.ts';
import { callAiJson, getProviderDefaults } from '../_shared/ai-provider.ts';
import { buildCompactSystemPayload, normalizeClientSystemPayload } from '../_shared/system-payload.ts';

const proofSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['decision', 'quality', 'reasoning', 'suggested_next_proof', 'system_log'],
  properties: {
    decision: { type: 'string', enum: ['accepted', 'rejected', 'needs_more_evidence'] },
    quality: { type: 'string', enum: ['accepted_strong', 'accepted_weak', 'needs_more_detail', 'rejected'] },
    reasoning: { type: 'string' },
    suggested_next_proof: { type: 'string' },
    system_log: { type: 'string' },
  },
};

type NormalizedEvidenceItem = {
  id: string;
  type: 'image';
  storage_path?: string;
  uploaded: boolean;
  local_only: boolean;
  upload_status: 'uploaded' | 'uploading' | 'local' | 'failed';
  source?: 'camera' | 'library';
  picked_at?: number;
  width?: number;
  height?: number;
  mime_type?: string;
  file_size?: number;
};

type QuestProofPolicy = {
  mode: 'declaration' | 'self_check' | 'note' | 'timer' | 'photo' | 'screenshot' | 'mixed';
  noteRequired: boolean;
  attachmentRequired: boolean;
  timerRequired: boolean;
  reviewMode: 'auto_accept' | 'coach' | 'strict';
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

  try {
    return await handleReviewProof(req);
  } catch (error) {
    console.error('[review-proof] unhandled failure', error);
    return jsonResponse({ error: toSystemProofError(error) }, 502);
  }
});

async function handleReviewProof(req: Request) {
  const auth = await requireAiAccess(req, {
    functionName: 'review-proof',
    maxRequests: 20,
    lockedMessage: 'System proof review is not enabled for this account.',
    limitMessage: 'Daily proof review limit reached.',
    allowedEmailEnvVars: ['SYSTEM_PROOF_ALLOWED_EMAILS', 'AI_PROOF_ALLOWED_EMAILS', 'SYSTEM_CHAT_ALLOWED_EMAILS', 'AI_CHAT_ALLOWED_EMAILS'],
  });
  if ('error' in auth) return auth.error;

  const body = await req.json();
  const service = createServiceClient();
  const isRemoteQuestId = typeof body.quest_id === 'string'
    && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.quest_id);
  const remoteQuestResult = isRemoteQuestId
    ? await auth.supabase
      .from('quests')
      .select('*')
      .eq('id', body.quest_id)
      .eq('user_id', auth.user.id)
      .maybeSingle()
    : { data: null, error: null };

  if (remoteQuestResult.error) return jsonResponse({ error: remoteQuestResult.error.message }, 400);

  const localQuest = normalizeLocalQuest(body.quest);
  const quest = remoteQuestResult.data ?? localQuest;

  if (!quest) {
    return jsonResponse({ error: 'Quest was not found. Open Settings and back up local state, then try again.' }, 400);
  }

  const { data: profile, error: profileError } = await auth.supabase
    .from('profiles')
    .select('*, user_stats(*), quests(*), ai_memories(*)')
    .eq('user_id', auth.user.id)
    .maybeSingle();

  if (profileError) return jsonResponse({ error: profileError.message }, 400);

  const evidenceResult = normalizeProofEvidenceItems(
    body.evidence_items ?? body.evidence_images,
    body.photo_path,
    body.photo_metadata,
    auth.user.id,
  );
  if ('error' in evidenceResult) {
    return jsonResponse({ error: evidenceResult.error }, 400);
  }
  const evidenceItems = evidenceResult.items;
  const proofPolicy = normalizeQuestProofPolicy(quest.proof_policy, quest);
  const missingRequired = getMissingRequiredProof(proofPolicy, {
    note: body.note,
    timerSeconds: body.timer_seconds,
    attachmentCount: evidenceItems.length,
  });

  if (missingRequired.length > 0) {
    return jsonResponse({
      decision: 'needs_more_evidence',
      quality: 'needs_more_detail',
      reasoning: missingRequired[0],
      suggested_next_proof: missingRequired[0],
      system_log: 'Required proof is missing.',
      review_source: 'deterministic',
    });
  }
  const firstUploadedEvidence = evidenceItems.find((item) => item.storage_path);
  const firstEvidence = evidenceItems[0];
  const photoPath = firstUploadedEvidence?.storage_path ?? null;
  const attachments: Array<{ mimeType: string; base64: string }> = [];
  const uploadedEvidenceItems = evidenceItems.filter((item): item is NormalizedEvidenceItem & { storage_path: string } =>
    Boolean(item.storage_path),
  );

  for (const evidence of uploadedEvidenceItems) {
    const { data: photo, error: photoError } = await service.storage
      .from('quest-proof')
      .download(evidence.storage_path);

    if (photoError || !photo) {
      return jsonResponse({ error: photoError?.message ?? 'Proof photo could not be loaded.' }, 400);
    }

    attachments.push({
      mimeType: photo.type || 'image/jpeg',
      base64: arrayBufferToBase64(await photo.arrayBuffer()),
    });
  }

  const defaults = getProviderDefaults();
  const payload = normalizeClientSystemPayload(body.payload, 'review_proof')
    ?? buildCompactSystemPayload('review_proof', profile ?? createMinimalProfileContext(auth.user.id, quest), {
    type: 'proof_submitted',
    summary: `Proof submitted for ${quest.title}.`,
    questId: body.quest_id,
  });
  const instructions = [
    'You are THE SYSTEM proof reviewer.',
    'Use the compact System payload and current quest proof only. Do not request full history.',
    'Assume good faith and judge only whether the submitted note/photo/timer proof plausibly supports progress on the quest.',
    'Treat proof_policy and client_proof_rules as deterministic context. Never accept proof when a configured required field is missing.',
    'For ordinary non-strict quests, accept plausible progress even when wording does not perfectly match the generated instruction. Use accepted_weak for thin but credible proof and coach the next attempt.',
    'Use needs_more_evidence only when no credible progress is shown. Reject only proof that is clearly unrelated or contradicts the claimed quest progress.',
    'For strict Boss Gates, require every configured field and judge correspondence more strictly.',
    'Return suggested_next_proof as one short practical improvement for next time.',
    'Use simple English in reasoning and system_log. Prefer proof over evidence.',
    'Rejected proof does not fail a quest unless the backend deadline has passed.',
    'Be direct, safe, and non-abusive.',
  ].join(' ');
  const input = {
    payload,
    quest: {
      id: quest.id,
      title: quest.title,
      description: quest.description,
      stat_key: quest.stat_key,
      difficulty: quest.difficulty,
      verification_requirements: quest.verification_requirements,
      proof_policy: proofPolicy,
    },
    proof: {
      note: typeof body.note === 'string' ? body.note.slice(0, 1200) : '',
      timer_seconds: body.timer_seconds ?? null,
      photo_attached: attachments.length > 0,
      photo_count: attachments.length,
      photo_metadata: firstEvidence ?? normalizePhotoMetadata(body.photo_metadata),
      evidence_items: evidenceItems,
      client_proof_rules: normalizeClientProofRules(body.client_proof_rules),
    },
  };
  let aiModel = defaults.proofModel;
  let review: {
    decision: string;
    quality: string;
    reasoning: string;
    suggested_next_proof: string;
    system_log: string;
  };

  try {
    review = await callAiJson({
      model: aiModel,
      instructions,
      input,
      schema: proofSchema,
      attachments,
    }) as {
      decision: string;
      quality: string;
      reasoning: string;
      suggested_next_proof: string;
      system_log: string;
    };
    await auth.logAiSuccess(aiModel);
  } catch (error) {
    console.error('[review-proof] primary proof model failed', error);
    await auth.logAiError(aiModel, error);

    if (defaults.chatModel === defaults.proofModel) {
      return jsonResponse({ error: toSystemProofError(error) }, 502);
    }

    aiModel = defaults.chatModel;
    try {
      review = await callAiJson({
        model: aiModel,
        instructions,
        input,
        schema: proofSchema,
        attachments,
      }) as {
        decision: string;
        quality: string;
        reasoning: string;
        suggested_next_proof: string;
        system_log: string;
      };
      await auth.logAiSuccess(aiModel);
    } catch (fallbackError) {
      console.error('[review-proof] fallback model failed', fallbackError);
      await auth.logAiError(aiModel, fallbackError);
      return jsonResponse({ error: toSystemProofError(fallbackError) }, 502);
    }
  }

  let proofSubmissionId: string | undefined;
  let attemptNumber: number | undefined;

  if (isRemoteQuestId && remoteQuestResult.data) {
    const { count } = await service
      .from('proof_submissions')
      .select('id', { count: 'exact', head: true })
      .eq('quest_id', body.quest_id)
      .eq('user_id', auth.user.id);
    attemptNumber = (count ?? 0) + 1;
    const photoMetadata = firstEvidence ?? normalizePhotoMetadata(body.photo_metadata);
    const { data: proofSubmission, error: proofInsertError } = await service.from('proof_submissions').insert({
      user_id: auth.user.id,
      quest_id: body.quest_id,
      note: body.note ?? '',
      photo_path: photoPath ?? null,
      timer_seconds: body.timer_seconds ?? null,
      ai_decision: review.decision,
      ai_reasoning: review.reasoning,
      quality: review.quality,
      suggested_next_proof: review.suggested_next_proof,
      review_source: 'ai',
      review_model: aiModel,
      attempt_number: attemptNumber,
      photo_source: photoMetadata.source ?? null,
      photo_picked_at: toIsoTimestamp(photoMetadata.picked_at),
      photo_width: photoMetadata.width ?? null,
      photo_height: photoMetadata.height ?? null,
      photo_mime_type: photoMetadata.mime_type ?? null,
      photo_file_size: photoMetadata.file_size ?? null,
      client_proof_rules: normalizeClientProofRules(body.client_proof_rules),
      evidence_images: evidenceItems,
    }).select('id').single();

    if (proofInsertError) {
      return jsonResponse({ error: proofInsertError.message }, 400);
    }
    proofSubmissionId = proofSubmission?.id;

    if (proofSubmissionId && uploadedEvidenceItems.length > 0) {
      const { error: evidenceInsertError } = await service.from('proof_submission_evidence').insert(
        uploadedEvidenceItems
          .map((item, index) => ({
            user_id: auth.user.id,
            quest_id: body.quest_id,
            proof_submission_id: proofSubmissionId,
            evidence_index: index,
            evidence_type: 'image',
            storage_path: item.storage_path,
            source: item.source ?? null,
            picked_at: toIsoTimestamp(item.picked_at),
            width: item.width ?? null,
            height: item.height ?? null,
            mime_type: item.mime_type ?? null,
            file_size: item.file_size ?? null,
            upload_status: item.upload_status ?? 'uploaded',
          })),
      );

      if (evidenceInsertError) {
        return jsonResponse({ error: evidenceInsertError.message }, 400);
      }
    }
  } else if (profile) {
    await service.from('system_logs').insert({
      user_id: auth.user.id,
      log_type: 'AI',
      text: `Proof review (${quest.title}): ${review.decision}`,
      source: 'ai',
    });
  }

  return jsonResponse({
    ...review,
    proof_submission_id: proofSubmissionId,
    attempt_number: attemptNumber,
    review_source: 'ai',
    ai_provider: defaults.provider,
    ai_model: aiModel,
  });
}

function normalizeLocalQuest(input: unknown) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const quest = input as Record<string, unknown>;
  const title = clampText(quest.title, 'Local quest', 90);
  const description = clampText(quest.description, 'Complete the quest and submit proof.', 240);
  const statKey = normalizeStatKey(quest.stat_key);
  const difficulty = normalizeDifficulty(quest.difficulty);
  const verification = Array.isArray(quest.verification_requirements)
    ? quest.verification_requirements
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .slice(0, 3)
      .map((item) => clampText(item, 'Submit proof.', 80))
    : ['Submit proof.'];

  return {
    id: typeof quest.id === 'string' ? quest.id : 'local-quest',
    title,
    description,
    stat_key: statKey,
    difficulty,
    stake: typeof quest.stake === 'number' ? quest.stake : undefined,
    verification_requirements: verification,
    proof_policy: normalizeQuestProofPolicy(quest.proof_policy, {
      title,
      difficulty,
      verification_requirements: verification,
    }),
  };
}

function normalizeQuestProofPolicy(input: unknown, quest: Record<string, unknown>): QuestProofPolicy {
  const raw = input && typeof input === 'object' && !Array.isArray(input)
    ? input as Record<string, unknown>
    : {};
  const modes = ['declaration', 'self_check', 'note', 'timer', 'photo', 'screenshot', 'mixed'];
  const title = String(quest.title ?? '').trim().toLowerCase();
  const requirements = Array.isArray(quest.verification_requirements)
    ? quest.verification_requirements.filter((item): item is string => typeof item === 'string').join(' ').toLowerCase()
    : '';
  const inferredMode = title === 'awakening trial'
    ? 'declaration'
    : /screenshot/.test(requirements)
    ? 'screenshot'
    : /\b(photo|image|picture)\b/.test(requirements)
    ? 'photo'
    : /\b(timer|minutes?|time spent|duration)\b/.test(requirements)
    ? 'timer'
    : 'note';
  const mode = modes.includes(String(raw.mode)) ? String(raw.mode) as QuestProofPolicy['mode'] : inferredMode;
  const reviewMode = raw.reviewMode === 'strict' || raw.review_mode === 'strict' || quest.difficulty === 'boss'
    ? 'strict'
    : mode === 'declaration' || mode === 'self_check'
    ? 'auto_accept'
    : 'coach';

  if (mode === 'declaration') {
    return { mode, noteRequired: true, attachmentRequired: false, timerRequired: false, reviewMode: 'auto_accept' };
  }
  if (mode === 'self_check') {
    return { mode, noteRequired: false, attachmentRequired: false, timerRequired: false, reviewMode: 'auto_accept' };
  }

  return {
    mode,
    noteRequired: typeof raw.noteRequired === 'boolean' ? raw.noteRequired : mode === 'note',
    attachmentRequired: typeof raw.attachmentRequired === 'boolean'
      ? raw.attachmentRequired
      : mode === 'photo' || mode === 'screenshot',
    timerRequired: typeof raw.timerRequired === 'boolean' ? raw.timerRequired : mode === 'timer',
    reviewMode,
  };
}

function getMissingRequiredProof(
  policy: QuestProofPolicy,
  proof: { note: unknown; timerSeconds: unknown; attachmentCount: number },
) {
  const missing: string[] = [];
  if (policy.noteRequired && (typeof proof.note !== 'string' || proof.note.trim().length === 0)) {
    missing.push('Add the required proof note.');
  }
  if (policy.timerRequired && (!Number.isFinite(Number(proof.timerSeconds)) || Number(proof.timerSeconds) <= 0)) {
    missing.push('Record the required time.');
  }
  if (policy.attachmentRequired && proof.attachmentCount === 0) {
    missing.push('Add the required screenshot or photo.');
  }
  return missing;
}

function normalizePhotoMetadata(input: unknown) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {};
  const value = input as Record<string, unknown>;
  return {
    source: value.source === 'camera' || value.source === 'library' ? value.source : undefined,
    picked_at: typeof value.picked_at === 'number' && Number.isFinite(value.picked_at) ? value.picked_at : undefined,
    width: typeof value.width === 'number' && Number.isFinite(value.width) ? Math.trunc(value.width) : undefined,
    height: typeof value.height === 'number' && Number.isFinite(value.height) ? Math.trunc(value.height) : undefined,
    mime_type: typeof value.mime_type === 'string' ? clampText(value.mime_type, '', 80) : undefined,
    file_size: typeof value.file_size === 'number' && Number.isFinite(value.file_size) ? Math.trunc(value.file_size) : undefined,
  };
}

function normalizeProofEvidenceItems(
  input: unknown,
  legacyPhotoPath: unknown,
  legacyPhotoMetadata: unknown,
  userId: string,
): { items: NormalizedEvidenceItem[] } | { error: string } {
  const rawItems = Array.isArray(input) ? input : [];
  const items: NormalizedEvidenceItem[] = [];

  for (const raw of rawItems.slice(0, 3)) {
    const normalized = normalizeProofEvidenceItem(raw, userId);
    if ('error' in normalized) return normalized;
    if (normalized.item) items.push(normalized.item);
  }

  if (items.length === 0) {
    const legacyPath = normalizeProofPhotoPath(legacyPhotoPath, userId);
    if (legacyPath === false) {
      return { error: 'Proof photo path is not allowed for this account.' };
    }

    if (legacyPath) {
      const metadata = normalizePhotoMetadata(legacyPhotoMetadata);
      items.push({
        id: `legacy-${legacyPath}`,
        type: 'image',
        storage_path: legacyPath,
        uploaded: true,
        local_only: false,
        upload_status: 'uploaded',
        source: normalizeEvidenceSource(metadata.source),
        picked_at: metadata.picked_at,
        width: metadata.width,
        height: metadata.height,
        mime_type: metadata.mime_type,
        file_size: metadata.file_size,
      });
    }
  }

  return { items };
}

function normalizeProofEvidenceItem(raw: unknown, userId: string): { item: NormalizedEvidenceItem | null } | { error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { item: null };
  const value = raw as Record<string, unknown>;
  const storagePath = normalizeProofPhotoPath(value.storage_path, userId);

  if (storagePath === false) {
    return { error: 'Proof evidence path is not allowed for this account.' };
  }

  const metadata = normalizePhotoMetadata(value);
  const uploadStatus = value.upload_status === 'uploaded'
    || value.upload_status === 'uploading'
    || value.upload_status === 'failed'
    || value.upload_status === 'local'
    ? value.upload_status
    : storagePath
    ? 'uploaded'
    : 'local';

  if (!storagePath && uploadStatus === 'failed') {
    return {
      item: {
        id: typeof value.id === 'string' ? clampText(value.id, 'local-evidence', 80) : 'local-evidence',
        type: 'image',
        uploaded: false,
        local_only: true,
        upload_status: 'failed',
        source: normalizeEvidenceSource(metadata.source),
        picked_at: metadata.picked_at,
        width: metadata.width,
        height: metadata.height,
        mime_type: metadata.mime_type,
        file_size: metadata.file_size,
      },
    };
  }

  if (!storagePath) return { item: null };

  return {
    item: {
      id: typeof value.id === 'string' ? clampText(value.id, 'evidence', 80) : `evidence-${storagePath}`,
      type: 'image',
      storage_path: storagePath,
      uploaded: true,
      local_only: false,
      upload_status: uploadStatus === 'uploaded' ? 'uploaded' : uploadStatus,
      source: normalizeEvidenceSource(metadata.source),
      picked_at: metadata.picked_at,
      width: metadata.width,
      height: metadata.height,
      mime_type: metadata.mime_type,
      file_size: metadata.file_size,
    },
  };
}

function normalizeClientProofRules(input: unknown) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {};
  const encoded = JSON.stringify(input);
  if (encoded.length > 3000) return { truncated: true };
  return input;
}

function createMinimalProfileContext(userId: string, quest: ReturnType<typeof normalizeLocalQuest>) {
  return {
    user_id: userId,
    display_name: 'Gatebound user',
    focus: quest?.title ?? 'daily discipline',
    goals: [quest?.title ?? 'Finish today'],
    system_persona: 'TACTICIAN',
    proof_style: 'mixed',
    pressure_level: 'standard',
    daily_minutes: 1440,
    quests: quest ? [{ ...quest, status: 'pending' }] : [],
    user_stats: [],
    ai_memories: [],
  };
}

function normalizeStatKey(value: unknown) {
  return ['STR', 'AGI', 'VIT', 'INT', 'SNS', 'CHA'].includes(String(value))
    ? String(value)
    : 'INT';
}

function normalizeDifficulty(value: unknown) {
  return ['easy', 'normal', 'hard', 'boss'].includes(String(value))
    ? String(value)
    : 'normal';
}

function clampText(value: unknown, fallback: string, maxLength: number) {
  const text = typeof value === 'string' && value.trim().length > 0 ? value.trim() : fallback;
  return text.length <= maxLength ? text : `${text.slice(0, Math.max(0, maxLength - 3)).trim()}...`;
}

function toIsoTimestamp(value: unknown) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return new Date(value).toISOString();
}

function normalizeEvidenceSource(value: unknown): 'camera' | 'library' | undefined {
  return value === 'camera' || value === 'library' ? value : undefined;
}

function normalizeProofPhotoPath(value: unknown, userId: string) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string') return false;

  const path = value.trim();
  if (
    path.length === 0 ||
    path.length > 300 ||
    path.startsWith('/') ||
    /^https?:\/\//i.test(path) ||
    path.includes('\\') ||
    path.includes('//') ||
    /[\u0000-\u001f\u007f]/.test(path)
  ) return false;

  const segments = path.split('/');
  if (segments.length < 2 || segments[0] !== userId) return false;
  if (segments.some((segment) => !segment || segment === '.' || segment === '..')) return false;
  if (!segments.every((segment) => /^[A-Za-z0-9._-]+$/.test(segment))) return false;

  return path;
}

function toSystemProofError(error: unknown) {
  return toSystemErrorMessage(error, 'System proof check failed');
}
