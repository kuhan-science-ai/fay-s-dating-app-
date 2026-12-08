-- General chat identity, servers and channels. All writes are performed by the
-- authenticated Cloudflare Worker using the Supabase service role.
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS general_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID UNIQUE,
  username TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  pronouns TEXT DEFAULT 'Prefer not to say',
  avatar_url TEXT,
  banner_url TEXT,
  iiser_campus TEXT NOT NULL DEFAULT '',
  department TEXT DEFAULT '',
  batch_year TEXT DEFAULT '',
  bio TEXT DEFAULT '',
  status TEXT DEFAULT 'online',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS general_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type TEXT NOT NULL CHECK (type IN ('dm', 'group')),
  title TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS general_conversation_members (
  conversation_id UUID NOT NULL REFERENCES general_conversations(id) ON DELETE CASCADE,
  profile_id UUID NOT NULL REFERENCES general_profiles(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (conversation_id, profile_id)
);

CREATE TABLE IF NOT EXISTS general_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES general_conversations(id) ON DELETE CASCADE,
  sender_id UUID REFERENCES general_profiles(id) ON DELETE SET NULL,
  content TEXT NOT NULL CHECK (char_length(content) BETWEEN 1 AND 4000),
  reply_to_id UUID REFERENCES general_messages(id) ON DELETE SET NULL,
  attachment_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_general_messages_conv_time
  ON general_messages (conversation_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_general_profiles_auth_user
  ON general_profiles (auth_user_id) WHERE auth_user_id IS NOT NULL;

ALTER TABLE general_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE general_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE general_conversation_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE general_messages ENABLE ROW LEVEL SECURITY;

-- Preserve legacy profile rows; the Worker only creates or updates profiles
-- after validating a real Supabase access token.

CREATE TABLE IF NOT EXISTS general_servers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 2 AND 64),
  owner_id UUID NOT NULL REFERENCES general_profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS general_server_members (
  server_id UUID NOT NULL REFERENCES general_servers(id) ON DELETE CASCADE,
  profile_id UUID NOT NULL REFERENCES general_profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'member')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (server_id, profile_id)
);

CREATE TABLE IF NOT EXISTS general_server_channels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  server_id UUID NOT NULL REFERENCES general_servers(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 64),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (server_id, name)
);

CREATE TABLE IF NOT EXISTS general_server_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  channel_id UUID NOT NULL REFERENCES general_server_channels(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES general_profiles(id) ON DELETE CASCADE,
  content TEXT NOT NULL CHECK (char_length(content) BETWEEN 1 AND 4000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_general_server_messages_channel_time
  ON general_server_messages (channel_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_general_server_members_profile
  ON general_server_members (profile_id, server_id);

ALTER TABLE general_servers ENABLE ROW LEVEL SECURITY;
ALTER TABLE general_server_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE general_server_channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE general_server_messages ENABLE ROW LEVEL SECURITY;
