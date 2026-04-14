-- Base Database Schema for SHL Dashboard v2
-- This schema includes all fundamental tables required for the application to function

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Companies table - Root tenant for multi-tenant architecture
--Create table if it doesn't exist and add columns if they don't exist
CREATE TABLE IF NOT EXISTS companies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    email VARCHAR(255),
    
    -- Settings as JSONB for flexibility
    settings JSONB DEFAULT '{
        "timezone": "UTC",
        "currency": "USD",
        "features": {
            "enableSalesCRM": true,
            "enableTickets": true,
            "enableAnalytics": true,
            "enableMCP": false
        }
    }'::jsonb,
    
    -- Subscription information
    subscription JSONB DEFAULT '{
        "plan": "starter",
        "status": "active",
        "maxUsers": 10,
        "maxCustomers": 100
    }'::jsonb,
    
    -- Legacy compatibility columns
    subscription_plan VARCHAR(50) DEFAULT 'starter',
    max_users INTEGER DEFAULT 10,
    is_active BOOLEAN DEFAULT true,
    
    -- Metadata
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Users table - All system users
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    
    -- User information
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255), -- For local auth, if using Supabase auth this might be empty
    
    -- Role and permissions
    user_type VARCHAR(50) NOT NULL DEFAULT 'user', -- 'super_admin', 'agency_admin', 'company_admin', 'manager', 'user', 'customer'
    status VARCHAR(20) DEFAULT 'active', -- 'active', 'inactive', 'suspended'
    
    -- Additional user data
    phone VARCHAR(50),
    avatar_url TEXT,
    preferences JSONB DEFAULT '{}'::jsonb,
    
    -- Authentication tracking
    last_login TIMESTAMP WITH TIME ZONE,
    login_count INTEGER DEFAULT 0,
    
    -- Metadata
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Legacy compatibility
    is_active BOOLEAN DEFAULT true
);

-- Customers table - External customers/clients
CREATE TABLE IF NOT EXISTS customers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    
    -- Customer information
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255),
    company_name VARCHAR(255),
    phone VARCHAR(50),
    
    -- Address information
    address JSONB DEFAULT '{}'::jsonb,
    
    -- Customer status and type
    status VARCHAR(20) DEFAULT 'active', -- 'active', 'inactive', 'suspended'
    customer_type VARCHAR(50) DEFAULT 'standard', -- 'premium', 'standard', 'trial'
    
    -- Business information
    industry VARCHAR(100),
    website VARCHAR(255),
    
    -- Metadata
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Support Tickets table
CREATE TABLE IF NOT EXISTS tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    
    -- Ticket identification
    ticket_number VARCHAR(50) UNIQUE NOT NULL,
    
    -- Ticket content
    title VARCHAR(500) NOT NULL,
    description TEXT NOT NULL,
    
    -- Ticket classification
    status VARCHAR(20) DEFAULT 'open', -- 'open', 'in_progress', 'resolved', 'closed'
    priority VARCHAR(20) DEFAULT 'medium', -- 'critical', 'high', 'medium', 'low'
    category VARCHAR(50) NOT NULL, -- For marketing agency: 'seo', 'ppc', 'social_media', etc.
    
    -- Assignment
    assigned_to UUID REFERENCES users(id),
    assigned_to_name VARCHAR(255), -- Denormalized for display
    
    -- Customer information (optional for internal tickets)
    customer_id UUID REFERENCES customers(id),
    customer_name VARCHAR(255),
    customer_email VARCHAR(255),
    
    -- SLA tracking
    sla_deadline TIMESTAMP WITH TIME ZONE,
    sla_breached BOOLEAN DEFAULT false,
    
    -- Additional metadata
    tags TEXT[],
    attachments JSONB DEFAULT '[]'::jsonb,
    
    -- Audit fields
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Sales Deals/Opportunities table
CREATE TABLE IF NOT EXISTS deals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    
    -- Deal identification
    deal_number VARCHAR(50) UNIQUE,
    title VARCHAR(500) NOT NULL,
    description TEXT,
    
    -- Financial information
    value DECIMAL(15,2) NOT NULL DEFAULT 0,
    currency VARCHAR(3) DEFAULT 'USD',
    
    -- Sales process
    stage VARCHAR(50) NOT NULL DEFAULT 'lead', -- 'lead', 'qualified', 'proposal', 'negotiation', 'closed_won', 'closed_lost'
    probability INTEGER DEFAULT 0 CHECK (probability >= 0 AND probability <= 100),
    
    -- Contact information
    contact_name VARCHAR(255),
    contact_email VARCHAR(255),
    contact_phone VARCHAR(50),
    company_name VARCHAR(255),
    
    -- Timeline
    expected_close_date DATE,
    actual_close_date DATE,
    
    -- Assignment
    owner_id UUID REFERENCES users(id),
    owner_name VARCHAR(255), -- Denormalized for display
    
    -- Additional data
    lead_source VARCHAR(100),
    tags TEXT[],
    notes TEXT,
    
    -- Audit fields
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Marketing Campaigns table
CREATE TABLE IF NOT EXISTS marketing_campaigns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    customer_id UUID REFERENCES customers(id), -- NULL for internal campaigns
    
    -- Campaign basics
    name VARCHAR(255) NOT NULL,
    description TEXT,
    campaign_type VARCHAR(50), -- 'brand_awareness', 'lead_gen', 'product_launch', etc.
    channel VARCHAR(50), -- 'social', 'search', 'email', 'display', etc.
    status VARCHAR(20) DEFAULT 'draft', -- 'draft', 'active', 'paused', 'completed'
    
    -- Budget and timing
    budget DECIMAL(15,2),
    daily_budget DECIMAL(15,2),
    start_date DATE,
    end_date DATE,
    
    -- Targeting
    target_audience TEXT,
    
    -- Performance metrics
    impressions BIGINT DEFAULT 0,
    clicks BIGINT DEFAULT 0,
    conversions BIGINT DEFAULT 0,
    spend DECIMAL(15,2) DEFAULT 0,
    revenue DECIMAL(15,2) DEFAULT 0,
    
    -- Calculated metrics
    ctr DECIMAL(5,2), -- Click-through rate
    cpc DECIMAL(8,2), -- Cost per click
    cpm DECIMAL(8,2), -- Cost per mille
    roas DECIMAL(8,2), -- Return on ad spend
    conversion_rate DECIMAL(5,2),
    
    -- Audit fields
    created_by_user_id UUID REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Marketing Channels table
CREATE TABLE IF NOT EXISTS marketing_channels (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    
    -- Channel information
    name VARCHAR(255) NOT NULL,
    channel_type VARCHAR(50) NOT NULL, -- 'facebook', 'google', 'linkedin', 'twitter', etc.
    status VARCHAR(20) DEFAULT 'active', -- 'active', 'inactive', 'error'
    
    -- Connection details
    account_id VARCHAR(255),
    account_name VARCHAR(255),
    
    -- Performance data
    metrics JSONB DEFAULT '{}'::jsonb,
    
    -- Configuration
    settings JSONB DEFAULT '{}'::jsonb,
    
    -- Metadata
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Activity Logs table for audit trail
CREATE TABLE IF NOT EXISTS activity_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    
    -- Activity information
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(50) NOT NULL, -- 'deal', 'ticket', 'user', 'campaign', etc.
    entity_id UUID,
    
    -- Additional context
    details JSONB DEFAULT '{}'::jsonb,
    ip_address INET,
    user_agent TEXT,
    
    -- Metadata
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_users_company_id ON users(company_id);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_user_type ON users(user_type);

CREATE INDEX IF NOT EXISTS idx_customers_company_id ON customers(company_id);
CREATE INDEX IF NOT EXISTS idx_customers_email ON customers(email);

CREATE INDEX IF NOT EXISTS idx_tickets_company_id ON tickets(company_id);
CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets(status);
CREATE INDEX IF NOT EXISTS idx_tickets_priority ON tickets(priority);
CREATE INDEX IF NOT EXISTS idx_tickets_assigned_to ON tickets(assigned_to);
CREATE INDEX IF NOT EXISTS idx_tickets_created_at ON tickets(created_at);

CREATE INDEX IF NOT EXISTS idx_deals_company_id ON deals(company_id);
CREATE INDEX IF NOT EXISTS idx_deals_stage ON deals(stage);
CREATE INDEX IF NOT EXISTS idx_deals_owner_id ON deals(owner_id);
CREATE INDEX IF NOT EXISTS idx_deals_expected_close_date ON deals(expected_close_date);

CREATE INDEX IF NOT EXISTS idx_marketing_campaigns_company_id ON marketing_campaigns(company_id);
CREATE INDEX IF NOT EXISTS idx_marketing_campaigns_status ON marketing_campaigns(status);
CREATE INDEX IF NOT EXISTS idx_marketing_campaigns_channel ON marketing_campaigns(channel);

CREATE INDEX IF NOT EXISTS idx_marketing_channels_company_id ON marketing_channels(company_id);
CREATE INDEX IF NOT EXISTS idx_marketing_channels_type ON marketing_channels(channel_type);

CREATE INDEX IF NOT EXISTS idx_activity_logs_company_id ON activity_logs(company_id);
CREATE INDEX IF NOT EXISTS idx_activity_logs_user_id ON activity_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at ON activity_logs(created_at);

-- Create a function to generate ticket numbers
CREATE OR REPLACE FUNCTION generate_ticket_number(company_prefix VARCHAR DEFAULT 'TKT')
RETURNS VARCHAR AS $$
DECLARE
    next_num INTEGER;
    ticket_num VARCHAR;
BEGIN
    -- Get the next sequence number (you might want to create a sequence per company)
    SELECT COALESCE(MAX(CAST(SUBSTRING(ticket_number FROM '[0-9]+$') AS INTEGER)), 0) + 1
    INTO next_num
    FROM tickets 
    WHERE ticket_number ~ (company_prefix || '-[0-9]+$');
    
    -- Format the ticket number
    ticket_num := company_prefix || '-' || LPAD(next_num::TEXT, 4, '0');
    
    RETURN ticket_num;
END;
$$ LANGUAGE plpgsql;

-- Create a function to auto-generate ticket numbers
CREATE OR REPLACE FUNCTION set_ticket_number()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.ticket_number IS NULL OR NEW.ticket_number = '' THEN
        NEW.ticket_number := generate_ticket_number('TKT');
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for auto-generating ticket numbers
DROP TRIGGER IF EXISTS trigger_set_ticket_number ON tickets;
CREATE TRIGGER trigger_set_ticket_number
    BEFORE INSERT ON tickets
    FOR EACH ROW
    EXECUTE FUNCTION set_ticket_number();

-- Create a function to auto-set updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for updated_at columns
DROP TRIGGER IF EXISTS trigger_companies_updated_at ON companies;
CREATE TRIGGER trigger_companies_updated_at
    BEFORE UPDATE ON companies
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS trigger_users_updated_at ON users;
CREATE TRIGGER trigger_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS trigger_customers_updated_at ON customers;
CREATE TRIGGER trigger_customers_updated_at
    BEFORE UPDATE ON customers
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS trigger_tickets_updated_at ON tickets;
CREATE TRIGGER trigger_tickets_updated_at
    BEFORE UPDATE ON tickets
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS trigger_deals_updated_at ON deals;
CREATE TRIGGER trigger_deals_updated_at
    BEFORE UPDATE ON deals
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Views for common queries
CREATE OR REPLACE VIEW ticket_summary AS
SELECT 
    t.*,
    CASE 
        WHEN t.sla_deadline IS NOT NULL AND t.sla_deadline < NOW() AND t.status NOT IN ('resolved', 'closed') 
        THEN true 
        ELSE false 
    END as sla_breached_calculated,
    c.name as company_name,
    u.name as assigned_to_user_name
FROM tickets t
LEFT JOIN companies c ON t.company_id = c.id
LEFT JOIN users u ON t.assigned_to = u.id;

CREATE OR REPLACE VIEW deal_summary AS
SELECT 
    d.*,
    c.name as company_name,
    u.name as owner_user_name,
    CASE 
        WHEN d.stage IN ('closed_won', 'closed_lost') THEN 'closed'
        ELSE 'open'
    END as deal_status
FROM deals d
LEFT JOIN companies c ON d.company_id = c.id  
LEFT JOIN users u ON d.owner_id = u.id;

COMMENT ON TABLE companies IS 'Multi-tenant companies - root level for data isolation';
COMMENT ON TABLE users IS 'System users with role-based access control';
COMMENT ON TABLE customers IS 'External customers/clients managed by companies';
COMMENT ON TABLE tickets IS 'Support tickets/service requests';
COMMENT ON TABLE deals IS 'Sales opportunities and deals';
COMMENT ON TABLE marketing_campaigns IS 'Marketing campaign data and metrics';
COMMENT ON TABLE marketing_channels IS 'Connected marketing channels and their metrics';
COMMENT ON TABLE activity_logs IS 'Audit trail for all system activities';