-- Add LinkedIn OAuth columns to clients table
ALTER TABLE clients 
ADD COLUMN IF NOT EXISTS linkedin_organization_id TEXT,
ADD COLUMN IF NOT EXISTS linkedin_organization_name TEXT,
ADD COLUMN IF NOT EXISTS linkedin_access_token TEXT,
ADD COLUMN IF NOT EXISTS linkedin_token_expires_at BIGINT;

-- Add comment for documentation
COMMENT ON COLUMN clients.linkedin_organization_id IS 'ID of the LinkedIn Company Page (Organization)';
COMMENT ON COLUMN clients.linkedin_organization_name IS 'Name of the LinkedIn Company Page';
COMMENT ON COLUMN clients.linkedin_access_token IS 'Long-lived Access Token for LinkedIn API';
