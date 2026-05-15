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

export async function enforceDailyAiLimit(userId: string, functionName: string, maxRequests: number) {
  const service = createServiceClient();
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
    await service.from('ai_request_logs').insert({
      user_id: userId,
      function_name: functionName,
      model: 'none',
      status: 'limited',
    });
    return false;
  }

  return true;
}
