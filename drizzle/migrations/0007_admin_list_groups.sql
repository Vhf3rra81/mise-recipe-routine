CREATE OR REPLACE FUNCTION public.admin_list_groups()
RETURNS TABLE (id uuid, name text, code text, owner_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT g.id, g.name, g.code, g.owner_id FROM public.kitchen_groups g
  WHERE public.has_role((SELECT auth.uid()), 'admin')
  ORDER BY g.created_at
$$;
REVOKE EXECUTE ON FUNCTION public.admin_list_groups() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_groups() TO authenticated, service_role;