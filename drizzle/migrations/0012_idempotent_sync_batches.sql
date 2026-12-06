CREATE TABLE public.kitchen_sync_receipts (id uuid PRIMARY KEY, kitchen_owner uuid NOT NULL DEFAULT public.my_kitchen_owner(), result jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT,INSERT ON public.kitchen_sync_receipts TO authenticated;
GRANT ALL ON public.kitchen_sync_receipts TO service_role;
ALTER TABLE public.kitchen_sync_receipts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Kitchen read" ON public.kitchen_sync_receipts FOR SELECT TO authenticated USING (kitchen_owner=(SELECT public.my_kitchen_owner()));
CREATE POLICY "Kitchen insert" ON public.kitchen_sync_receipts FOR INSERT TO authenticated WITH CHECK (kitchen_owner=(SELECT public.my_kitchen_owner()));
CREATE INDEX ON public.kitchen_sync_receipts(kitchen_owner);
CREATE FUNCTION public.lock_kitchen_entity_write() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
PERFORM pg_advisory_xact_lock(hashtextextended(NEW.kitchen_owner::text,0)); RETURN NEW; END $$;
REVOKE ALL ON FUNCTION public.lock_kitchen_entity_write() FROM public,anon;
DO $$ DECLARE t text; BEGIN FOREACH t IN ARRAY ARRAY['tasks','recipes','recipe_ingredients','products','day_plans','stock_entries','productions'] LOOP
EXECUTE format('CREATE TRIGGER a_lock_kitchen_write BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.lock_kitchen_entity_write()',t);
END LOOP; END $$;
CREATE FUNCTION public.apply_kitchen_batch(_operations jsonb, _kitchen_owner uuid, _batch_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE answer jsonb;
BEGIN
IF auth.uid() IS NULL OR _kitchen_owner IS DISTINCT FROM public.my_kitchen_owner() THEN RAISE EXCEPTION 'A cozinha foi alterada. Atualize a aplicação antes de guardar.'; END IF;
PERFORM pg_advisory_xact_lock(hashtextextended(_kitchen_owner::text,0));
SELECT result INTO answer FROM public.kitchen_sync_receipts WHERE id=_batch_id AND kitchen_owner=_kitchen_owner;
IF answer IS NOT NULL THEN RETURN answer; END IF;
answer:=public.apply_kitchen_operations(_operations);
IF jsonb_array_length(answer->'conflicts')=0 THEN INSERT INTO public.kitchen_sync_receipts(id,kitchen_owner,result) VALUES(_batch_id,_kitchen_owner,answer); END IF;
RETURN answer;
END $$;
REVOKE ALL ON FUNCTION public.apply_kitchen_batch(jsonb,uuid,uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.apply_kitchen_batch(jsonb,uuid,uuid) TO authenticated,service_role;