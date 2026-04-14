-- Migration: Agenda Module - Meetings Table
-- Description: Stores scheduled meetings between clients and administrators
-- Dependencies: clients, service_components, users tables

CREATE TABLE IF NOT EXISTS meetings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    -- Relationships
    client_id UUID REFERENCES clients(id) ON DELETE CASCADE NOT NULL,
    service_component_id UUID REFERENCES service_components(id) ON DELETE RESTRICT NOT NULL,
    
    -- Meeting details
    meeting_type TEXT NOT NULL, -- Name of the service component (e.g., "COMITÉ INICIAL")
    scheduled_date DATE NOT NULL,
    scheduled_time TIME NOT NULL,
    duration_minutes INT DEFAULT 60,
    
    -- Status
    status TEXT DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'completed', 'cancelled')),
    
    -- Office 365 integration
    office365_event_id TEXT, -- Event ID in Microsoft Calendar
    admin_host_id UUID REFERENCES users(id), -- Admin who created the event in their calendar
    
    -- Attendees (JSON array of objects with user_id, name, email)
    attendees JSONB DEFAULT '[]',
    
    -- Additional info
    notes TEXT,
    
    -- Metadata
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX idx_meetings_client_id ON meetings(client_id);
CREATE INDEX idx_meetings_scheduled_date ON meetings(scheduled_date);
CREATE INDEX idx_meetings_status ON meetings(status);
CREATE INDEX idx_meetings_admin_host ON meetings(admin_host_id);
CREATE INDEX idx_meetings_date_range ON meetings(scheduled_date, scheduled_time) WHERE status != 'cancelled';

-- Composite index for availability checks
CREATE INDEX idx_meetings_availability ON meetings(scheduled_date, scheduled_time, status) 
WHERE status = 'scheduled';

-- RLS Policies (if using Supabase RLS)
-- ALTER TABLE meetings ENABLE ROW LEVEL SECURITY;

-- Comments
COMMENT ON TABLE meetings IS 'Stores scheduled meetings for the agenda module with Office 365 integration';
COMMENT ON COLUMN meetings.service_component_id IS 'Links to AGENDA category service component';
COMMENT ON COLUMN meetings.attendees IS 'JSON array of attendees: [{user_id, name, email}]';
COMMENT ON COLUMN meetings.office365_event_id IS 'Microsoft Graph Calendar event ID for sync';
