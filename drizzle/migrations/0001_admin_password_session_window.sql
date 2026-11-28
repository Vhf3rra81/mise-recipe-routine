CREATE OR REPLACE FUNCTION public.admin_password_deadline()
RETURNS timestamptz
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public
AS $$
  SELECT max(to_timestamp((entry->>'timestamp')::double precision) + interval '1 hour')
  FROM jsonb_array_elements(coalesce(auth.jwt()->'amr', '[]'::jsonb)) AS entry
  WHERE entry->>'method' = 'password'
    AND (entry->>'timestamp') ~ '^[0-9]+(\.[0-9]+)?$'
$$;
REVOKE EXECUTE ON FUNCTION public.admin_password_deadline() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_password_deadline() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
    AND (_role <> 'admin' OR (
      _user_id = (SELECT auth.uid())
      AND (SELECT public.admin_password_deadline()) > now()
    ))
$$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.current_admin_session_deadline()
RETURNS timestamptz LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT public.admin_password_deadline()
  WHERE public.has_role((SELECT auth.uid()), 'admin')
$$;
REVOKE EXECUTE ON FUNCTION public.current_admin_session_deadline() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_admin_session_deadline() TO authenticated, service_role;