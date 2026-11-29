CREATE TABLE public.kitchen_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL UNIQUE,
  name text NOT NULL DEFAULT 'A minha cozinha',
  code text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.kitchen_groups TO authenticated;
GRANT ALL ON public.kitchen_groups TO service_role;
ALTER TABLE public.kitchen_groups ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.kitchen_members (
  group_id uuid NOT NULL REFERENCES public.kitchen_groups(id) ON DELETE CASCADE,
  user_id uuid NOT NULL UNIQUE,
  email text NOT NULL DEFAULT '',
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id, user_id)
);
GRANT SELECT, DELETE ON public.kitchen_members TO authenticated;
GRANT ALL ON public.kitchen_members TO service_role;
ALTER TABLE public.kitchen_members ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.my_group_ids() RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT id FROM public.kitchen_groups WHERE owner_id = (SELECT auth.uid())
  UNION SELECT group_id FROM public.kitchen_members WHERE user_id = (SELECT auth.uid())
$$;
CREATE OR REPLACE FUNCTION public.my_kitchen_owner() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce((SELECT g.owner_id FROM public.kitchen_members m JOIN public.kitchen_groups g ON g.id = m.group_id
    WHERE m.user_id = (SELECT auth.uid())), (SELECT auth.uid()))
$$;
REVOKE EXECUTE ON FUNCTION public.my_group_ids() FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.my_kitchen_owner() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.my_group_ids() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.my_kitchen_owner() TO authenticated, service_role;

CREATE POLICY "Groups visible to members" ON public.kitchen_groups FOR SELECT TO authenticated
  USING (id IN (SELECT public.my_group_ids()));
CREATE POLICY "Members visible in group" ON public.kitchen_members FOR SELECT TO authenticated
  USING (group_id IN (SELECT public.my_group_ids()));
CREATE POLICY "Owner removes or member leaves" ON public.kitchen_members FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()) OR group_id IN (SELECT id FROM public.kitchen_groups WHERE owner_id = (SELECT auth.uid())));

CREATE OR REPLACE FUNCTION public.create_kitchen_group(_name text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c text; uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'not signed in'; END IF;
  IF EXISTS (SELECT 1 FROM kitchen_members WHERE user_id = uid) THEN RAISE EXCEPTION 'already member'; END IF;
  SELECT code INTO c FROM kitchen_groups WHERE owner_id = uid;
  IF c IS NOT NULL THEN RETURN c; END IF;
  LOOP
    c := 'MISE-' || lpad((floor(random() * 1000000))::int::text, 6, '0');
    EXIT WHEN NOT EXISTS (SELECT 1 FROM kitchen_groups WHERE code = c);
  END LOOP;
  INSERT INTO kitchen_groups (owner_id, name, code) VALUES (uid, coalesce(nullif(trim(_name), ''), 'A minha cozinha'), c);
  RETURN c;
END $$;
CREATE OR REPLACE FUNCTION public.join_kitchen_group(_code text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE g uuid; uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'not signed in'; END IF;
  IF EXISTS (SELECT 1 FROM kitchen_groups WHERE owner_id = uid) THEN RAISE EXCEPTION 'owner'; END IF;
  SELECT id INTO g FROM kitchen_groups WHERE code = upper(trim(_code));
  IF g IS NULL THEN RETURN false; END IF;
  INSERT INTO kitchen_members (group_id, user_id, email)
    VALUES (g, uid, coalesce(auth.jwt()->>'email', ''))
    ON CONFLICT (user_id) DO NOTHING;
  RETURN EXISTS (SELECT 1 FROM kitchen_members WHERE user_id = uid AND group_id = g);
END $$;
REVOKE EXECUTE ON FUNCTION public.create_kitchen_group(text) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.join_kitchen_group(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.create_kitchen_group(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_kitchen_group(text) TO authenticated;

DROP POLICY "Own kitchen read" ON public.kitchen_data;
DROP POLICY "Own kitchen update" ON public.kitchen_data;
DROP POLICY "Own kitchen insert" ON public.kitchen_data;
CREATE POLICY "Kitchen read" ON public.kitchen_data FOR SELECT TO authenticated
  USING (user_id = (SELECT public.my_kitchen_owner()));
CREATE POLICY "Kitchen update" ON public.kitchen_data FOR UPDATE TO authenticated
  USING (user_id = (SELECT public.my_kitchen_owner())) WITH CHECK (user_id = (SELECT public.my_kitchen_owner()));
CREATE POLICY "Kitchen insert" ON public.kitchen_data FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT public.my_kitchen_owner()));