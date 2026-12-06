CREATE TABLE public.stock_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kitchen_owner uuid NOT NULL DEFAULT public.my_kitchen_owner(),
  entity_key text NOT NULL,
  product_id uuid NOT NULL,
  product_key text NOT NULL DEFAULT '',
  product_name text NOT NULL DEFAULT '',
  kind text NOT NULL CHECK (kind IN ('entry','consumption','waste','adjustment')),
  qty_purchase_unit numeric NOT NULL,
  unit text NOT NULL DEFAULT '',
  task_id uuid,
  task_key text,
  note text,
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (kitchen_owner, entity_key)
);
GRANT SELECT, INSERT ON public.stock_movements TO authenticated;
GRANT ALL ON public.stock_movements TO service_role;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Kitchen read" ON public.stock_movements FOR SELECT TO authenticated USING (kitchen_owner = (SELECT public.my_kitchen_owner()));
CREATE POLICY "Kitchen insert" ON public.stock_movements FOR INSERT TO authenticated WITH CHECK (kitchen_owner = (SELECT public.my_kitchen_owner()) AND created_by = (SELECT auth.uid()));
CREATE INDEX stock_movements_owner_created_idx ON public.stock_movements (kitchen_owner, created_at DESC);
CREATE INDEX stock_movements_product_idx ON public.stock_movements (kitchen_owner, product_id, created_at DESC);

CREATE FUNCTION public.prepare_stock_movement() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(NEW.kitchen_owner::text,0));
  NEW.created_at := clock_timestamp();
  NEW.created_by := coalesce(auth.uid(), NEW.created_by);
  NEW.product_id := public.kitchen_entity_id(NEW.kitchen_owner,'products',NEW.product_key);
  NEW.task_id := CASE WHEN NEW.task_key IS NULL OR NEW.task_key='' THEN NULL ELSE public.kitchen_entity_id(NEW.kitchen_owner,'tasks',NEW.task_key) END;
  RETURN NEW;
END $$;
CREATE TRIGGER prepare_stock_movement BEFORE INSERT ON public.stock_movements FOR EACH ROW EXECUTE FUNCTION public.prepare_stock_movement();

CREATE FUNCTION public.stock_movement_row(m public.stock_movements) RETURNS jsonb LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT jsonb_build_object('table','stock_movements','id',m.id,'kitchen_owner',m.kitchen_owner,'entity_key',m.entity_key,'version',1,'updated_at',m.created_at,'deleted_at',null,
    'payload',jsonb_strip_nulls(jsonb_build_object('id',m.entity_key,'product',m.product_name,'productKey',m.product_key,'kind',m.kind,'qty',m.qty_purchase_unit,'unit',m.unit,'taskId',m.task_key,'note',m.note,'createdBy',m.created_by,'createdAt',m.created_at)))
$$;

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
  RETURN jsonb_build_object('owner',owner,'cursor',stamp,'rows',rows);
END $function$;

CREATE OR REPLACE FUNCTION public.apply_kitchen_operations(_operations jsonb)
 RETURNS jsonb LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
DECLARE owner uuid := public.my_kitchen_owner(); op jsonb; t text; key text; row jsonb; conflicts jsonb := '[]'; results jsonb := '[]'; expected int; m public.stock_movements;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not signed in'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(owner::text,0));
  IF jsonb_array_length(_operations)>10000 THEN RAISE EXCEPTION 'too many operations'; END IF;
  FOR op IN SELECT * FROM jsonb_array_elements(_operations) LOOP
    t := op->>'table'; key := op->>'key'; expected := (op->>'version')::int;
    IF t='stock_movements' THEN
      -- Movements are append-only: only inserts, never updates or deletions.
      IF key IS NULL OR expected IS DISTINCT FROM 0 OR coalesce((op->>'deleted')::boolean,false) THEN RAISE EXCEPTION 'stock movements are append-only'; END IF;
      CONTINUE;
    END IF;
    IF t IS NULL OR t NOT IN ('tasks','recipes','recipe_ingredients','products','day_plans','stock_entries','productions') OR key IS NULL OR expected IS NULL OR expected<0 THEN RAISE EXCEPTION 'invalid operation'; END IF;
    EXECUTE format('SELECT to_jsonb(e) || jsonb_build_object(''table'',%L) FROM public.%I e WHERE id=$1 AND kitchen_owner=$2 FOR UPDATE',t,t) INTO row USING public.kitchen_entity_id(owner,t,key),owner;
    IF coalesce((row->>'version')::int,0) <> expected THEN conflicts := conflicts || jsonb_build_array(jsonb_build_object('table',t,'key',key,'row',row)); END IF;
  END LOOP;
  IF jsonb_array_length(conflicts)>0 THEN RETURN jsonb_build_object('conflicts',conflicts,'rows','[]'::jsonb); END IF;
  FOR op IN SELECT * FROM jsonb_array_elements(_operations) LOOP
    t:=op->>'table'; key:=op->>'key'; expected:=(op->>'version')::int;
    IF t='stock_movements' THEN
      INSERT INTO public.stock_movements(kitchen_owner,entity_key,product_id,product_key,product_name,kind,qty_purchase_unit,unit,task_key,note,created_by)
      VALUES(owner,key,public.kitchen_entity_id(owner,'products',coalesce(op->'value'->>'productKey','')),coalesce(op->'value'->>'productKey',''),coalesce(op->'value'->>'product',''),op->'value'->>'kind',(op->'value'->>'qty')::numeric,coalesce(op->'value'->>'unit',''),nullif(op->'value'->>'taskId',''),nullif(op->'value'->>'note',''),auth.uid())
      ON CONFLICT (kitchen_owner,entity_key) DO NOTHING;
      SELECT * INTO m FROM public.stock_movements WHERE kitchen_owner=owner AND entity_key=key;
      row := public.stock_movement_row(m);
    ELSIF expected=0 THEN
      EXECUTE format('INSERT INTO public.%I(kitchen_owner,entity_key,payload,deleted_at) VALUES($1,$2,$3,CASE WHEN $4 THEN clock_timestamp() END) RETURNING to_jsonb(%I.*) || jsonb_build_object(''table'',%L)',t,t,t) INTO row USING owner,key,op->'value',coalesce((op->>'deleted')::boolean,false);
    ELSE
      EXECUTE format('UPDATE public.%I SET payload=$1,deleted_at=CASE WHEN $2 THEN clock_timestamp() END,version=version+1 WHERE id=$3 AND kitchen_owner=$4 AND version=$5 RETURNING to_jsonb(%I.*) || jsonb_build_object(''table'',%L)',t,t,t) INTO row USING op->'value',coalesce((op->>'deleted')::boolean,false),public.kitchen_entity_id(owner,t,key),owner,expected;
      IF row IS NULL THEN RAISE EXCEPTION 'concurrent update'; END IF;
    END IF;
    results:=results || jsonb_build_array(row);
  END LOOP;
  RETURN jsonb_build_object('conflicts','[]'::jsonb,'rows',results);
END $function$;