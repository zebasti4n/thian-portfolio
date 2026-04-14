-- Additional schema for Admin Console functionality
-- Run this script to add admin-related tables

-- Personalization Settings Table
CREATE TABLE IF NOT EXISTS personalization_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE, -- NULL for global settings
    
    -- Setting Configuration
    category VARCHAR(50) NOT NULL, -- 'theme', 'layout', 'branding'
    setting_key VARCHAR(100) NOT NULL,
    setting_value JSONB NOT NULL,
    
    -- Metadata
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    CONSTRAINT unique_personalization_setting UNIQUE(company_id, user_id, category, setting_key)
);

-- User Preferences Table (for individual user settings)
CREATE TABLE IF NOT EXISTS user_preferences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    
    -- Preference data
    preferences JSONB NOT NULL DEFAULT '{}',
    
    -- Metadata
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    CONSTRAINT unique_user_preferences UNIQUE(user_id, company_id)
);

-- Admin Activity Logs (separate from general activity logs)
CREATE TABLE IF NOT EXISTS admin_activity_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    admin_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    
    -- Activity details
    action VARCHAR(100) NOT NULL, -- 'user_created', 'user_updated', 'user_deleted', 'settings_changed', etc.
    target_type VARCHAR(50) NOT NULL, -- 'user', 'company', 'setting', etc.
    target_id UUID, -- ID of the affected entity
    
    -- Additional context
    details JSONB,
    ip_address INET,
    user_agent TEXT,
    
    -- Metadata
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Indexes for performance
    INDEX idx_admin_activity_company_id ON admin_activity_logs(company_id),
    INDEX idx_admin_activity_admin_user_id ON admin_activity_logs(admin_user_id),
    INDEX idx_admin_activity_created_at ON admin_activity_logs(created_at)
);

-- System-wide settings (for super admin use)
CREATE TABLE IF NOT EXISTS system_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Setting configuration
    category VARCHAR(50) NOT NULL,
    setting_key VARCHAR(100) NOT NULL,
    setting_value JSONB NOT NULL,
    setting_type VARCHAR(20) NOT NULL DEFAULT 'string', -- 'string', 'number', 'boolean', 'json'
    
    -- Metadata
    description TEXT,
    is_public BOOLEAN DEFAULT false, -- Can be read by non-super-admin users
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    CONSTRAINT unique_system_setting UNIQUE(category, setting_key)
);

-- Indexes for better performance
CREATE INDEX IF NOT EXISTS idx_personalization_settings_company_user ON personalization_settings(company_id, user_id);
CREATE INDEX IF NOT EXISTS idx_personalization_settings_category ON personalization_settings(category);
CREATE INDEX IF NOT EXISTS idx_user_preferences_user_id ON user_preferences(user_id);
CREATE INDEX IF NOT EXISTS idx_system_settings_category ON system_settings(category);

-- Insert some default personalization settings
INSERT INTO system_settings (category, setting_key, setting_value, setting_type, description, is_public, created_at) VALUES
    ('theme', 'default_primary_color', '"#3b82f6"', 'string', 'Default primary color for new companies', true, NOW()),
    ('theme', 'default_accent_color', '"#10b981"', 'string', 'Default accent color for new companies', true, NOW()),
    ('layout', 'default_sidebar_collapsed', 'false', 'boolean', 'Default sidebar state for new users', true, NOW()),
    ('branding', 'allow_custom_logos', 'true', 'boolean', 'Whether companies can upload custom logos', false, NOW()),
    ('security', 'default_session_timeout', '480', 'number', 'Default session timeout in minutes', false, NOW()),
    ('features', 'enable_mcp_by_default', 'false', 'boolean', 'Whether MCP integration is enabled by default for new companies', false, NOW())
ON CONFLICT (category, setting_key) DO UPDATE SET
    setting_value = EXCLUDED.setting_value,
    updated_at = NOW();

-- Add some useful views for admin queries
CREATE OR REPLACE VIEW admin_user_overview AS
SELECT 
    u.id,
    u.name,
    u.email,
    u.user_type,
    u.status,
    u.last_login,
    u.created_at,
    c.name as company_name,
    c.subscription->>'plan' as subscription_plan,
    COUNT(al.id) as activity_count
FROM users u
LEFT JOIN companies c ON u.company_id = c.id
LEFT JOIN activity_logs al ON u.id = al.user_id
GROUP BY u.id, u.name, u.email, u.user_type, u.status, u.last_login, u.created_at, c.name, c.subscription;

-- View for company settings overview
CREATE OR REPLACE VIEW admin_company_overview AS
SELECT 
    c.id,
    c.name,
    c.slug,
    c.subscription->>'plan' as plan,
    c.subscription->>'status' as subscription_status,
    (c.subscription->>'maxUsers')::int as max_users,
    (c.subscription->>'maxCustomers')::int as max_customers,
    c.settings->>'timezone' as timezone,
    c.settings->>'currency' as currency,
    (c.settings->'features'->>'enableSalesCRM')::boolean as sales_enabled,
    (c.settings->'features'->>'enableTickets')::boolean as tickets_enabled,
    (c.settings->'features'->>'enableAnalytics')::boolean as analytics_enabled,
    (c.settings->'features'->>'enableMCP')::boolean as mcp_enabled,
    COUNT(u.id) as user_count,
    c.created_at,
    c.updated_at
FROM companies c
LEFT JOIN users u ON c.id = u.company_id
GROUP BY c.id, c.name, c.slug, c.subscription, c.settings, c.created_at, c.updated_at;

COMMENT ON TABLE personalization_settings IS 'Stores theme, branding, and layout customizations for companies and individual users';
COMMENT ON TABLE user_preferences IS 'Stores individual user preferences and settings';
COMMENT ON TABLE admin_activity_logs IS 'Tracks administrative actions for audit purposes';
COMMENT ON TABLE system_settings IS 'Global system configuration settings managed by super admins';
COMMENT ON VIEW admin_user_overview IS 'Comprehensive view of users with company and activity information for admin dashboard';
COMMENT ON VIEW admin_company_overview IS 'Overview of companies with their settings and user counts for admin dashboard';