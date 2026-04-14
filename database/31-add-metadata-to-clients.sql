-- Add metadata column to clients table to store dynamic fields
ALTER TABLE clients 
ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;

-- Comment on column
COMMENT ON COLUMN clients.metadata IS 'Stores dynamic custom fields from the wizard that do not have dedicated columns';
