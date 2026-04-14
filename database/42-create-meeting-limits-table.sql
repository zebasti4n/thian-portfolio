-- Migration: Agenda Module - Meeting Limits Configuration
-- Description: Controls maximum meetings allowed per month for each AGENDA service component
-- Dependencies: service_components table

CREATE TABLE IF NOT EXISTS meeting_limits (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    -- Relationship
    service_component_id UUID REFERENCES service_components(id) ON DELETE CASCADE NOT NULL,
    
    -- Limits
    max_meetings_per_month INT DEFAULT 1 CHECK (max_meetings_per_month > 0),
    
    -- Metadata
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Constraints
    UNIQUE(service_component_id) -- One limit config per service component
);

-- Index
CREATE INDEX idx_meeting_limits_component ON meeting_limits(service_component_id);

-- RLS Policies (if using Supabase RLS)
-- ALTER TABLE meeting_limits ENABLE ROW LEVEL SECURITY;

-- Comments
COMMENT ON TABLE meeting_limits IS 'Defines maximum meeting limits per month for AGENDA service components';
COMMENT ON COLUMN meeting_limits.max_meetings_per_month IS 'Maximum number of meetings a client can book per month for this service';

-- Function to check meeting limit before booking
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
    -- Get the limit for this service component (default to 1 if not configured)
    SELECT COALESCE(max_meetings_per_month, 1)
    INTO v_max_limit
    FROM meeting_limits
    WHERE service_component_id = p_service_component_id;
    
    -- If no limit configured, use default of 1
    IF v_max_limit IS NULL THEN
        v_max_limit := 1;
    END IF;
    
    -- Calculate month boundaries
    v_month_start := DATE_TRUNC('month', p_scheduled_date);
    v_month_end := (DATE_TRUNC('month', p_scheduled_date) + INTERVAL '1 month' - INTERVAL '1 day')::DATE;
    
    -- Count existing meetings in this month for this client and service
    SELECT COUNT(*)
    INTO v_current_count
    FROM meetings
    WHERE client_id = p_client_id
      AND service_component_id = p_service_component_id
      AND scheduled_date BETWEEN v_month_start AND v_month_end
      AND status != 'cancelled';
    
    -- Return true if under limit
    RETURN v_current_count < v_max_limit;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION check_meeting_limit IS 'Validates if client can book another meeting for the given service component in the specified month';
