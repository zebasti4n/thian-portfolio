-- AI-Powered Support Ticket System Schema
-- Multi-channel, intelligent routing, team management

-- =====================================================
-- SUPPORT TEAMS
-- =====================================================

CREATE TABLE IF NOT EXISTS support_teams (
  id VARCHAR(100) PRIMARY KEY,
  company_id VARCHAR(100) NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  department VARCHAR(50), -- marketing_ops, technical, account_mgmt, creative, data_analytics
  description TEXT,
  
  -- Team capabilities
  skills TEXT[] DEFAULT '{}', -- Array of skill tags
  categories TEXT[] DEFAULT '{}', -- Ticket categories they handle
  max_concurrent_tickets INTEGER DEFAULT 50,
  
  -- Working hours (JSONB for flexibility)
  working_hours JSONB DEFAULT '{"timezone": "UTC", "schedule": {"monday": {"start": "09:00", "end": "17:00"}, "tuesday": {"start": "09:00", "end": "17:00"}, "wednesday": {"start": "09:00", "end": "17:00"}, "thursday": {"start": "09:00", "end": "17:00"}, "friday": {"start": "09:00", "end": "17:00"}}}',
  
  -- SLA targets by priority (in minutes)
  sla_targets JSONB DEFAULT '{"critical": {"firstResponse": 30, "resolution": 240}, "high": {"firstResponse": 120, "resolution": 480}, "medium": {"firstResponse": 480, "resolution": 1440}, "low": {"firstResponse": 1440, "resolution": 4320}}',
  
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_support_teams_company ON support_teams(company_id);
CREATE INDEX idx_support_teams_active ON support_teams(is_active);

-- =====================================================
-- TEAM MEMBERS
-- =====================================================

CREATE TABLE IF NOT EXISTS support_team_members (
  id VARCHAR(100) PRIMARY KEY,
  team_id VARCHAR(100) NOT NULL REFERENCES support_teams(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  
  role VARCHAR(20) DEFAULT 'agent', -- agent, senior, lead, specialist
  skills TEXT[] DEFAULT '{}',
  max_concurrent_tickets INTEGER DEFAULT 10,
  
  -- Performance tracking
  total_tickets_resolved INTEGER DEFAULT 0,
  avg_resolution_time_minutes INTEGER DEFAULT 0,
  satisfaction_score DECIMAL(3,2) DEFAULT 0.00, -- 0.00 to 5.00
  first_contact_resolution_rate DECIMAL(3,2) DEFAULT 0.00, -- 0.00 to 1.00
  
  -- Availability
  is_active BOOLEAN DEFAULT true,
  is_available BOOLEAN DEFAULT true,
  last_activity_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  UNIQUE(team_id, user_id)
);

CREATE INDEX idx_team_members_team ON support_team_members(team_id);
CREATE INDEX idx_team_members_user ON support_team_members(user_id);
CREATE INDEX idx_team_members_available ON support_team_members(is_available, is_active);

-- =====================================================
-- ENHANCED TICKETS TABLE
-- =====================================================

-- Drop existing tickets table if it exists (backup first in production!)
DROP TABLE IF EXISTS ticket_comments CASCADE;
DROP TABLE IF EXISTS ticket_activities CASCADE;
DROP TABLE IF EXISTS ticket_assignments CASCADE;
DROP TABLE IF EXISTS tickets CASCADE;

CREATE TABLE tickets (
  id VARCHAR(100) PRIMARY KEY,
  company_id VARCHAR(100) NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
  ticket_number VARCHAR(20) UNIQUE NOT NULL,
  
  -- Content
  title VARCHAR(500) NOT NULL,
  description TEXT NOT NULL,
  
  -- Classification (AI-powered)
  category VARCHAR(50) NOT NULL, -- campaign_performance, data_reporting, account_billing, technical_issue, strategic_consulting, platform_training, creative_services, integration_support, general_inquiry
  subcategory VARCHAR(50),
  priority VARCHAR(20) NOT NULL DEFAULT 'medium', -- low, medium, high, critical
  urgency VARCHAR(20) DEFAULT 'medium', -- low, medium, high
  complexity VARCHAR(20) DEFAULT 'moderate', -- simple, moderate, complex
  
  -- Status tracking
  status VARCHAR(20) NOT NULL DEFAULT 'new', -- new, assigned, in_progress, pending_customer, pending_internal, resolved, closed, reopened
  
  -- Assignment
  team_id VARCHAR(100) REFERENCES support_teams(id) ON DELETE SET NULL,
  assigned_to_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  assigned_at TIMESTAMP WITH TIME ZONE,
  assignment_method VARCHAR(20), -- auto_rule, auto_ai, manual, round_robin
  
  -- AI Analysis
  ai_confidence_score DECIMAL(3,2), -- 0.00 to 1.00
  ai_classification_method VARCHAR(20), -- rule_based, llm, hybrid
  ai_suggested_category VARCHAR(50),
  ai_suggested_priority VARCHAR(20),
  ai_suggested_team VARCHAR(100) REFERENCES support_teams(id),
  ai_sentiment_score DECIMAL(3,2), -- -1.00 (negative) to 1.00 (positive)
  ai_key_issues TEXT[] DEFAULT '{}',
  ai_suggested_articles VARCHAR(100)[], -- References to KB articles
  ai_analysis JSONB, -- Full AI analysis details
  
  -- Related Entities (link to marketing system)
  related_campaign_ids VARCHAR(100)[] DEFAULT '{}',
  related_channel_ids VARCHAR(100)[] DEFAULT '{}',
  related_account_id VARCHAR(100),
  tags TEXT[] DEFAULT '{}',
  
  -- SLA Management
  sla_due_date TIMESTAMP WITH TIME ZONE,
  sla_first_response_due TIMESTAMP WITH TIME ZONE,
  sla_breached BOOLEAN DEFAULT false,
  sla_breach_reason TEXT,
  first_response_at TIMESTAMP WITH TIME ZONE,
  first_response_time_minutes INTEGER,
  
  -- Resolution
  resolved_at TIMESTAMP WITH TIME ZONE,
  resolved_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  resolution_time_minutes INTEGER,
  resolution_notes TEXT,
  resolution_type VARCHAR(50), -- solved, workaround, duplicate, wont_fix, by_customer
  
  -- Customer Satisfaction
  customer_satisfaction_rating INTEGER CHECK (customer_satisfaction_rating >= 1 AND customer_satisfaction_rating <= 5),
  customer_feedback TEXT,
  feedback_received_at TIMESTAMP WITH TIME ZONE,
  
  -- Multi-channel Support
  source VARCHAR(50) DEFAULT 'web', -- web, email, api, slack, teams, phone, sms, chat
  source_reference VARCHAR(255), -- Email ID, Slack thread, Teams conversation, etc.
  
  -- Escalation
  is_escalated BOOLEAN DEFAULT false,
  escalated_at TIMESTAMP WITH TIME ZONE,
  escalated_to_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  escalation_reason TEXT,
  escalation_level INTEGER DEFAULT 0, -- 0=none, 1=team_lead, 2=manager, 3=director
  
  -- Metadata
  reassignment_count INTEGER DEFAULT 0,
  reopen_count INTEGER DEFAULT 0,
  last_activity_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  last_customer_reply_at TIMESTAMP WITH TIME ZONE,
  last_agent_reply_at TIMESTAMP WITH TIME ZONE,
  
  -- Audit
  created_by_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  CONSTRAINT valid_priority CHECK (priority IN ('low', 'medium', 'high', 'critical')),
  CONSTRAINT valid_status CHECK (status IN ('new', 'assigned', 'in_progress', 'pending_customer', 'pending_internal', 'resolved', 'closed', 'reopened')),
  CONSTRAINT valid_urgency CHECK (urgency IN ('low', 'medium', 'high')),
  CONSTRAINT valid_complexity CHECK (complexity IN ('simple', 'moderate', 'complex'))
);

-- Indexes for performance
CREATE INDEX idx_tickets_company ON tickets(company_id);
CREATE INDEX idx_tickets_customer ON tickets(customer_id);
CREATE INDEX idx_tickets_status ON tickets(status);
CREATE INDEX idx_tickets_priority ON tickets(priority);
CREATE INDEX idx_tickets_assigned ON tickets(assigned_to_user_id);
CREATE INDEX idx_tickets_team ON tickets(team_id);
CREATE INDEX idx_tickets_category ON tickets(category);
CREATE INDEX idx_tickets_sla_due ON tickets(sla_due_date) WHERE status NOT IN ('resolved', 'closed');
CREATE INDEX idx_tickets_created ON tickets(created_at);
CREATE INDEX idx_tickets_last_activity ON tickets(last_activity_at);
CREATE INDEX idx_tickets_source ON tickets(source);
CREATE INDEX idx_tickets_escalated ON tickets(is_escalated) WHERE is_escalated = true;

-- Full-text search on title and description
CREATE INDEX idx_tickets_search ON tickets USING gin(to_tsvector('english', title || ' ' || description));

-- =====================================================
-- TICKET ACTIVITIES / AUDIT LOG
-- =====================================================

CREATE TABLE ticket_activities (
  id VARCHAR(100) PRIMARY KEY,
  ticket_id VARCHAR(100) NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  activity_type VARCHAR(50) NOT NULL, -- created, assigned, status_changed, priority_changed, commented, escalated, resolved, reopened, closed, ai_classified
  
  -- Activity details (flexible JSONB)
  details JSONB DEFAULT '{}',
  
  -- For quick filtering
  from_value VARCHAR(100),
  to_value VARCHAR(100),
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_ticket_activities_ticket ON ticket_activities(ticket_id);
CREATE INDEX idx_ticket_activities_user ON ticket_activities(user_id);
CREATE INDEX idx_ticket_activities_type ON ticket_activities(activity_type);
CREATE INDEX idx_ticket_activities_created ON ticket_activities(created_at);

-- =====================================================
-- TICKET COMMENTS
-- =====================================================

CREATE TABLE ticket_comments (
  id VARCHAR(100) PRIMARY KEY,
  ticket_id VARCHAR(100) NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  
  comment TEXT NOT NULL,
  
  -- Visibility control
  is_internal BOOLEAN DEFAULT false, -- Internal note vs customer-facing
  is_ai_generated BOOLEAN DEFAULT false,
  
  -- Rich content support
  attachments JSONB DEFAULT '[]', -- [{fileName, fileUrl, fileType, fileSize}]
  mentions UUID[] DEFAULT '{}', -- User IDs mentioned in comment
  
  -- Editing
  is_edited BOOLEAN DEFAULT false,
  edited_at TIMESTAMP WITH TIME ZONE,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_ticket_comments_ticket ON ticket_comments(ticket_id);
CREATE INDEX idx_ticket_comments_user ON ticket_comments(user_id);
CREATE INDEX idx_ticket_comments_created ON ticket_comments(created_at);

-- =====================================================
-- ASSIGNMENT HISTORY
-- =====================================================

CREATE TABLE ticket_assignments (
  id VARCHAR(100) PRIMARY KEY,
  ticket_id VARCHAR(100) NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  
  from_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  to_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  from_team_id VARCHAR(100) REFERENCES support_teams(id) ON DELETE SET NULL,
  to_team_id VARCHAR(100) REFERENCES support_teams(id) ON DELETE SET NULL,
  
  assignment_method VARCHAR(20), -- auto_rule, auto_ai, manual, round_robin, escalation
  reason TEXT,
  ai_confidence DECIMAL(3,2),
  
  created_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_ticket_assignments_ticket ON ticket_assignments(ticket_id);
CREATE INDEX idx_ticket_assignments_to_user ON ticket_assignments(to_user_id);
CREATE INDEX idx_ticket_assignments_created ON ticket_assignments(created_at);

-- =====================================================
-- ESCALATION RULES
-- =====================================================

CREATE TABLE escalation_rules (
  id VARCHAR(100) PRIMARY KEY,
  company_id VARCHAR(100) NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  
  name VARCHAR(100) NOT NULL,
  description TEXT,
  
  -- Trigger configuration
  trigger_type VARCHAR(50) NOT NULL, -- sla_breach, time_based, priority_based, manual, sentiment_negative, multiple_reassignments
  trigger_conditions JSONB NOT NULL, -- Flexible conditions
  
  -- Actions to take
  actions JSONB NOT NULL, -- {notifyUsers: [], notifyTeams: [], changePriority: 'high', reassignTo: 'uuid', addWatchers: [], sendEmail: true, sendSlack: true}
  
  priority INTEGER DEFAULT 1, -- Execution order
  is_active BOOLEAN DEFAULT true,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_escalation_rules_company ON escalation_rules(company_id);
CREATE INDEX idx_escalation_rules_active ON escalation_rules(is_active);
CREATE INDEX idx_escalation_rules_type ON escalation_rules(trigger_type);

-- =====================================================
-- KNOWLEDGE BASE ARTICLES
-- =====================================================

CREATE TABLE kb_articles (
  id VARCHAR(100) PRIMARY KEY,
  company_id VARCHAR(100) NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  
  title VARCHAR(500) NOT NULL,
  content TEXT NOT NULL,
  summary TEXT, -- Short summary for AI
  
  -- Classification
  category VARCHAR(50),
  subcategory VARCHAR(50),
  tags TEXT[] DEFAULT '{}',
  keywords TEXT[] DEFAULT '{}', -- For search optimization
  
  -- Visibility
  is_public BOOLEAN DEFAULT false, -- Public (customer-facing) vs internal
  is_published BOOLEAN DEFAULT true,
  
  -- Usage tracking
  view_count INTEGER DEFAULT 0,
  helpful_count INTEGER DEFAULT 0,
  not_helpful_count INTEGER DEFAULT 0,
  effectiveness_score DECIMAL(3,2) DEFAULT 0.00, -- helpful_count / (helpful_count + not_helpful_count)
  
  -- Related tickets
  related_ticket_ids VARCHAR(100)[] DEFAULT '{}',
  times_suggested INTEGER DEFAULT 0,
  times_accepted INTEGER DEFAULT 0,
  
  -- Metadata
  author_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  last_reviewed_at TIMESTAMP WITH TIME ZONE,
  last_reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_kb_articles_company ON kb_articles(company_id);
CREATE INDEX idx_kb_articles_category ON kb_articles(category);
CREATE INDEX idx_kb_articles_published ON kb_articles(is_published);
CREATE INDEX idx_kb_articles_public ON kb_articles(is_public);
CREATE INDEX idx_kb_articles_effectiveness ON kb_articles(effectiveness_score DESC);

-- Full-text search
CREATE INDEX idx_kb_articles_search ON kb_articles USING gin(to_tsvector('english', title || ' ' || content || ' ' || COALESCE(summary, '')));

-- =====================================================
-- TICKET WATCHERS (for notifications)
-- =====================================================

CREATE TABLE ticket_watchers (
  id VARCHAR(100) PRIMARY KEY,
  ticket_id VARCHAR(100) NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  
  -- Notification preferences
  notify_on_update BOOLEAN DEFAULT true,
  notify_on_comment BOOLEAN DEFAULT true,
  notify_on_status_change BOOLEAN DEFAULT true,
  
  added_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  UNIQUE(ticket_id, user_id)
);

CREATE INDEX idx_ticket_watchers_ticket ON ticket_watchers(ticket_id);
CREATE INDEX idx_ticket_watchers_user ON ticket_watchers(user_id);

-- =====================================================
-- CANNED RESPONSES / TEMPLATES
-- =====================================================

CREATE TABLE canned_responses (
  id VARCHAR(100) PRIMARY KEY,
  company_id VARCHAR(100) NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  
  title VARCHAR(200) NOT NULL,
  content TEXT NOT NULL,
  shortcut VARCHAR(50), -- Quick access code like "/greeting"
  
  -- Usage tracking
  category VARCHAR(50),
  tags TEXT[] DEFAULT '{}',
  use_count INTEGER DEFAULT 0,
  
  is_active BOOLEAN DEFAULT true,
  created_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_canned_responses_company ON canned_responses(company_id);
CREATE INDEX idx_canned_responses_category ON canned_responses(category);
CREATE INDEX idx_canned_responses_shortcut ON canned_responses(shortcut);

-- =====================================================
-- FUNCTIONS
-- =====================================================

-- Function to auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply to all tables
CREATE TRIGGER update_support_teams_updated_at BEFORE UPDATE ON support_teams FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_tickets_updated_at BEFORE UPDATE ON tickets FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_ticket_comments_updated_at BEFORE UPDATE ON ticket_comments FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_escalation_rules_updated_at BEFORE UPDATE ON escalation_rules FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_kb_articles_updated_at BEFORE UPDATE ON kb_articles FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_canned_responses_updated_at BEFORE UPDATE ON canned_responses FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to generate ticket numbers
CREATE OR REPLACE FUNCTION generate_ticket_number()
RETURNS TEXT AS $$
DECLARE
    new_number TEXT;
    counter INTEGER;
BEGIN
    -- Get the count of tickets today
    SELECT COUNT(*) INTO counter
    FROM tickets
    WHERE DATE(created_at) = CURRENT_DATE;
    
    -- Format: YYYYMMDD-NNNN (e.g., 20251009-0001)
    new_number := TO_CHAR(CURRENT_DATE, 'YYYYMMDD') || '-' || LPAD((counter + 1)::TEXT, 4, '0');
    
    RETURN new_number;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- COMMENTS
-- =====================================================

COMMENT ON TABLE support_teams IS 'Support teams for handling tickets (Marketing Ops, Technical, etc.)';
COMMENT ON TABLE support_team_members IS 'Members assigned to support teams with skills and performance metrics';
COMMENT ON TABLE tickets IS 'Enhanced support tickets with AI classification and multi-channel support';
COMMENT ON TABLE ticket_activities IS 'Audit log of all ticket activities';
COMMENT ON TABLE ticket_comments IS 'Comments on tickets (customer-facing and internal notes)';
COMMENT ON TABLE ticket_assignments IS 'History of ticket assignments between users/teams';
COMMENT ON TABLE escalation_rules IS 'Automated escalation rules based on triggers';
COMMENT ON TABLE kb_articles IS 'Knowledge base articles for self-service and AI suggestions';
COMMENT ON TABLE ticket_watchers IS 'Users watching tickets for notifications';
COMMENT ON TABLE canned_responses IS 'Pre-written response templates for quick replies';
