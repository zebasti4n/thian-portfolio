-- =====================================================
-- AGENDA MODULE - COMPLETE DATABASE SETUP
-- Execute this entire file in Supabase SQL Editor
-- =====================================================

-- Migration 1: Admin Calendar Configuration
-- =====================================================

CREATE TABLE IF NOT EXISTS admin_calendar_config (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE NOT NULL,
    
    -- Office 365 OAuth tokens
    office365_access_token TEXT,
    office365_refresh_token TEXT,
    office365_token_expires_at TIMESTAMPTZ,
    
    -- Availability settings
    is_enabled BOOLEAN DEFAULT false,
    available_days JSONB DEFAULT '[]',
    available_hours JSONB DEFAULT '{"start": "09:00", "end": "18:00"}',
    timezone TEXT DEFAULT 'America/Bogota',
    
    -- Metadata
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Constraints
    UNIQUE(user_id)
);

CREATE INDEX idx_admin_calendar_config_user_id ON admin_calendar_config(user_id);
CREATE INDEX idx_admin_calendar_config_enabled ON admin_calendar_config(is_enabled) WHERE is_enabled = true;

COMMENT ON TABLE admin_calendar_config IS 'Stores Office 365 calendar connection and availability settings for administrators';
COMMENT ON COLUMN admin_calendar_config.available_days IS 'JSON array of ISO weekday numbers (1=Monday, 7=Sunday)';
COMMENT ON COLUMN admin_calendar_config.available_hours IS 'JSON object with start and end times in HH:MM format';

-- Migration 2: Meetings Table
-- =====================================================

CREATE TABLE IF NOT EXISTS meetings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    -- Relationships
    client_id UUID REFERENCES clients(id) ON DELETE CASCADE NOT NULL,
    service_component_id UUID REFERENCES service_components(id) ON DELETE RESTRICT NOT NULL,
    
    -- Meeting details
    meeting_type TEXT NOT NULL,
    scheduled_date DATE NOT NULL,
    scheduled_time TIME NOT NULL,
    duration_minutes INT DEFAULT 60,
    
    -- Status
    status TEXT DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'completed', 'cancelled')),
    
    -- Office 365 integration
    office365_event_id TEXT,
    admin_host_id UUID REFERENCES users(id),
    
    -- Attendees
    attendees JSONB DEFAULT '[]',
    
    -- Additional info
    notes TEXT,
    
    -- Metadata
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_meetings_client_id ON meetings(client_id);
CREATE INDEX idx_meetings_scheduled_date ON meetings(scheduled_date);
CREATE INDEX idx_meetings_status ON meetings(status);
CREATE INDEX idx_meetings_admin_host ON meetings(admin_host_id);
CREATE INDEX idx_meetings_date_range ON meetings(scheduled_date, scheduled_time) WHERE status != 'cancelled';
CREATE INDEX idx_meetings_availability ON meetings(scheduled_date, scheduled_time, status) WHERE status = 'scheduled';

COMMENT ON TABLE meetings IS 'Stores scheduled meetings for the agenda module with Office 365 integration';
COMMENT ON COLUMN meetings.service_component_id IS 'Links to AGENDA category service component';
COMMENT ON COLUMN meetings.attendees IS 'JSON array of attendees: [{user_id, name, email}]';
COMMENT ON COLUMN meetings.office365_event_id IS 'Microsoft Graph Calendar event ID for sync';

-- Migration 3: Meeting Limits
-- =====================================================

CREATE TABLE IF NOT EXISTS meeting_limits (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    service_component_id UUID REFERENCES service_components(id) ON DELETE CASCADE NOT NULL,
    max_meetings_per_month INT DEFAULT 1 CHECK (max_meetings_per_month > 0),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(service_component_id)
);

CREATE INDEX idx_meeting_limits_component ON meeting_limits(service_component_id);

COMMENT ON TABLE meeting_limits IS 'Defines maximum meeting limits per month for AGENDA service components';
COMMENT ON COLUMN meeting_limits.max_meetings_per_month IS 'Maximum number of meetings a client can book per month for this service';

-- Validation Function
-- =====================================================

CREATE OR REPLACE FUNCTION check_meeting_limit(
    p_client_id UUID,
    p_service_component_id UUID,
    p_scheduled_date DATE
) RETURNS BOOLEAN AS $$
DECLARE
    v_max_limit INT;
    v_current_count INT;
    v_month_start DATE;
    v_month_end DATE;
BEGIN
    SELECT COALESCE(max_meetings_per_month, 1)
    INTO v_max_limit
    FROM meeting_limits
    WHERE service_component_id = p_service_component_id;
    
    IF v_max_limit IS NULL THEN
        v_max_limit := 1;
    END IF;
    
    v_month_start := DATE_TRUNC('month', p_scheduled_date);
    v_month_end := (DATE_TRUNC('month', p_scheduled_date) + INTERVAL '1 month' - INTERVAL '1 day')::DATE;
    
    SELECT COUNT(*)
    INTO v_current_count
    FROM meetings
    WHERE client_id = p_client_id
      AND service_component_id = p_service_component_id
      AND scheduled_date BETWEEN v_month_start AND v_month_end
      AND status != 'cancelled';
    
    RETURN v_current_count < v_max_limit;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION check_meeting_limit IS 'Validates if client can book another meeting for the given service component in the specified month';

-- =====================================================
-- VERIFICATION QUERIES
-- =====================================================

-- Run these to verify the setup:

-- 1. Check tables were created
SELECT tablename 
FROM pg_tables 
WHERE schemaname = 'public' 
  AND (tablename LIKE '%meeting%' OR tablename LIKE '%calendar%')
ORDER BY tablename;

-- 2. Check indexes
SELECT indexname, tablename 
FROM pg_indexes 
WHERE schemaname = 'public' 
  AND (tablename LIKE '%meeting%' OR tablename LIKE '%calendar%')
ORDER BY tablename, indexname;

-- 3. Test the validation function
SELECT check_meeting_limit(
    '00000000-0000-0000-0000-000000000000'::UUID,
    '00000000-0000-0000-0000-000000000000'::UUID,
    CURRENT_DATE
);

-- =====================================================
-- SETUP COMPLETE
-- =====================================================
