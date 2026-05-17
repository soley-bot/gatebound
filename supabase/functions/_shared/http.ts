import { createClient } from 'npm:@supabase/supabase-js@2';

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

export async function requireUser(req: Request) {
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

export async function requireAiAccess(req: Request, options: AiAccessOptions) {
  const auth = await requireUser(req);
  if ('error' in auth) return auth;

  const service = createServiceClient();

  if (!await isAiEmailAllowed(auth.user.email, options.allowedEmailEnvVars ?? [], service)) {
    await logAiRequest(service, {
      userId: auth.user.id,
      functionName: options.functionName,
      model: 'none',
      status: 'error',
      error: 'AI access denied by allowlist.',
    });
    return { error: jsonResponse({ error: options.lockedMessage }, 403) };
  }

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

function normalizeEmail(email: string | undefined | null) {
  const normalized = email?.trim().toLowerCase();
  return normalized && normalized.includes('@') ? normalized : null;
}
