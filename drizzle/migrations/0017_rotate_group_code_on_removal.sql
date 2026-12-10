CREATE OR REPLACE FUNCTION public.rotate_group_code_on_removal()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE c text;
BEGIN
  IF auth.uid() IS NULL OR OLD.user_id = auth.uid() THEN RETURN OLD; END IF;
  IF NOT EXISTS (SELECT 1 FROM kitchen_groups WHERE id = OLD.group_id AND owner_id = auth.uid()) THEN RETURN OLD; END IF;
  LOOP
    c := 'MISE-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 16));
    EXIT WHEN NOT EXISTS (SELECT 1 FROM kitchen_groups WHERE code = c);
  END LOOP;
  UPDATE kitchen_groups SET code = c WHERE id = OLD.group_id;
  RETURN OLD;
END $function$;
REVOKE EXECUTE ON FUNCTION public.rotate_group_code_on_removal() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER rotate_group_code_after_removal AFTER DELETE ON public.kitchen_members
  FOR EACH ROW EXECUTE FUNCTION public.rotate_group_code_on_removal();