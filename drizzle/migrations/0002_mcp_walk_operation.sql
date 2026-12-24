CREATE OR REPLACE FUNCTION public.mcp_walk_operation(p_action text, p_payload jsonb DEFAULT '{}'::jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public'
AS $function$
DECLARE v_user uuid := auth.uid(); v_time timestamptz; v_today date := (now() AT TIME ZONE 'America/Los_Angeles')::date; v_result jsonb; v_streak integer; v_days jsonb;
BEGIN
IF v_user IS NULL THEN RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000'; END IF;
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
END $function$;

REVOKE ALL ON FUNCTION public.mcp_walk_operation(text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mcp_walk_operation(text, jsonb) TO authenticated;