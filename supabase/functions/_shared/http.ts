import { createClient, type User } from 'npm:@supabase/supabase-js@2';

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

export function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'content-type': 'application/json',
    },
  });
}

export function createUserClient(req: Request) {
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');

  if (!supabaseUrl || !anonKey) {
    throw new Error('Supabase function environment is missing SUPABASE_URL or SUPABASE_ANON_KEY.');
  }

  return createClient(supabaseUrl, anonKey, {
    global: {
      headers: {
        Authorization: req.headers.get('Authorization') ?? '',
      },
    },
  });
}

export function createServiceClient() {
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('Supabase function environment is missing service role configuration.');
  }

  return createClient(supabaseUrl, serviceRoleKey);
}

type UserClient = ReturnType<typeof createUserClient>;
type ServiceClient = ReturnType<typeof createServiceClient>;

type AuthErrorResult = {
  error: Response;
};

type UserAuthResult = {
  supabase: UserClient;
  user: User;
};

type AiAccessResult = UserAuthResult & {
  service: ServiceClient;
  logAiSuccess: (model: string) => Promise<void>;
  logAiError: (model: string, error: unknown) => Promise<void>;
};

export async function requireUser(req: Request): Promise<UserAuthResult | AuthErrorResult> {
  const supabase = createUserClient(req);
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    return { error: jsonResponse({ error: 'Unauthorized' }, 401) };
  }

  return { supabase, user: data.user };
}

type AiAccessOptions = {
  functionName: string;
  maxRequests: number;
  lockedMessage: string;
  limitMessage: string;
  allowedEmailEnvVars?: string[];
};

type AiRequestStatus = 'success' | 'error' | 'limited';

export async function requireAiAccess(req: Request, options: AiAccessOptions): Promise<AiAccessResult | AuthErrorResult> {
  const auth = await requireUser(req);
  if ('error' in auth) return auth;

  const service = createServiceClient();

  if (!await isAiEmailAllowed(auth.user.email, options.allowedEmailEnvVars ?? [], service)) {
    await logAiRequest(service, {
      userId: auth.user.id,
      functionName: options.functionName,
      model: 'none',
      status: 'error',
      error: 'System service access denied by allowlist.',
    });
    return { error: jsonResponse({ error: options.lockedMessage }, 403) };
  }

  const globalAllowed = await enforceGlobalDailyAiLimit(auth.user.id, options.functionName, getGlobalDailyAiLimit(), service);
  if (!globalAllowed) return { error: jsonResponse({ error: 'Daily System service limit reached.' }, 429) };

  const allowed = await enforceDailyAiLimit(auth.user.id, options.functionName, options.maxRequests, service);
  if (!allowed) return { error: jsonResponse({ error: options.limitMessage }, 429) };

  return {
    ...auth,
    service,
    logAiSuccess: (model: string) => logAiRequest(service, {
      userId: auth.user.id,
      functionName: options.functionName,
      model,
      status: 'success',
    }),
    logAiError: (model: string, error: unknown) => logAiRequest(service, {
      userId: auth.user.id,
      functionName: options.functionName,
      model,
      status: 'error',
      error: errorToLogMessage(error),
    }),
  };
}

export async function enforceDailyAiLimit(
  userId: string,
  functionName: string,
  maxRequests: number,
  service = createServiceClient(),
) {
  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);

  const { count, error } = await service
    .from('ai_request_logs')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('function_name', functionName)
    .gte('created_at', since.toISOString());

  if (error) {
    throw error;
  }

  if ((count ?? 0) >= maxRequests) {
    await logAiRequest(service, { userId, functionName, model: 'none', status: 'limited' });
    return false;
  }

  return true;
}

export async function enforceGlobalDailyAiLimit(
  userId: string,
  functionName: string,
  maxRequests: number,
  service = createServiceClient(),
) {
  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);

  const { count, error } = await service
    .from('ai_request_logs')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .neq('model', 'none')
    .gte('created_at', since.toISOString());

  if (error) {
    throw error;
  }

  if ((count ?? 0) >= maxRequests) {
    await logAiRequest(service, {
      userId,
      functionName,
      model: 'none',
      status: 'limited',
      error: 'Global daily System service limit reached.',
    });
    return false;
  }

  return true;
}

export function toSystemErrorMessage(error: unknown, fallback = 'System request failed.') {
  const rawMessage = error instanceof Error ? error.message : String(error ?? fallback);
  const message = rawMessage.trim() || fallback;
  const prefix = fallback.replace(/[.:]+$/, '');

  if (/quota|credits|RESOURCE_EXHAUSTED/i.test(message)) {
    return 'The System service is temporarily at its quota limit. Try again later.';
  }

  if (/not configured|api key/i.test(message)) {
    return 'The System service is not configured on the server.';
  }

  if (/not found|not supported|invalid model/i.test(message)) {
    return 'The System service model is not available on the server.';
  }

  return `${prefix}: ${clampErrorMessage(message)}`;
}

async function logAiRequest(
  service: ReturnType<typeof createServiceClient>,
  request: {
    userId: string;
    functionName: string;
    model: string;
    status: AiRequestStatus;
    error?: string;
  },
) {
  const { error } = await service.from('ai_request_logs').insert({
    user_id: request.userId,
    function_name: request.functionName,
    model: request.model,
    status: request.status,
    error: request.error ?? null,
  });

  if (error) {
    console.error('Failed to log AI request', error);
  }
}

async function isAiEmailAllowed(
  email: string | undefined | null,
  envVars: string[],
  service: ReturnType<typeof createServiceClient>,
) {
  const normalizedEmail = normalizeEmail(email);
  const allowedEmails = getAllowedAiEmails(envVars);

  if (allowedEmails.includes('*')) return true;
  if (!normalizedEmail) return false;
  if (allowedEmails.includes(normalizedEmail)) return true;

  const { data, error } = await service
    .from('ai_allowed_users')
    .select('email')
    .eq('email', normalizedEmail)
    .maybeSingle();

  if (error) {
    if (error.code === '42P01' || /ai_allowed_users|schema cache/i.test(error.message)) {
      return false;
    }
    throw error;
  }

  return Boolean(data);
}

function getAllowedAiEmails(envVars: string[]) {
  const names = [...envVars, 'AI_ALLOWED_EMAILS'];
  const raw = names
    .map((name) => Deno.env.get(name))
    .find((value): value is string => typeof value === 'string' && value.trim().length > 0)
    ?? '';

  return raw
    .split(/[,\s]+/)
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

function errorToLogMessage(error: unknown) {
  const message = error instanceof Error ? error.message : String(error ?? 'Unknown AI request error.');
  return message.length <= 500 ? message : `${message.slice(0, 497)}...`;
}

function getGlobalDailyAiLimit() {
  const raw = Deno.env.get('SYSTEM_DAILY_AI_CAP')
    ?? Deno.env.get('AI_DAILY_CAP')
    ?? Deno.env.get('GLOBAL_AI_DAILY_CAP');
  const value = Number(raw);

  if (!Number.isFinite(value) || value <= 0) {
    return 80;
  }

  return Math.max(1, Math.min(500, Math.floor(value)));
}

function clampErrorMessage(message: string) {
  const systemMessage = message
    .replace(/\bGoogle AI\b/g, 'System service')
    .replace(/\bOpenAI\b/g, 'System service')
    .replace(/\bAI\b/g, 'System service');

  return systemMessage.length <= 180 ? systemMessage : `${systemMessage.slice(0, 177)}...`;
}

function normalizeEmail(email: string | undefined | null) {
  const normalized = email?.trim().toLowerCase();
  return normalized && normalized.includes('@') ? normalized : null;
}
