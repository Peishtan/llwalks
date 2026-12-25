import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { GatewayError, PaymentRequiredError, RateLimitError, streamResponse } from 'npm:@lovable.dev/ai-gateway@0.4.1';
import type {} from '../_shared/ai-gateway/models.d.ts';
import {
  type ActivityRow, INSTRUCTIONS, MAX_PATTERNS, OUTPUT_SCHEMA, countAccidents, inSeattleMonth, monthWindow, patternsSchema, recordLines, requestSchema, summaryState,
} from './summary.ts';

const headers = { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });
const PAGE = 1000;

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    const auth = req.headers.get('Authorization');
    if (!auth?.startsWith('Bearer ')) return json({ error: 'Sign in to summarize accidents.' }, 401);
    // Caller-scoped client: row-level security limits every read to the signed-in person's own records.
    const client = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } }, auth: { persistSession: false, autoRefreshToken: false } });
    const { data: claims, error: claimsError } = await client.auth.getClaims(auth.slice(7));
    const userId = claims?.claims?.sub;
    if (claimsError || !userId || claims.claims.role !== 'authenticated') return json({ error: 'Sign in to summarize accidents.' }, 401);

    const parsed = requestSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: 'Choose a valid month.', fields: parsed.error.flatten() }, 400);
    const { month } = parsed.data;

    const { from, to } = monthWindow(month);
    const rows: ActivityRow[] = [];
    for (let offset = 0; offset < PAGE * 5; ) {
      const page = await client.from('activity_log').select('activity_type,weather,logged_at,accident,notes')
        .eq('user_id', userId).gte('logged_at', from).lt('logged_at', to)
        .order('logged_at').order('id').range(offset, offset + PAGE - 1);
      if (page.error) throw page.error;
      rows.push(...page.data);
      if (page.data.length === 0) break;
      offset += page.data.length;
    }
    const monthRows = inSeattleMonth(rows, month);
    const accidents = countAccidents(monthRows);
    const state = summaryState(accidents);
    if (state !== 'ready') return json({ status: state, accidents });

    let text = '';
    let completed = false;
    try {
      const stream = await streamResponse({
        model: 'openai/gpt-6-astra',
        instructions: INSTRUCTIONS,
        input: [{ role: 'user', content: `Month: ${month}\nIndoor accidents this month: ${accidents}\nRecords:\n${recordLines(monthRows)}` }],
        reasoning: { effort: 'low' },
        text: { format: { type: 'json_schema', name: 'accident_patterns', schema: OUTPUT_SCHEMA, strict: true } },
      });
      for await (const event of stream) {
        if (event.type === 'response.output_text.delta') text += event.delta;
        else if (event.type === 'response.completed') completed = true;
      }
    } catch (err) {
      if (!(err instanceof GatewayError)) throw err;
      console.error('Accident summary AI call failed', JSON.stringify({ code: err.code, status: err.httpStatus, outcome: err.outcome, ids: err.ids }));
      if (err.remote?.code === 'content_filter') return json({ error: 'The AI could not summarize these records.' }, 422);
      if (err instanceof PaymentRequiredError) return json({ error: 'AI usage has run out for this app. Add AI credits, then try again.' }, 402);
      if (err instanceof RateLimitError) return json({ error: 'The AI is busy right now. Please try again in a minute.' }, 429);
      return json({ error: 'The AI summary is unavailable right now. Please try again.' }, 502);
    }
    let result: ReturnType<typeof patternsSchema.safeParse> | null = null;
    if (completed) {
      try { result = patternsSchema.safeParse(JSON.parse(text)); } catch { result = null; }
    }
    if (!result?.success) {
      console.error('Accident summary AI reply was incomplete or malformed');
      return json({ error: 'The AI summary came back incomplete. Please try again.' }, 502);
    }
    return json({ status: 'ready', accidents, patterns: result.data.patterns.slice(0, MAX_PATTERNS) });
  } catch {
    console.error('Accident summary failed');
    return json({ error: 'Unable to summarize right now. Please try again.' }, 500);
  }
});
