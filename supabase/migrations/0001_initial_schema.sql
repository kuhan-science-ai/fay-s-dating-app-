-- SLIXER Complete PostgreSQL Schema (General & SPL Strictly Isolated)
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ==========================================
-- SANDBOX A: GENERAL SOCIAL / MESSENGER
-- ==========================================
CREATE TABLE IF NOT EXISTS general_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID UNIQUE,
  username TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  pronouns TEXT DEFAULT 'He/Him',
  avatar_url TEXT,
  banner_url TEXT,
  iiser_campus TEXT NOT NULL DEFAULT 'IISER Tirupati',
  department TEXT DEFAULT 'Physics',
  batch_year TEXT DEFAULT 'BS-MS 2023',
  bio TEXT DEFAULT '',
  status TEXT DEFAULT 'online',
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS general_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type TEXT NOT NULL CHECK (type IN ('dm', 'group')),
  title TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS general_conversation_members (
  conversation_id UUID REFERENCES general_conversations(id) ON DELETE CASCADE,
  profile_id UUID REFERENCES general_profiles(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (conversation_id, profile_id)
);

CREATE TABLE IF NOT EXISTS general_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID REFERENCES general_conversations(id) ON DELETE CASCADE,
  sender_id UUID REFERENCES general_profiles(id) ON DELETE SET NULL,
  content TEXT NOT NULL,
  reply_to_id UUID REFERENCES general_messages(id) ON DELETE SET NULL,
  attachment_url TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_general_messages_conv_time
  ON general_messages (conversation_id, created_at DESC);

CREATE TABLE IF NOT EXISTS general_global_chat (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id UUID REFERENCES general_profiles(id) ON DELETE SET NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_general_global_time
  ON general_global_chat (created_at DESC);

-- ==========================================
-- SANDBOX B: SPL ANONYMOUS (NO FK TO GENERAL)
-- ==========================================
CREATE TABLE IF NOT EXISTS spl_identities (
  spl_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  spl_handle TEXT UNIQUE NOT NULL,
  iiser_verified_tag TEXT,
  interests TEXT[] DEFAULT '{}',
  prompt_bio TEXT DEFAULT '',
  age_verified_18_plus BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS spl_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  peer_a_spl_id UUID REFERENCES spl_identities(spl_id) ON DELETE CASCADE,
  peer_b_spl_id UUID REFERENCES spl_identities(spl_id) ON DELETE CASCADE,
  is_mutual_match BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS spl_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  spl_conversation_id UUID REFERENCES spl_conversations(id) ON DELETE CASCADE,
  sender_spl_id UUID REFERENCES spl_identities(spl_id) ON DELETE SET NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_spl_messages_conv_time
  ON spl_messages (spl_conversation_id, created_at DESC);

-- Enable Row Level Security
ALTER TABLE general_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE general_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE general_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE general_global_chat ENABLE ROW LEVEL SECURITY;
ALTER TABLE spl_identities ENABLE ROW LEVEL SECURITY;
ALTER TABLE spl_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE spl_messages ENABLE ROW LEVEL SECURITY;
