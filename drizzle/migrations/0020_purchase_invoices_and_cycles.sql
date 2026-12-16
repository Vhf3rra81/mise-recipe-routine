CREATE TABLE public.purchase_invoices (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), kitchen_owner uuid NOT NULL, entity_key text NOT NULL, version integer NOT NULL DEFAULT 1, updated_at timestamptz NOT NULL DEFAULT clock_timestamp(), deleted_at timestamptz, payload jsonb NOT NULL DEFAULT '{}', UNIQUE(kitchen_owner,entity_key));
CREATE TABLE public.purchase_cycles (LIKE public.purchase_invoices INCLUDING ALL);
GRANT SELECT,INSERT,UPDATE ON public.purchase_invoices,public.purchase_cycles TO authenticated;
GRANT ALL ON public.purchase_invoices,public.purchase_cycles TO service_role;
ALTER TABLE public.purchase_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_cycles ENABLE ROW LEVEL SECURITY;
DO $do$ DECLARE t text; BEGIN FOREACH t IN ARRAY ARRAY['purchase_invoices','purchase_cycles'] LOOP
EXECUTE format('CREATE POLICY manager_read ON public.%I FOR SELECT TO authenticated USING (kitchen_owner=(select public.my_kitchen_owner()) AND (select public.my_section()) IS NULL)',t);
EXECUTE format('CREATE POLICY manager_insert ON public.%I FOR INSERT TO authenticated WITH CHECK (kitchen_owner=(select public.my_kitchen_owner()) AND (select public.my_section()) IS NULL)',t);
EXECUTE format('CREATE POLICY manager_update ON public.%I FOR UPDATE TO authenticated USING (kitchen_owner=(select public.my_kitchen_owner()) AND (select public.my_section()) IS NULL) WITH CHECK (kitchen_owner=(select public.my_kitchen_owner()) AND (select public.my_section()) IS NULL)',t);
EXECUTE format('CREATE TRIGGER validate_entity BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.validate_kitchen_entity()',t);
EXECUTE format('CREATE TRIGGER lock_entity BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.lock_kitchen_entity_write()',t);
END LOOP;
EXECUTE replace(pg_get_functiondef('public.apply_kitchen_operations(jsonb)'::regprocedure), '''stock_entries'',''productions''', '''stock_entries'',''productions'',''purchase_invoices'',''purchase_cycles''');
EXECUTE replace(pg_get_functiondef('public.kitchen_changes(timestamptz)'::regprocedure), '''stock_entries'',''productions''', '''stock_entries'',''productions'',''purchase_invoices'',''purchase_cycles''');
END $do$;