-- Migration: Add preferences column to users table
-- Description: Adds JSONB column for user settings like language, notifications, etc.

ALTER TABLE users ADD COLUMN IF NOT EXISTS preferences JSONB DEFAULT '{}'::jsonb;
