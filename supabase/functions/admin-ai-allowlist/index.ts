import { corsHeaders, createServiceClient, jsonResponse, requireUser } from '../_shared/http.ts';

type AllowlistRole = 'developer' | 'admin' | 'tester';

type AllowlistAction = 'list' | 'add' | 'remove';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    return await handleAdminAllowlist(req);
  } catch (error) {
    console.error('[admin-ai-allowlist] unhandled failure', error);
    return jsonResponse({ error: error instanceof Error ? error.message : 'Allowlist request failed.' }, 500);
  }
});

async function handleAdminAllowlist(req: Request) {
  const auth = await requireUser(req);
  if ('error' in auth) return auth.error;

  const service = createServiceClient();
  const currentEmail = normalizeEmail(auth.user.email);

  if (!await isAdminEmail(currentEmail, service)) {
    return jsonResponse({ error: 'Developer access is required.' }, 403);
  }

  const body = req.method === 'GET' ? {} : await readJsonBody(req);
  const action = normalizeAction(body.action);

  if (action === 'add') {
    const email = normalizeEmail(body.email);
    const role = normalizeRole(body.role);

    if (!email) return jsonResponse({ error: 'Enter a valid email.' }, 400);

    const { error } = await service
      .from('ai_allowed_users')
      .upsert({
        email,
        role,
        created_by: auth.user.id,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'email' });

    if (error) return jsonResponse({ error: error.message }, 400);
  }

  if (action === 'remove') {
    const email = normalizeEmail(body.email);
    if (!email) return jsonResponse({ error: 'Enter a valid email.' }, 400);
    if (email === currentEmail && !isEmailInEnvList(email, ['GATEBOUND_ADMIN_EMAILS', 'AI_ADMIN_EMAILS'])) {
      return jsonResponse({ error: 'You cannot remove the current developer account from inside the app.' }, 400);
    }

    const { error } = await service
      .from('ai_allowed_users')
      .delete()
      .eq('email', email);

    if (error) return jsonResponse({ error: error.message }, 400);
  }

  return listAllowlist(service);
}

async function listAllowlist(service: ReturnType<typeof createServiceClient>) {
  const { data, error } = await service
    .from('ai_allowed_users')
    .select('email, role, created_at, updated_at')
    .order('created_at', { ascending: true });

  if (error) return jsonResponse({ error: error.message }, 400);

  return jsonResponse({ users: data ?? [] });
}

async function isAdminEmail(
  email: string | null,
  service: ReturnType<typeof createServiceClient>,
) {
  if (!email) return false;
  if (isEmailInEnvList(email, ['GATEBOUND_ADMIN_EMAILS', 'AI_ADMIN_EMAILS'])) return true;

  const { data, error } = await service
    .from('ai_allowed_users')
    .select('role')
    .eq('email', email)
    .maybeSingle();

  if (error) {
    if (error.code === '42P01' || /ai_allowed_users|schema cache/i.test(error.message)) {
      return false;
    }
    throw error;
  }

  return data?.role === 'developer' || data?.role === 'admin';
}

function isEmailInEnvList(email: string, envVars: string[]) {
  const allowed = envVars
    .map((name) => Deno.env.get(name))
    .find((value): value is string => typeof value === 'string' && value.trim().length > 0)
    ?.split(/[,\s]+/)
    .map((item) => normalizeEmail(item))
    .filter((item): item is string => Boolean(item))
    ?? [];

  return allowed.includes('*') || allowed.includes(email);
}

async function readJsonBody(req: Request) {
  try {
    return await req.json();
  } catch {
    return {};
  }
}

function normalizeAction(value: unknown): AllowlistAction {
  return value === 'add' || value === 'remove' ? value : 'list';
}

function normalizeRole(value: unknown): AllowlistRole {
  return value === 'developer' || value === 'admin' || value === 'tester'
    ? value
    : 'tester';
}

function normalizeEmail(value: unknown) {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toLowerCase();
  return normalized.includes('@') && normalized.length <= 254 ? normalized : null;
}
