-- Add weekly_schedule column to admin_calendar_config
-- This column stores per-day time intervals for better availability management
-- Execute this in Supabase SQL Editor

ALTER TABLE admin_calendar_config 
ADD COLUMN IF NOT EXISTS weekly_schedule JSONB DEFAULT '{}';

COMMENT ON COLUMN admin_calendar_config.weekly_schedule IS 'Per-day time intervals. Format: {"1": [{"start": "08:00", "end": "12:00"}, {"start": "14:00", "end": "18:00"}], ...}';
