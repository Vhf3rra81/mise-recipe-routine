CREATE TABLE public.team_access_credentials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.kitchen_groups(id) ON DELETE CASCADE,
  section text NOT NULL,
  username text NOT NULL,
  password_ciphertext text NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT team_access_credentials_group_section_unique UNIQUE (group_id, section)
);
GRANT ALL ON public.team_access_credentials TO service_role;
ALTER TABLE public.team_access_credentials ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.team_access_credentials IS 'Server-only AES-GCM encrypted team passwords; decrypted only for an admin kitchen owner until expires_at.';
COMMENT ON COLUMN public.team_access_credentials.password_ciphertext IS 'Authenticated encryption envelope; never store plaintext passwords.';