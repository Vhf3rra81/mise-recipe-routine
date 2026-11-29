CREATE OR REPLACE FUNCTION public.admin_delete_group(_group_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _owner uuid;
BEGIN
  IF (SELECT auth.uid()) IS NULL OR NOT public.has_role((SELECT auth.uid()), 'admin') THEN
    RAISE EXCEPTION 'acesso negado';
  END IF;
  SELECT owner_id INTO _owner FROM public.kitchen_groups WHERE id = _group_id;
  DELETE FROM public.kitchen_groups WHERE id = _group_id;
  IF _owner IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.kitchen_members m WHERE m.user_id = _owner)
     AND NOT EXISTS (SELECT 1 FROM public.kitchen_groups g WHERE g.owner_id = _owner) THEN
    DELETE FROM public.kitchen_data WHERE user_id = _owner;
  END IF;
END $$;