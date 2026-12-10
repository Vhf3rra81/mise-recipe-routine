CREATE OR REPLACE FUNCTION public.record_login_failure(_key text, _max integer, _window_ms bigint, _steps_ms bigint[])
RETURNS timestamptz
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  r public.login_attempts%ROWTYPE;
  n timestamptz := now();
  fresh boolean;
  f integer;
  s integer;
  b timestamptz;
  step bigint;
BEGIN
  INSERT INTO public.login_attempts(key, failures, window_start, strikes, blocked_until, updated_at)
  VALUES (_key, 0, n, 0, NULL, n) ON CONFLICT (key) DO NOTHING;
  SELECT * INTO r FROM public.login_attempts WHERE key = _key FOR UPDATE;
  -- strikes decay after 24 hours without failures
  s := CASE WHEN n - r.updated_at >= interval '24 hours' THEN 0 ELSE r.strikes END;
  fresh := r.failures = 0 OR n - r.window_start >= make_interval(secs => _window_ms / 1000.0);
  f := (CASE WHEN fresh THEN 0 ELSE r.failures END) + 1;
  b := CASE WHEN r.blocked_until > n THEN r.blocked_until ELSE NULL END;
  IF f >= _max THEN
    step := _steps_ms[LEAST(s + 1, array_length(_steps_ms, 1))];
    UPDATE public.login_attempts SET failures = 0, window_start = n, strikes = s + 1,
      blocked_until = n + make_interval(secs => step / 1000.0), updated_at = n WHERE key = _key
      RETURNING blocked_until INTO b;
  ELSE
    UPDATE public.login_attempts SET failures = f, window_start = CASE WHEN fresh THEN n ELSE r.window_start END,
      strikes = s, blocked_until = b, updated_at = n WHERE key = _key;
  END IF;
  RETURN b;
END $$;
REVOKE ALL ON FUNCTION public.record_login_failure(text, integer, bigint, bigint[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_login_failure(text, integer, bigint, bigint[]) TO service_role;