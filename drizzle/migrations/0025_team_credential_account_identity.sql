ALTER TABLE public.team_access_credentials ADD COLUMN user_id uuid;
UPDATE public.team_access_credentials c
SET user_id = m.user_id
FROM public.kitchen_members m
WHERE m.group_id = c.group_id AND m.email = c.section;
CREATE INDEX team_access_credentials_user_id_idx ON public.team_access_credentials(user_id);