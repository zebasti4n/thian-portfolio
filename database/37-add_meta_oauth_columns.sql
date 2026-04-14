-- Add columns for Meta OAuth tokens to clients table
-- Run this in Supabase SQL Editor

ALTER TABLE clients 
ADD COLUMN IF NOT EXISTS meta_page_access_token TEXT,
ADD COLUMN IF NOT EXISTS meta_page_token_expires TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS meta_user_id TEXT,
ADD COLUMN IF NOT EXISTS meta_connected_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS meta_page_name TEXT;

-- Add comment for documentation
COMMENT ON COLUMN clients.meta_page_access_token IS 'Long-lived Page Access Token from OAuth';
COMMENT ON COLUMN clients.meta_page_token_expires IS 'When the token expires (Page tokens are usually permanent)';
COMMENT ON COLUMN clients.meta_user_id IS 'Meta User ID who connected the page';
COMMENT ON COLUMN clients.meta_connected_at IS 'When the Meta connection was established';
COMMENT ON COLUMN clients.meta_page_name IS 'Name of the connected Facebook Page';
