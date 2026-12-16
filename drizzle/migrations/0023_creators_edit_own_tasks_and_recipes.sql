-- Recipes a creator profile may write to: all for the Sous-Chef, its own section's for the Chef de Pâtisserie.
CREATE OR REPLACE FUNCTION public.section_own_recipe_keys()
RETURNS SETOF text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT r.entity_key FROM public.recipes r
  WHERE r.kitchen_owner = public.my_kitchen_owner()
    AND (public.my_section() = 'Sous-Chef' OR (public.my_section() = 'Patisserie' AND r.payload->>'section' = 'Patisserie'))
$$;
REVOKE EXECUTE ON FUNCTION public.section_own_recipe_keys() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.section_own_recipe_keys() TO authenticated, service_role;

DROP POLICY "Sections cannot insert" ON public.recipe_ingredients;
CREATE POLICY "Sections cannot insert" ON public.recipe_ingredients AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.my_section()) IS NULL OR payload->>'recipeKey' IN (SELECT public.section_own_recipe_keys()));

DROP POLICY "Sections cannot update" ON public.recipe_ingredients;
CREATE POLICY "Sections cannot update" ON public.recipe_ingredients AS RESTRICTIVE FOR UPDATE TO authenticated
  USING ((SELECT public.my_section()) IS NULL OR payload->>'recipeKey' IN (SELECT public.section_own_recipe_keys()))
  WITH CHECK ((SELECT public.my_section()) IS NULL OR payload->>'recipeKey' IN (SELECT public.section_own_recipe_keys()));

DROP POLICY "Sections cannot update" ON public.tasks;
CREATE POLICY "Sections cannot update" ON public.tasks AS RESTRICTIVE FOR UPDATE TO authenticated
  USING ((SELECT public.my_section()) IS NULL OR (SELECT public.my_section()) = 'Sous-Chef'
    OR ((SELECT public.my_section()) = 'Patisserie' AND coalesce(payload->>'section','Garde-manger') = 'Patisserie'))
  WITH CHECK ((SELECT public.my_section()) IS NULL OR (SELECT public.my_section()) = 'Sous-Chef'
    OR ((SELECT public.my_section()) = 'Patisserie' AND payload->>'section' = 'Patisserie'));

DROP POLICY "Sections cannot update" ON public.recipes;
CREATE POLICY "Sections cannot update" ON public.recipes AS RESTRICTIVE FOR UPDATE TO authenticated
  USING ((SELECT public.my_section()) IS NULL OR (SELECT public.my_section()) = 'Sous-Chef'
    OR ((SELECT public.my_section()) = 'Patisserie' AND payload->>'section' = 'Patisserie'))
  WITH CHECK ((SELECT public.my_section()) IS NULL OR (SELECT public.my_section()) = 'Sous-Chef'
    OR ((SELECT public.my_section()) = 'Patisserie' AND payload->>'section' = 'Patisserie'));