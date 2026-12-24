import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { generateKey, hashKey, idSchema, keyNameSchema, walkSchema } from './validation.ts';

const headers = { ...corsHeaders, 'Access-Control-Allow-Headers': `${corsHeaders['Access-Control-Allow-Headers']}, x-agent-key`, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers });
  try {
    const url = new URL(req.url);
    const path = url.pathname.split('/agent-api')[1]?.replace(/\/$/, '') || '';
    if (url.search) return json({ error: 'Query parameters are not supported' }, 400);
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } });
    if (path === '/keys' || path.startsWith('/keys/')) {
      const auth = req.headers.get('Authorization');
      if (!auth?.startsWith('Bearer ')) return json({ error: 'Unauthorized' }, 401);
      const client = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
      const { data, error } = await client.auth.getClaims(auth.slice(7));
      if (error || !data?.claims?.sub) return json({ error: 'Unauthorized' }, 401);
      const userId = data.claims.sub;
      if (path === '/keys') {
        if (req.method === 'GET') {
          const result = await admin.from('agent_keys').select('id,name,prefix,created_at,revoked_at').eq('user_id', userId).order('created_at', { ascending: false }).order('id').limit(100);
          if (result.error) throw result.error;
          return json({ keys: result.data });
        }
        if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
        const parsed = keyNameSchema.safeParse(await req.json().catch(() => null));
        if (!parsed.success) return json({ error: parsed.error.flatten() }, 400);
        const key = generateKey();
        const result = await admin.rpc('create_agent_key', { p_user_id: userId, p_name: parsed.data.name, p_prefix: key.slice(0, 12), p_hash: await hashKey(key) });
        if (result.error) throw result.error;
        return json({ id: result.data, key }, 201);
      }
      const id = idSchema.safeParse(path.slice('/keys/'.length));
      if (!id.success) return json({ error: 'Not found' }, 404);
      if (req.method !== 'DELETE') return json({ error: 'Method not allowed' }, 405);
      const result = await admin.from('agent_keys').update({ revoked_at: new Date().toISOString() }).eq('id', id.data).eq('user_id', userId).select('id');
      if (result.error) throw result.error;
      return result.data.length ? json({ revoked: id.data }) : json({ error: 'Not found' }, 404);
    }

    const key = req.headers.get('X-Agent-Key');
    if (!key || !/^llw_[a-f0-9]{64}$/.test(key)) return json({ error: 'Unauthorized' }, 401);
    let action: string;
    let payload: unknown = {};
    if (path === '/walk') {
      if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
      const parsed = walkSchema().safeParse(await req.json().catch(() => null));
      if (!parsed.success) return json({ error: parsed.error.flatten() }, 400);
      action = 'walk'; payload = parsed.data;
    } else if (path === '/status') {
      if (req.method !== 'GET') return json({ error: 'Method not allowed' }, 405);
      action = 'status';
    } else if (path.startsWith('/activity/')) {
      const id = idSchema.safeParse(path.slice('/activity/'.length));
      if (!id.success) return json({ error: 'Not found' }, 404);
      if (req.method !== 'DELETE') return json({ error: 'Method not allowed' }, 405);
      action = 'delete'; payload = { id: id.data };
    } else return json({ error: 'Not found' }, 404);
    const result = await admin.rpc('agent_operation', { p_hash: await hashKey(key), p_action: action, p_payload: payload });
    if (result.error) throw result.error;
    if (result.data.unauthorized) return json({ error: 'Unauthorized' }, 401);
    if (result.data.not_found) return json({ error: 'Not found' }, 404);
    return json(result.data, action === 'walk' ? 201 : 200);
  } catch {
    console.error('Agent API operation failed');
    return json({ error: 'Unable to complete the request. Please try again.' }, 500);
  }
});
