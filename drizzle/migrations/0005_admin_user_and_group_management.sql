CREATE OR REPLACE FUNCTION public.admin_list_users()
RETURNS TABLE (user_id uuid, email text, created_at timestamptz, is_admin boolean, group_name text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT u.id, u.email, u.created_at,
    EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = u.id AND r.role = 'admin'),
    (SELECT g.name FROM public.kitchen_members m JOIN public.kitchen_groups g ON g.id = m.group_id WHERE m.user_id = u.id)
  FROM auth.users u
  WHERE public.has_role((SELECT auth.uid()), 'admin')
  ORDER BY u.created_at
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_user(_user_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF (SELECT auth.uid()) IS NULL OR NOT public.has_role((SELECT auth.uid()), 'admin') THEN
    RAISE EXCEPTION 'acesso negado';
  END IF;
  IF _user_id = (SELECT auth.uid()) THEN
    RAISE EXCEPTION 'não pode eliminar a sua própria conta';
  END IF;
  DELETE FROM public.kitchen_groups WHERE owner_id = _user_id;
  DELETE FROM public.kitchen_members WHERE user_id = _user_id;
  DELETE FROM public.kitchen_data WHERE user_id = _user_id
    AND NOT EXISTS (SELECT 1 FROM public.kitchen_members m WHERE m.user_id = public.kitchen_data.user_id);
  DELETE FROM public.user_roles WHERE user_id = _user_id;
  DELETE FROM auth.users WHERE id = _user_id;
END $$;

CREATE OR REPLACE FUNCTION public.admin_delete_group(_group_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF (SELECT auth.uid()) IS NULL OR NOT public.has_role((SELECT auth.uid()), 'admin') THEN
    RAISE EXCEPTION 'acesso negado';
  END IF;
  DELETE FROM public.kitchen_groups WHERE id = _group_id;
  DELETE FROM public.kitchen_data d WHERE d.user_id NOT IN (SELECT user_id FROM public.kitchen_members)
    AND NOT EXISTS (SELECT 1 FROM public.kitchen_groups g WHERE g.owner_id = d.user_id);
END $$;

REVOKE EXECUTE ON FUNCTION public.admin_list_users() FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.admin_delete_user(uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.admin_delete_group(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_users() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_user(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_group(uuid) TO authenticated;