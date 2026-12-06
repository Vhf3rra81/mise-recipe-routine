CREATE FUNCTION public.kitchen_entity_id(_owner uuid, _table text, _key text) RETURNS uuid LANGUAGE sql IMMUTABLE SET search_path = public AS $$ SELECT md5(_owner::text || ':' || _table || ':' || _key)::uuid $$;
REVOKE ALL ON FUNCTION public.kitchen_entity_id(uuid,text,text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.kitchen_entity_id(uuid,text,text) TO authenticated, service_role;
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['tasks','recipes','recipe_ingredients','products','day_plans','stock_entries','productions'] LOOP
    EXECUTE format('CREATE TABLE public.%I (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), kitchen_owner uuid NOT NULL DEFAULT public.my_kitchen_owner(), entity_key text NOT NULL DEFAULT '''', version int NOT NULL DEFAULT 1, updated_at timestamptz NOT NULL DEFAULT now(), deleted_at timestamptz, payload jsonb NOT NULL DEFAULT ''{}''::jsonb, UNIQUE(kitchen_owner,entity_key))',t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE ON public.%I TO authenticated',t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role',t);
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
    EXECUTE format('CREATE POLICY "Kitchen read" ON public.%I FOR SELECT TO authenticated USING (kitchen_owner = (SELECT public.my_kitchen_owner()))',t);
    EXECUTE format('CREATE POLICY "Kitchen insert" ON public.%I FOR INSERT TO authenticated WITH CHECK (kitchen_owner = (SELECT public.my_kitchen_owner()))',t);
    EXECUTE format('CREATE POLICY "Kitchen update" ON public.%I FOR UPDATE TO authenticated USING (kitchen_owner = (SELECT public.my_kitchen_owner())) WITH CHECK (kitchen_owner = (SELECT public.my_kitchen_owner()))',t);
    EXECUTE format('CREATE INDEX ON public.%I (kitchen_owner,updated_at)',t);
  END LOOP;
END $$;
ALTER TABLE public.day_plans ADD COLUMN plan_date date, ADD COLUMN people text NOT NULL DEFAULT '';
CREATE UNIQUE INDEX ON public.day_plans(kitchen_owner,plan_date);
ALTER TABLE public.recipe_ingredients ADD COLUMN recipe_id uuid REFERENCES public.recipes(id), ADD COLUMN position int NOT NULL DEFAULT 0;
CREATE INDEX ON public.recipe_ingredients(recipe_id);
CREATE FUNCTION public.validate_kitchen_entity() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.version <> 1 THEN RAISE EXCEPTION 'invalid initial version'; END IF;
    NEW.id := public.kitchen_entity_id(NEW.kitchen_owner,TG_TABLE_NAME,NEW.entity_key);
  ELSE
    IF NEW.id <> OLD.id OR NEW.kitchen_owner <> OLD.kitchen_owner OR NEW.entity_key <> OLD.entity_key OR NEW.version <> OLD.version + 1 THEN RAISE EXCEPTION 'invalid entity version'; END IF;
  END IF;
  NEW.updated_at := clock_timestamp();
  IF TG_TABLE_NAME = 'day_plans' THEN NEW.plan_date := NEW.entity_key::date; NEW.people := coalesce(NEW.payload->>'people',''); END IF;
  IF TG_TABLE_NAME = 'recipe_ingredients' THEN
    NEW.recipe_id := public.kitchen_entity_id(NEW.kitchen_owner,'recipes',NEW.payload->>'recipeKey');
    NEW.position := coalesce((NEW.payload->>'position')::int,0);
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.validate_kitchen_entity() FROM public, anon;
DO $$ DECLARE t text; BEGIN FOREACH t IN ARRAY ARRAY['tasks','recipes','recipe_ingredients','products','day_plans','stock_entries','productions'] LOOP
  EXECUTE format('CREATE TRIGGER validate_entity BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.validate_kitchen_entity()',t);
END LOOP; END $$;
LOCK TABLE public.kitchen_data IN SHARE ROW EXCLUSIVE MODE;
INSERT INTO public.recipes(kitchen_owner,entity_key,payload)
SELECT k.user_id,r->>'id', (r - 'ingredients') || jsonb_build_object('ingredientIds',coalesce((SELECT jsonb_agg(i->>'id') FROM jsonb_array_elements(coalesce(r->'ingredients','[]')) i),'[]'::jsonb)) FROM public.kitchen_data k CROSS JOIN LATERAL jsonb_array_elements(coalesce(k.data->'recipes','[]')) r;
INSERT INTO public.recipe_ingredients(kitchen_owner,entity_key,payload)
SELECT k.user_id,(r->>'id') || ':' || (i.value->>'id'),i.value || jsonb_build_object('recipeKey',r->>'id','position',i.ordinality-1) FROM public.kitchen_data k CROSS JOIN LATERAL jsonb_array_elements(coalesce(k.data->'recipes','[]')) r CROSS JOIN LATERAL jsonb_array_elements(coalesce(r->'ingredients','[]')) WITH ORDINALITY i;
DO $$ DECLARE t text; source text; BEGIN
  FOREACH t IN ARRAY ARRAY['tasks','stock_entries','productions'] LOOP
    source := CASE WHEN t='stock_entries' THEN 'stock' ELSE t END;
    EXECUTE format('INSERT INTO public.%I(kitchen_owner,entity_key,payload) SELECT k.user_id,e->>''id'',e FROM public.kitchen_data k CROSS JOIN LATERAL jsonb_array_elements(coalesce(k.data->%L,''[]'')) e',t,source);
  END LOOP;
END $$;
INSERT INTO public.products(kitchen_owner,entity_key,payload) SELECT k.user_id,p.key,p.value FROM public.kitchen_data k CROSS JOIN LATERAL jsonb_each(coalesce(k.data->'products','{}')) p;
INSERT INTO public.day_plans(kitchen_owner,entity_key,payload) SELECT k.user_id,p.key,jsonb_build_object('people',p.value #>> '{}') FROM public.kitchen_data k CROSS JOIN LATERAL jsonb_each(coalesce(k.data->'people','{}')) p;
CREATE FUNCTION public.keep_kitchen_backup_readonly() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN RAISE EXCEPTION 'Os dados foram migrados. Atualize a aplicação para guardar alterações.'; END $$;
REVOKE ALL ON FUNCTION public.keep_kitchen_backup_readonly() FROM public, anon;
CREATE TRIGGER kitchen_backup_readonly BEFORE INSERT OR UPDATE OR DELETE ON public.kitchen_data FOR EACH ROW EXECUTE FUNCTION public.keep_kitchen_backup_readonly();
REVOKE INSERT, UPDATE ON public.kitchen_data FROM authenticated;
COMMENT ON TABLE public.kitchen_data IS 'DEPRECATED: immutable original backup; current kitchen entities are stored in normalized tables.';
CREATE FUNCTION public.kitchen_changes(_since timestamptz DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE owner uuid := public.my_kitchen_owner(); t text; rows jsonb := '[]'; part jsonb; stamp timestamptz;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not signed in'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(owner::text,0));
  stamp := clock_timestamp();
  FOREACH t IN ARRAY ARRAY['recipes','recipe_ingredients','tasks','products','day_plans','stock_entries','productions'] LOOP
    EXECUTE format('SELECT coalesce(jsonb_agg(to_jsonb(e) || jsonb_build_object(''table'',%L)),''[]'') FROM public.%I e WHERE kitchen_owner=$1 AND ($2 IS NULL OR updated_at>$2)',t,t) INTO part USING owner,_since;
    rows := rows || part;
  END LOOP;
  RETURN jsonb_build_object('owner',owner,'cursor',stamp,'rows',rows);
END $$;
REVOKE ALL ON FUNCTION public.kitchen_changes(timestamptz) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.kitchen_changes(timestamptz) TO authenticated, service_role;
CREATE FUNCTION public.apply_kitchen_operations(_operations jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE owner uuid := public.my_kitchen_owner(); op jsonb; t text; key text; row jsonb; conflicts jsonb := '[]'; results jsonb := '[]'; expected int;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not signed in'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(owner::text,0));
  IF jsonb_array_length(_operations)>10000 THEN RAISE EXCEPTION 'too many operations'; END IF;
  FOR op IN SELECT * FROM jsonb_array_elements(_operations) LOOP
    t := op->>'table'; key := op->>'key'; expected := (op->>'version')::int;
    IF t IS NULL OR t NOT IN ('tasks','recipes','recipe_ingredients','products','day_plans','stock_entries','productions') OR key IS NULL OR expected IS NULL OR expected<0 THEN RAISE EXCEPTION 'invalid operation'; END IF;
    EXECUTE format('SELECT to_jsonb(e) || jsonb_build_object(''table'',%L) FROM public.%I e WHERE id=$1 AND kitchen_owner=$2 FOR UPDATE',t,t) INTO row USING public.kitchen_entity_id(owner,t,key),owner;
    IF coalesce((row->>'version')::int,0) <> expected THEN conflicts := conflicts || jsonb_build_array(jsonb_build_object('table',t,'key',key,'row',row)); END IF;
  END LOOP;
  IF jsonb_array_length(conflicts)>0 THEN RETURN jsonb_build_object('conflicts',conflicts,'rows','[]'::jsonb); END IF;
  FOR op IN SELECT * FROM jsonb_array_elements(_operations) LOOP
    t:=op->>'table'; key:=op->>'key'; expected:=(op->>'version')::int;
    IF expected=0 THEN
      EXECUTE format('INSERT INTO public.%I(kitchen_owner,entity_key,payload,deleted_at) VALUES($1,$2,$3,CASE WHEN $4 THEN clock_timestamp() END) RETURNING to_jsonb(%I.*) || jsonb_build_object(''table'',%L)',t,t,t) INTO row USING owner,key,op->'value',coalesce((op->>'deleted')::boolean,false);
    ELSE
      EXECUTE format('UPDATE public.%I SET payload=$1,deleted_at=CASE WHEN $2 THEN clock_timestamp() END,version=version+1 WHERE id=$3 AND kitchen_owner=$4 AND version=$5 RETURNING to_jsonb(%I.*) || jsonb_build_object(''table'',%L)',t,t,t) INTO row USING op->'value',coalesce((op->>'deleted')::boolean,false),public.kitchen_entity_id(owner,t,key),owner,expected;
      IF row IS NULL THEN RAISE EXCEPTION 'concurrent update'; END IF;
    END IF;
    results:=results || jsonb_build_array(row);
  END LOOP;
  RETURN jsonb_build_object('conflicts','[]'::jsonb,'rows',results);
END $$;
REVOKE ALL ON FUNCTION public.apply_kitchen_operations(jsonb) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.apply_kitchen_operations(jsonb) TO authenticated, service_role;