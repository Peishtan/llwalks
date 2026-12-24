CREATE TABLE public.agent_keys (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, name text NOT NULL, prefix text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), revoked_at timestamptz);
CREATE INDEX agent_keys_owner_created_idx ON public.agent_keys(user_id, created_at DESC);
GRANT SELECT ON public.agent_keys TO authenticated;
GRANT ALL ON public.agent_keys TO service_role;
ALTER TABLE public.agent_keys ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read key metadata" ON public.agent_keys FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE TABLE public.agent_key_secrets (key_id uuid PRIMARY KEY REFERENCES public.agent_keys(id) ON DELETE CASCADE, key_hash text UNIQUE NOT NULL);
GRANT ALL ON public.agent_key_secrets TO service_role;
ALTER TABLE public.agent_key_secrets ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.create_agent_key(p_user_id uuid, p_name text, p_prefix text, p_hash text) RETURNS uuid LANGUAGE plpgsql SET search_path = public AS $$ DECLARE v_id uuid; BEGIN INSERT INTO public.agent_keys(user_id,name,prefix) VALUES(p_user_id,p_name,p_prefix) RETURNING id INTO v_id; INSERT INTO public.agent_key_secrets(key_id,key_hash) VALUES(v_id,p_hash); RETURN v_id; END $$;
REVOKE ALL ON FUNCTION public.create_agent_key(uuid,text,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_agent_key(uuid,text,text,text) TO service_role;
CREATE FUNCTION public.agent_operation(p_hash text, p_action text, p_payload jsonb DEFAULT '{}'::jsonb) RETURNS jsonb LANGUAGE plpgsql SET search_path = public AS $$
DECLARE v_user uuid; v_key uuid; v_time timestamptz; v_today date := (now() AT TIME ZONE 'America/Los_Angeles')::date; v_result jsonb; v_streak integer; v_days jsonb;
BEGIN
SELECT k.user_id,k.id INTO v_user,v_key FROM public.agent_keys k JOIN public.agent_key_secrets s ON s.key_id=k.id WHERE s.key_hash=p_hash AND k.revoked_at IS NULL FOR SHARE OF k;
IF v_user IS NULL THEN RETURN jsonb_build_object('unauthorized',true); END IF;
IF p_action='walk' THEN
IF p_payload->>'weather' IS NULL OR p_payload->>'weather' NOT IN ('sun','cloudy','rain','snow') THEN RAISE EXCEPTION 'Invalid weather'; END IF;
v_time := CASE WHEN p_payload->>'date' IS NULL THEN now() ELSE ((p_payload->>'date')::date + time '12:00') AT TIME ZONE 'America/Los_Angeles' END;
IF (v_time AT TIME ZONE 'America/Los_Angeles')::date > v_today OR length(coalesce(p_payload->>'notes','')) > 1000 THEN RAISE EXCEPTION 'Invalid walk'; END IF;
WITH inserted AS (INSERT INTO public.activity_log(user_id,activity_type,weather,logged_at,notes) SELECT v_user,t,p_payload->>'weather',v_time,CASE WHEN t='walk' THEN nullif(p_payload->>'notes','') END FROM unnest(ARRAY['walk'] || CASE WHEN (p_payload->>'peed')::boolean THEN ARRAY['pee'] ELSE ARRAY[]::text[] END || CASE WHEN (p_payload->>'pooped')::boolean THEN ARRAY['poop'] ELSE ARRAY[]::text[] END) t RETURNING id,activity_type,weather,logged_at,notes) SELECT jsonb_agg(to_jsonb(inserted)) INTO v_result FROM inserted;
RETURN jsonb_build_object('activities',v_result);
ELSIF p_action='status' THEN
SELECT coalesce(jsonb_agg(to_jsonb(a) ORDER BY a.logged_at DESC,a.id),'[]'::jsonb) INTO v_result FROM (SELECT id,activity_type,weather,logged_at,notes FROM public.activity_log WHERE user_id=v_user AND (logged_at AT TIME ZONE 'America/Los_Angeles')::date=v_today) a;
SELECT coalesce(jsonb_agg(d ORDER BY d),'[]'::jsonb) INTO v_days FROM (SELECT DISTINCT extract(day FROM logged_at AT TIME ZONE 'America/Los_Angeles')::integer d FROM public.activity_log WHERE user_id=v_user AND activity_type='walk' AND date_trunc('month',logged_at AT TIME ZONE 'America/Los_Angeles')=date_trunc('month',v_today::timestamp)) days;
WITH days AS (SELECT DISTINCT (logged_at AT TIME ZONE 'America/Los_Angeles')::date d FROM public.activity_log WHERE user_id=v_user AND activity_type='walk' AND (logged_at AT TIME ZONE 'America/Los_Angeles')::date<=v_today), ranked AS (SELECT d,row_number() OVER(ORDER BY d DESC)::integer n FROM days) SELECT count(*)::integer INTO v_streak FROM ranked WHERE d=v_today-(n-1);
RETURN jsonb_build_object('date',v_today,'timezone','America/Los_Angeles','activities',v_result,'month',to_char(v_today,'YYYY-MM'),'walked_days',v_days,'streak',v_streak);
ELSIF p_action='delete' THEN
DELETE FROM public.activity_log WHERE id=(p_payload->>'id')::uuid AND user_id=v_user RETURNING jsonb_build_object('deleted',id) INTO v_result;
RETURN coalesce(v_result,jsonb_build_object('not_found',true));
END IF;
RAISE EXCEPTION 'Unknown action';
END $$;
REVOKE ALL ON FUNCTION public.agent_operation(text,text,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.agent_operation(text,text,jsonb) TO service_role;