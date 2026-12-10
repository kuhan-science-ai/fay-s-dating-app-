CREATE TABLE IF NOT EXISTS general_calls (
  id UUID PRIMARY KEY,
  conversation_id UUID NOT NULL REFERENCES general_conversations(id) ON DELETE CASCADE,
  room TEXT NOT NULL UNIQUE,
  mode TEXT NOT NULL CHECK (mode IN ('voice', 'video')),
  status TEXT NOT NULL CHECK (status IN ('ringing', 'active', 'declined', 'ended', 'missed', 'failed')) DEFAULT 'ringing',
  caller_id UUID NOT NULL,
  participant_ids UUID[] NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_general_calls_active_participants
  ON general_calls USING GIN (participant_ids) WHERE status IN ('ringing', 'active');

ALTER TABLE general_calls ENABLE ROW LEVEL SECURITY;
