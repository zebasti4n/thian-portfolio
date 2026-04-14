-- Migration: Agenda Module - Admin Calendar Configuration
-- Description: Table to store Office 365 calendar settings and availability for administrators
-- Dependencies: users table

CREATE TABLE IF NOT EXISTS admin_calendar_config (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE NOT NULL,
    
    -- Office 365 OAuth tokens
    office365_access_token TEXT,
    office365_refresh_token TEXT,
    office365_token_expires_at TIMESTAMPTZ,
    
    -- Availability settings
    is_enabled BOOLEAN DEFAULT false, -- Whether admin calendar is active for bookings
    available_days JSONB DEFAULT '[]', -- e.g., [1,2,3,4,5] for Mon-Fri (ISO weekdays)
    available_hours JSONB DEFAULT '{"start": "09:00", "end": "18:00"}', -- Default working hours
    timezone TEXT DEFAULT 'America/Bogota',
    
    -- Metadata
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Constraints
    UNIQUE(user_id) -- One config per user
);

-- Indexes
CREATE INDEX idx_admin_calendar_config_user_id ON admin_calendar_config(user_id);
CREATE INDEX idx_admin_calendar_config_enabled ON admin_calendar_config(is_enabled) WHERE is_enabled = true;

-- RLS Policies (if using Supabase RLS)
-- ALTER TABLE admin_calendar_config ENABLE ROW LEVEL SECURITY;

-- Comments
COMMENT ON TABLE admin_calendar_config IS 'Stores Office 365 calendar connection and availability settings for administrators';
COMMENT ON COLUMN admin_calendar_config.available_days IS 'JSON array of ISO weekday numbers (1=Monday, 7=Sunday)';
COMMENT ON COLUMN admin_calendar_config.available_hours IS 'JSON object with start and end times in HH:MM format';
