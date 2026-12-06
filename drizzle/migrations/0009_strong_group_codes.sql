CREATE OR REPLACE FUNCTION public.create_kitchen_group(_name text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE c text; uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'not signed in'; END IF;
  IF EXISTS (SELECT 1 FROM kitchen_members WHERE user_id = uid) THEN RAISE EXCEPTION 'already member'; END IF;
  SELECT code INTO c FROM kitchen_groups WHERE owner_id = uid;
  IF c IS NOT NULL THEN RETURN c; END IF;
  LOOP
    c := 'MISE-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 16));
    EXIT WHEN NOT EXISTS (SELECT 1 FROM kitchen_groups WHERE code = c);
  END LOOP;
  INSERT INTO kitchen_groups (owner_id, name, code) VALUES (uid, coalesce(nullif(trim(_name), ''), 'A minha cozinha'), c);
  RETURN c;
END $function$;