CREATE TABLE public.usernames (
  user_id uuid PRIMARY KEY,
  username text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX usernames_lower_idx ON public.usernames (lower(username));
GRANT SELECT, INSERT, UPDATE, DELETE ON public.usernames TO authenticated;
GRANT ALL ON public.usernames TO service_role;
ALTER TABLE public.usernames ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own username read" ON public.usernames FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "Own username insert" ON public.usernames FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "Own username update" ON public.usernames FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "Own username delete" ON public.usernames FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));