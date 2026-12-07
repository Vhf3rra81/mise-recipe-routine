CREATE OR REPLACE FUNCTION public.section_recipe_keys()
RETURNS SETOF text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT DISTINCT t.payload->>'recipeId' FROM public.tasks t
  WHERE t.kitchen_owner = public.my_kitchen_owner() AND t.deleted_at IS NULL
    AND coalesce(t.payload->>'section','Garde-manger') = public.my_section()
    AND coalesce(t.payload->>'recipeId','') <> ''
$$;
REVOKE EXECUTE ON FUNCTION public.section_recipe_keys() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.section_recipe_keys() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.section_product_allergens(_owner uuid, _since timestamptz)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object('table','products','id',p.id,'kitchen_owner',p.kitchen_owner,'entity_key',p.entity_key,
    'version',p.version,'updated_at',p.updated_at,'deleted_at',p.deleted_at,
    'payload', jsonb_build_object('allergens', coalesce(p.payload->'allergens','[]'::jsonb)))),'[]'::jsonb)
  FROM public.products p
  WHERE public.my_section() IS NOT NULL AND p.kitchen_owner = _owner AND _owner = public.my_kitchen_owner()
    AND (_since IS NULL OR p.updated_at > _since)
    AND p.entity_key IN (
      SELECT lower(trim(i.payload->>'product')) FROM public.recipe_ingredients i
      WHERE i.kitchen_owner = _owner AND i.deleted_at IS NULL
        AND i.payload->>'recipeKey' IN (SELECT public.section_recipe_keys()))
$$;
REVOKE EXECUTE ON FUNCTION public.section_product_allergens(uuid, timestamptz) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.section_product_allergens(uuid, timestamptz) TO authenticated, service_role;

CREATE POLICY "Sections read own tasks" ON public.tasks AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT public.my_section()) IS NULL OR coalesce(payload->>'section','Garde-manger') = (SELECT public.my_section()));
CREATE POLICY "Sections read linked recipes" ON public.recipes AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT public.my_section()) IS NULL OR entity_key IN (SELECT public.section_recipe_keys()));
CREATE POLICY "Sections read linked ingredients" ON public.recipe_ingredients AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT public.my_section()) IS NULL OR payload->>'recipeKey' IN (SELECT public.section_recipe_keys()));
CREATE POLICY "Sections cannot read" ON public.products AS RESTRICTIVE FOR SELECT TO authenticated USING ((SELECT public.my_section()) IS NULL);
CREATE POLICY "Sections cannot read" ON public.kitchen_data AS RESTRICTIVE FOR SELECT TO authenticated USING ((SELECT public.my_section()) IS NULL);
CREATE POLICY "Sections cannot read" ON public.day_plans AS RESTRICTIVE FOR SELECT TO authenticated USING ((SELECT public.my_section()) IS NULL);
CREATE POLICY "Sections cannot read" ON public.productions AS RESTRICTIVE FOR SELECT TO authenticated USING ((SELECT public.my_section()) IS NULL);
CREATE POLICY "Sections cannot read" ON public.kitchen_sync_receipts AS RESTRICTIVE FOR SELECT TO authenticated USING ((SELECT public.my_section()) IS NULL);

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['tasks','recipes','recipe_ingredients','products','productions','day_plans','kitchen_data','stock_entries','stock_movements','kitchen_sync_receipts'] LOOP
    EXECUTE format('CREATE POLICY "Sections cannot delete" ON public.%I AS RESTRICTIVE FOR DELETE TO authenticated USING ((SELECT public.my_section()) IS NULL)', t);
  END LOOP;
END $$;

CREATE INDEX IF NOT EXISTS tasks_section_idx ON public.tasks (kitchen_owner, (coalesce(payload->>'section','Garde-manger')));
CREATE INDEX IF NOT EXISTS tasks_recipe_id_idx ON public.tasks (kitchen_owner, (payload->>'recipeId'));
CREATE INDEX IF NOT EXISTS recipe_ingredients_recipe_key_idx ON public.recipe_ingredients (kitchen_owner, (payload->>'recipeKey'));

CREATE OR REPLACE FUNCTION public.kitchen_changes(_since timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS jsonb LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
DECLARE owner uuid := public.my_kitchen_owner(); t text; rows jsonb := '[]'; part jsonb; stamp timestamptz;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not signed in'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(owner::text,0));
  stamp := clock_timestamp();
  FOREACH t IN ARRAY ARRAY['recipes','recipe_ingredients','tasks','products','day_plans','stock_entries','productions'] LOOP
    EXECUTE format('SELECT coalesce(jsonb_agg(to_jsonb(e) || jsonb_build_object(''table'',%L)),''[]'') FROM public.%I e WHERE kitchen_owner=$1 AND ($2 IS NULL OR updated_at>$2)',t,t) INTO part USING owner,_since;
    rows := rows || part;
  END LOOP;
  SELECT coalesce(jsonb_agg(public.stock_movement_row(m)),'[]') INTO part FROM public.stock_movements m WHERE m.kitchen_owner=owner AND (_since IS NULL OR m.created_at>_since);
  rows := rows || part;
  IF public.my_section() IS NOT NULL THEN
    rows := rows || public.section_product_allergens(owner, _since);
  END IF;
  RETURN jsonb_build_object('owner',owner,'cursor',stamp,'rows',rows);
END $function$;