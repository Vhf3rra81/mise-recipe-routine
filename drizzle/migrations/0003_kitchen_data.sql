CREATE TABLE public.kitchen_data (
  user_id uuid PRIMARY KEY,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.kitchen_data TO authenticated;
GRANT ALL ON public.kitchen_data TO service_role;
ALTER TABLE public.kitchen_data ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own kitchen read" ON public.kitchen_data FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Own kitchen insert" ON public.kitchen_data FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Own kitchen update" ON public.kitchen_data FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));