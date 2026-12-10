CREATE OR REPLACE FUNCTION public.mise_product_key(_name text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
  SELECT lower(regexp_replace(coalesce(_name,''), '^[\s\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]+|[\s\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]+$', '', 'g'))
$$;
CREATE OR REPLACE FUNCTION public.section_product_allergens(_owner uuid, _since timestamp with time zone)
 RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  WITH visible AS (
    SELECT public.mise_product_key(i.payload->>'product') AS k, i.updated_at AS iu,
           (SELECT max(t.updated_at) FROM public.tasks t WHERE t.kitchen_owner=_owner AND t.payload->>'recipeId' = i.payload->>'recipeKey') AS tu
    FROM public.recipe_ingredients i
    WHERE i.kitchen_owner = _owner AND i.deleted_at IS NULL
      AND i.payload->>'recipeKey' IN (SELECT public.section_recipe_keys()))
  SELECT coalesce(jsonb_agg(jsonb_build_object('table','products','id',p.id,'kitchen_owner',p.kitchen_owner,'entity_key',p.entity_key,
    'version',p.version,'updated_at',p.updated_at,'deleted_at',p.deleted_at,
    'payload', jsonb_build_object('allergens', coalesce(p.payload->'allergens','[]'::jsonb)))),'[]'::jsonb)
  FROM public.products p
  WHERE public.my_section() IS NOT NULL AND p.kitchen_owner = _owner AND _owner = public.my_kitchen_owner()
    AND EXISTS (SELECT 1 FROM visible v WHERE v.k = public.mise_product_key(p.entity_key)
      AND (_since IS NULL OR p.updated_at > _since OR v.iu > _since OR v.tu > _since))
$function$;