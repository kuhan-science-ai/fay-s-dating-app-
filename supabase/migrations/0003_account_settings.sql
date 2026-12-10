-- Store account-owned UI preferences centrally so they follow the signed-in user.
CREATE TABLE IF NOT EXISTS public.general_user_settings (
  auth_user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  settings JSONB NOT NULL DEFAULT '{"theme":"discord-grey","replyHighlight":"#5865f2"}'::jsonb
    CHECK (jsonb_typeof(settings) = 'object'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.general_user_settings ENABLE ROW LEVEL SECURITY;
