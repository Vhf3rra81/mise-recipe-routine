CREATE FUNCTION public.apply_kitchen_operations_scoped(_operations jsonb, _kitchen_owner uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$ BEGIN
IF _kitchen_owner IS DISTINCT FROM public.my_kitchen_owner() THEN RAISE EXCEPTION 'A cozinha foi alterada. Atualize a aplicação antes de guardar.'; END IF;
RETURN public.apply_kitchen_operations(_operations);
END $$;
REVOKE ALL ON FUNCTION public.apply_kitchen_operations_scoped(jsonb,uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.apply_kitchen_operations_scoped(jsonb,uuid) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.admin_delete_group(_group_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$ BEGIN
IF (SELECT auth.uid()) IS NULL OR NOT public.has_role((SELECT auth.uid()),'admin') THEN RAISE EXCEPTION 'acesso negado'; END IF;
DELETE FROM public.kitchen_groups WHERE id=_group_id;
END $$;
CREATE OR REPLACE FUNCTION public.admin_delete_user(_user_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$ BEGIN
IF (SELECT auth.uid()) IS NULL OR NOT public.has_role((SELECT auth.uid()),'admin') THEN RAISE EXCEPTION 'acesso negado'; END IF;
IF _user_id=(SELECT auth.uid()) THEN RAISE EXCEPTION 'não pode eliminar a sua própria conta'; END IF;
DELETE FROM public.kitchen_groups WHERE owner_id=_user_id;
DELETE FROM public.kitchen_members WHERE user_id=_user_id;
DELETE FROM public.user_roles WHERE user_id=_user_id;
DELETE FROM auth.users WHERE id=_user_id;
END $$;