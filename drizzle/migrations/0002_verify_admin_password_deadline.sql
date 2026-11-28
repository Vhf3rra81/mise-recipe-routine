CREATE OR REPLACE FUNCTION public.admin_password_deadline()
RETURNS timestamptz LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public
AS $$
  SELECT max(to_timestamp(stamp) + interval '1 hour') FROM (
    SELECT CASE WHEN entry->>'method' = 'password' AND (entry->>'timestamp') ~ '^[0-9]+(\.[0-9]+)?$'
      THEN (entry->>'timestamp')::double precision ELSE NULL END AS stamp
    FROM jsonb_array_elements(coalesce(auth.jwt()->'amr', '[]'::jsonb)) AS entry
  ) AS password_auth WHERE stamp <= extract(epoch FROM now())
$$;
REVOKE EXECUTE ON FUNCTION public.admin_password_deadline() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_password_deadline() TO authenticated, service_role;
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
    AND (_role <> 'admin' OR coalesce(
      _user_id = (SELECT auth.uid()) AND (SELECT public.admin_password_deadline()) > now(), false))
$$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;
DO $$
DECLARE
  admin_id uuid;
  original_claims text := current_setting('request.jwt.claims', true);
  stamp bigint := floor(extract(epoch FROM now()));
BEGIN
  SELECT user_id INTO admin_id FROM public.user_roles WHERE role = 'admin' LIMIT 1;
  IF admin_id IS NULL THEN RAISE EXCEPTION 'An administrator is required for session tests'; END IF;
  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', admin_id, 'amr', jsonb_build_array(jsonb_build_object('method','password','timestamp',stamp - 3599)))::text, true);
  IF public.has_role(admin_id, 'admin') IS DISTINCT FROM true THEN RAISE EXCEPTION 'Admin must be allowed before one hour'; END IF;
  IF public.current_admin_session_deadline() IS DISTINCT FROM to_timestamp(stamp) + interval '1 second' THEN RAISE EXCEPTION 'Deadline must remain anchored to password authentication'; END IF;
  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', admin_id, 'amr', jsonb_build_array(jsonb_build_object('method','password','timestamp',stamp - 3600)))::text, true);
  IF public.has_role(admin_id, 'admin') IS DISTINCT FROM false THEN RAISE EXCEPTION 'Admin must be rejected once one hour has elapsed'; END IF;
  IF public.current_admin_session_deadline() IS NOT NULL THEN RAISE EXCEPTION 'Expired session cannot provide an admin deadline'; END IF;
  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', admin_id, 'iat', stamp, 'amr', jsonb_build_array(jsonb_build_object('method','password','timestamp',stamp - 3601)))::text, true);
  IF public.has_role(admin_id, 'admin') IS DISTINCT FROM false THEN RAISE EXCEPTION 'A refreshed JWT cannot extend the password deadline'; END IF;
  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', admin_id, 'amr', jsonb_build_array(jsonb_build_object('method','otp','timestamp',stamp)))::text, true);
  IF public.has_role(admin_id, 'admin') IS DISTINCT FROM false THEN RAISE EXCEPTION 'An OTP cannot replace password authentication'; END IF;
  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', admin_id, 'amr', jsonb_build_array(jsonb_build_object('method','password','timestamp',stamp + 2)))::text, true);
  IF public.has_role(admin_id, 'admin') IS DISTINCT FROM false THEN RAISE EXCEPTION 'Future authentication times must fail closed'; END IF;
  PERFORM set_config('request.jwt.claims', coalesce(original_claims, '{}'), true);
END $$;