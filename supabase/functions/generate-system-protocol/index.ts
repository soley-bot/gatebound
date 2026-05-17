import { callAiJson, getProviderDefaults } from '../_shared/ai-provider.ts';
import { corsHeaders, createServiceClient, jsonResponse, requireAiAccess } from '../_shared/http.ts';
import { buildCompactSystemPayload } from '../_shared/system-payload.ts';

const TOKEN_BUDGET = {
  protocolMaxBytes: 2600,
  snapshotMaxBytes: 1400,
  eventMaxBytes: 700,
  totalMaxBytes: 5200,
};

const protocolSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['protocol', 'system_log'],
  properties: {
    system_log: { type: 'string', maxLength: 220 },
    protocol: {
      type: 'object',
      additionalProperties: false,
      required: [
        'version',
        'playerClass',
        'currentArc',
        'hiddenTrial',
        'statDoctrine',
        'rankPath',
        'questDoctrine',
        'rewardDoctrine',
        'penaltyDoctrine',
        'proofRules',
        'skillTreeFocus',
        'systemVoice',
        'safetyLimits',
      ],
      properties: {
        version: { type: 'integer' },
        playerClass: { type: 'string', maxLength: 48 },
        currentArc: { type: 'string', maxLength: 72 },
        hiddenTrial: { type: 'string', maxLength: 120 },
        statDoctrine: { type: 'string', maxLength: 180 },
        rankPath: { type: 'array', minItems: 2, maxItems: 4, items: { type: 'string', maxLength: 72 } },
        questDoctrine: { type: 'array', minItems: 2, maxItems: 4, items: { type: 'string', maxLength: 140 } },
        rewardDoctrine: { type: 'array', minItems: 1, maxItems: 3, items: { type: 'string', maxLength: 140 } },
        penaltyDoctrine: { type: 'array', minItems: 1, maxItems: 3, items: { type: 'string', maxLength: 140 } },
        proofRules: { type: 'array', minItems: 2, maxItems: 4, items: { type: 'string', maxLength: 120 } },
        skillTreeFocus: { type: 'array', minItems: 2, maxItems: 4, items: { type: 'string', maxLength: 100 } },
        systemVoice: { type: 'string', maxLength: 180 },
        safetyLimits: { type: 'array', minItems: 2, maxItems: 4, items: { type: 'string', maxLength: 130 } },
      },
    },
  },
};

Deno.serve(async (req) => {
  let logAiError: ((model: string, error: unknown) => Promise<void>) | null = null;
  let aiModel = 'none';

  try {
    if (req.method === 'OPTIONS') {
      return new Response('ok', { headers: corsHeaders });
    }

    const auth = await requireAiAccess(req, {
      functionName: 'generate-system-protocol',
      maxRequests: 3,
      lockedMessage: 'System protocol AI is not enabled for this account.',
      limitMessage: 'Daily System protocol generation limit reached.',
      allowedEmailEnvVars: ['SYSTEM_PROTOCOL_ALLOWED_EMAILS', 'SYSTEM_CHAT_ALLOWED_EMAILS', 'AI_CHAT_ALLOWED_EMAILS'],
    });
    if ('error' in auth) return auth.error;
    logAiError = auth.logAiError;

    const { data: profile, error } = await auth.supabase
      .from('profiles')
      .select('*, user_stats(*), ai_memories(*), quests(*)')
      .eq('user_id', auth.user.id)
      .single();

    if (error) return jsonResponse({ error: error.message }, 400);

    const defaults = getProviderDefaults();
    aiModel = defaults.chatModel;
    const payload = buildCompactSystemPayload('director_update', profile, {
      type: 'profile_scan_completed',
      summary: 'Create the compact global System Protocol for this user.',
    });
    const generated = await callAiJson({
      model: defaults.chatModel,
      instructions: [
        'You are THE SYSTEM director for a self-improvement RPG app.',
        'Create a compact global System setup inspired by manhwa/LitRPG systems: class, current path, hidden trial, rank path, quest rules, proof rules, skill focus, and voice.',
        'Use simple English for all user-facing text. Avoid hard words like calibration, protocol, artifact, directive, transmission, operator, and objective unless absolutely necessary.',
        'Do not include raw history. Keep every field short and useful for future prompts.',
        'The protocol must be safe: no shame, coercion, money punishment, device locks, medical claims, or dangerous advice.',
        'The deterministic app enforces all numeric rewards, penalties, and safety limits.',
      ].join(' '),
      input: payload,
      schema: protocolSchema,
    });
    await auth.logAiSuccess(aiModel);
    const protocol = normalizeProtocol(generated.protocol);
    const service = createServiceClient();
    const { error: updateError } = await service
      .from('profiles')
      .update({ system_protocol: protocol })
      .eq('user_id', auth.user.id);

    if (updateError) return jsonResponse({ error: updateError.message }, 400);

    await service.from('system_logs').insert({
      user_id: auth.user.id,
      log_type: 'AI',
      text: generated.system_log,
      source: 'ai',
    });

    return jsonResponse({
      protocol,
      system_log: generated.system_log,
      ai_provider: defaults.provider,
      ai_model: defaults.chatModel,
    });
  } catch (error) {
    console.error('generate-system-protocol failed', error);
    await logAiError?.(aiModel, error);
    return jsonResponse({
      error: error instanceof Error ? error.message : 'Unknown System protocol generation failure.',
    }, 500);
  }
});

function normalizeProtocol(input: Record<string, unknown>) {
  return {
    version: 1,
    playerClass: clampText(input.playerClass, 'System Operator', 48),
    currentArc: clampText(input.currentArc, 'Foundation Arc', 72),
    hiddenTrial: clampText(input.hiddenTrial, 'Turn effort into proof.', 120),
    statDoctrine: clampText(input.statDoctrine, 'Stats alter quests, skills, proof, and penalties.', 180),
    rankPath: clampList(input.rankPath, ['E: stabilize', 'D: specialize', 'C+: evolve'], 4, 72),
    questDoctrine: clampList(input.questDoctrine, ['Generate arc-specific quests.', 'Prioritize proof.'], 4, 140),
    rewardDoctrine: clampList(input.rewardDoctrine, ['Reward action with proof.'], 3, 140),
    penaltyDoctrine: clampList(input.penaltyDoctrine, ['Use in-app consequences only.'], 3, 140),
    proofRules: clampList(input.proofRules, ['Proof must match the quest.', 'Ask for more proof when needed.'], 4, 120),
    skillTreeFocus: clampList(input.skillTreeFocus, ['Skills evolve from repeated behavior.', 'Stats shape skill efficiency.'], 4, 100),
    systemVoice: clampText(input.systemVoice, 'Direct, safe, and specific.', 180),
    safetyLimits: clampList(input.safetyLimits, ['No dangerous, abusive, financial, medical, or coercive instructions.'], 4, 130),
    tokenBudget: TOKEN_BUDGET,
    updatedAt: Date.now(),
  };
}

function clampText(value: unknown, fallback: string, maxLength: number) {
  const text = typeof value === 'string' && value.trim().length > 0 ? value.trim() : fallback;
  return text.length <= maxLength ? text : `${text.slice(0, Math.max(0, maxLength - 3)).trim()}...`;
}

function clampList(value: unknown, fallback: string[], maxItems: number, maxLength: number) {
  const source = Array.isArray(value) && value.length > 0 ? value : fallback;
  return source
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .slice(0, maxItems)
    .map((item) => clampText(item, '', maxLength));
}
