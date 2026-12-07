CREATE OR REPLACE FUNCTION public.my_section() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT m.email FROM public.kitchen_members m
  JOIN public.kitchen_groups g ON g.id = m.group_id
  WHERE m.user_id = auth.uid() AND g.owner_id <> auth.uid()
    AND m.email IN ('Garde-manger','Entremetier','Saucier','Patisserie','Staff')
  LIMIT 1
$$;
REVOKE EXECUTE ON FUNCTION public.my_section() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.my_section() TO authenticated, service_role;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['day_plans','kitchen_data','productions','products','recipe_ingredients','recipes','stock_entries','stock_movements','tasks','kitchen_sync_receipts'] LOOP
    EXECUTE format('CREATE POLICY "Sections cannot insert" ON public.%I AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK ((SELECT public.my_section()) IS NULL)', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['day_plans','kitchen_data','productions','products','recipe_ingredients','recipes','stock_entries','tasks'] LOOP
    EXECUTE format('CREATE POLICY "Sections cannot update" ON public.%I AS RESTRICTIVE FOR UPDATE TO authenticated USING ((SELECT public.my_section()) IS NULL) WITH CHECK ((SELECT public.my_section()) IS NULL)', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['stock_entries','stock_movements'] LOOP
    EXECUTE format('CREATE POLICY "Sections cannot read stock" ON public.%I AS RESTRICTIVE FOR SELECT TO authenticated USING ((SELECT public.my_section()) IS NULL)', t);
  END LOOP;
END $$;