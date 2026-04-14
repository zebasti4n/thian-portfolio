-- Migration: Add avatar_url to users table
-- Description: Adds support for user profile pictures

ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(50); -- Ensure phone exists too
