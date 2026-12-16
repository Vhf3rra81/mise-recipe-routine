ALTER TABLE public.kitchen_members ADD COLUMN access_expires_at timestamptz;
UPDATE public.kitchen_members SET access_expires_at = now() + interval '7 days'
  WHERE email IN ('Chefe Executivo','Sous-Chef','Garde-manger','Entremetier','Saucier','Patisserie','Staff');
ALTER TABLE public.kitchen_sync_receipts ADD COLUMN created_by uuid DEFAULT auth.uid();

-- An expired profile access resolves to no kitchen at all, so every kitchen policy denies it.
CREATE OR REPLACE FUNCTION public.my_kitchen_owner() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN EXISTS (SELECT 1 FROM public.kitchen_members m
      WHERE m.user_id = (SELECT auth.uid()) AND m.access_expires_at <= now()) THEN NULL
    ELSE coalesce((SELECT g.owner_id FROM public.kitchen_members m JOIN public.kitchen_groups g ON g.id = m.group_id
      WHERE m.user_id = (SELECT auth.uid())), (SELECT auth.uid())) END
$$;

CREATE OR REPLACE FUNCTION public.my_section() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT m.email FROM public.kitchen_members m
  JOIN public.kitchen_groups g ON g.id = m.group_id
  WHERE m.user_id = auth.uid() AND g.owner_id <> auth.uid()
    AND m.email IN ('Sous-Chef','Garde-manger','Entremetier','Saucier','Patisserie','Staff')
  LIMIT 1
$$;

-- Sous-Chef: every recipe. Other profiles: recipes of their own section plus those their tasks use.
CREATE OR REPLACE FUNCTION public.section_recipe_keys()
RETURNS SETOF text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT r.entity_key FROM public.recipes r
  WHERE r.kitchen_owner = public.my_kitchen_owner()
    AND (public.my_section() = 'Sous-Chef' OR r.payload->>'section' = public.my_section())
  UNION
  SELECT t.payload->>'recipeId' FROM public.tasks t
  WHERE t.kitchen_owner = public.my_kitchen_owner() AND t.deleted_at IS NULL
    AND coalesce(t.payload->>'section','Garde-manger') = public.my_section()
    AND coalesce(t.payload->>'recipeId','') <> ''
$$;

DROP POLICY "Sections read own tasks" ON public.tasks;
CREATE POLICY "Sections read own tasks" ON public.tasks AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT public.my_section()) IS NULL OR (SELECT public.my_section()) = 'Sous-Chef'
    OR coalesce(payload->>'section','Garde-manger') = (SELECT public.my_section()));

DROP POLICY "Sections read linked recipes" ON public.recipes;
CREATE POLICY "Sections read linked recipes" ON public.recipes AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT public.my_section()) IS NULL OR (SELECT public.my_section()) = 'Sous-Chef'
    OR payload->>'section' = (SELECT public.my_section())
    OR entity_key IN (SELECT public.section_recipe_keys()));

DROP POLICY "Sections cannot read" ON public.day_plans;
CREATE POLICY "Sections cannot read" ON public.day_plans AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT public.my_section()) IS NULL OR (SELECT public.my_section()) IN ('Sous-Chef','Patisserie'));

DROP POLICY "Sections cannot insert" ON public.tasks;
CREATE POLICY "Sections cannot insert" ON public.tasks AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.my_section()) IS NULL OR (SELECT public.my_section()) = 'Sous-Chef'
    OR ((SELECT public.my_section()) = 'Patisserie' AND payload->>'section' = 'Patisserie'));

DROP POLICY "Sections cannot insert" ON public.recipes;
CREATE POLICY "Sections cannot insert" ON public.recipes AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.my_section()) IS NULL OR (SELECT public.my_section()) = 'Sous-Chef'
    OR ((SELECT public.my_section()) = 'Patisserie' AND payload->>'section' = 'Patisserie'));

DROP POLICY "Sections cannot insert" ON public.recipe_ingredients;
CREATE POLICY "Sections cannot insert" ON public.recipe_ingredients AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.my_section()) IS NULL
    OR ((SELECT public.my_section()) IN ('Sous-Chef','Patisserie') AND payload->>'recipeKey' IN (SELECT public.section_recipe_keys())));

DROP POLICY "Sections cannot insert" ON public.kitchen_sync_receipts;
CREATE POLICY "Sections cannot insert" ON public.kitchen_sync_receipts AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.my_section()) IS NULL OR (SELECT public.my_section()) IN ('Sous-Chef','Patisserie'));

DROP POLICY "Sections cannot read" ON public.kitchen_sync_receipts;
CREATE POLICY "Sections cannot read" ON public.kitchen_sync_receipts AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT public.my_section()) IS NULL OR created_by = (SELECT auth.uid()));