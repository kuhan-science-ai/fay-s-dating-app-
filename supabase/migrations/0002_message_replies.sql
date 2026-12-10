-- Add reply_preview JSONB to general_messages and reply columns to general_server_messages
ALTER TABLE IF EXISTS general_messages
  ADD COLUMN IF NOT EXISTS reply_preview JSONB DEFAULT NULL;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'general_server_messages') THEN
    ALTER TABLE general_server_messages
      ADD COLUMN IF NOT EXISTS reply_to_id UUID REFERENCES general_server_messages(id) ON DELETE SET NULL,
      ADD COLUMN IF NOT EXISTS reply_preview JSONB DEFAULT NULL;
  END IF;
END $$;
