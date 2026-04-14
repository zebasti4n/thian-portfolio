-- Add Social Media columns to clients table
-- These columns store the Facebook Page ID and Instagram Business Account ID for each client

ALTER TABLE clients 
ADD COLUMN IF NOT EXISTS meta_page_id VARCHAR(255),
ADD COLUMN IF NOT EXISTS instagram_account_id VARCHAR(255);

-- Add comments for documentation
COMMENT ON COLUMN clients.meta_page_id IS 'Facebook Page ID for social media analytics';
COMMENT ON COLUMN clients.instagram_account_id IS 'Instagram Business Account ID for social media analytics';
