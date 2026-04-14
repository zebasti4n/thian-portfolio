-- Enhanced Multi-Tenant Seed Data with 3 Customer Companies for Data Isolation Testing
-- This script creates comprehensive test data for 3 different customer companies with isolated data

-- Clean existing demo data first
DELETE FROM kpi_alerts WHERE kpi_id LIKE 'kpi_%';
DELETE FROM kpi_values WHERE kpi_id LIKE 'kpi_%';
DELETE FROM kpi_dashboard_widgets WHERE dashboard_id LIKE 'dash_%';
DELETE FROM kpi_dashboards WHERE company_id LIKE 'comp_%';
DELETE FROM user_preferences WHERE company_id LIKE 'comp_%';
DELETE FROM custom_kpis WHERE company_id LIKE 'comp_%';
DELETE FROM social_media_posts WHERE account_id LIKE 'social_%';
DELETE FROM social_media_accounts WHERE company_id LIKE 'comp_%';
DELETE FROM campaign_daily_performance WHERE campaign_id LIKE 'camp_%';
DELETE FROM marketing_campaigns WHERE company_id LIKE 'comp_%';
DELETE FROM tickets WHERE company_id LIKE 'comp_%';
DELETE FROM customers WHERE company_id LIKE 'comp_%';
DELETE FROM users WHERE company_id LIKE 'comp_%';
DELETE FROM companies WHERE id LIKE 'comp_%';

-- ===============================
-- COMPANY 1: TechCorp Solutions  
-- ===============================
INSERT INTO companies (id, name, email, subscription_plan, max_users, is_active, created_at) VALUES 
  ('comp_techcorp_001', 'TechCorp Solutions', 'admin@techcorp.com', 'enterprise', 100, true, NOW() - INTERVAL '6 months');

-- TechCorp Users
INSERT INTO users (id, company_id, name, email, user_type, is_active, created_at) VALUES 
  ('user_techcorp_admin', 'comp_techcorp_001', 'Sarah Wilson', 'admin@techcorp.com', 'company_admin', true, NOW() - INTERVAL '6 months'),
  ('user_techcorp_manager', 'comp_techcorp_001', 'Mike Johnson', 'manager@techcorp.com', 'manager', true, NOW() - INTERVAL '5 months'),
  ('user_techcorp_customer', 'comp_techcorp_001', 'Emily Davis', 'customer@techcorp.com', 'customer', true, NOW() - INTERVAL '4 months');

-- TechCorp Customers
INSERT INTO customers (id, company_id, name, email, subscription_plan, is_active, kpi_access_level, custom_kpis_enabled) VALUES 
  ('cust_techcorp_001', 'comp_techcorp_001', 'Enterprise Client Alpha', 'client@enterprise-alpha.com', 'enterprise', true, 'premium', true);

-- TechCorp Marketing Campaigns
INSERT INTO marketing_campaigns (
  id, company_id, customer_id, name, description, campaign_type, channel, status,
  budget, daily_budget, start_date, end_date, target_audience,
  impressions, clicks, conversions, spend, revenue,
  ctr, cpc, cpm, roas, conversion_rate, created_by_user_id
) VALUES 
  (
    'camp_techcorp_001', 'comp_techcorp_001', 'cust_techcorp_001', 'SaaS Platform Launch', 
    'Enterprise software launch campaign targeting Fortune 500 companies',
    'product_launch', 'linkedin', 'active',
    150000.00, 5000.00, '2024-01-15', '2024-04-15', 'Enterprise decision makers, IT directors',
    5800000, 145000, 4350, 87500.00, 652500.00,
    2.5, 0.60, 15.09, 7.46, 3.0, 'user_techcorp_manager'
  ),
  (
    'camp_techcorp_002', 'comp_techcorp_001', 'cust_techcorp_001', 'Webinar Series', 
    'Technical webinar series for lead generation',
    'lead_generation', 'google_ads', 'active',
    50000.00, 1666.67, '2024-02-01', '2024-05-31', 'Software developers, CTOs',
    2200000, 66000, 1980, 33000.00, 297000.00,
    3.0, 0.50, 15.00, 9.0, 3.0, 'user_techcorp_admin'
  );

-- TechCorp Social Media
INSERT INTO social_media_accounts (
  id, company_id, customer_id, platform, account_name, account_handle, followers_count, following_count, posts_count, is_active
) VALUES 
  ('social_techcorp_001', 'comp_techcorp_001', 'cust_techcorp_001', 'linkedin', 'TechCorp Solutions', '@techcorp-solutions', 45600, 1250, 892, true),
  ('social_techcorp_002', 'comp_techcorp_001', 'cust_techcorp_001', 'twitter', 'TechCorp Solutions', '@techcorpsol', 28900, 2100, 1456, true);

-- TechCorp KPIs
INSERT INTO custom_kpis (
  id, company_id, customer_id, created_by_user_id, name, description, category, data_source,
  calculation_type, display_format, target_value, threshold_good, threshold_warning, is_active, visible_to_roles
) VALUES 
  ('kpi_techcorp_roas', 'comp_techcorp_001', 'cust_techcorp_001', 'user_techcorp_admin', 
   'TechCorp ROAS', 'Return on Ad Spend for TechCorp campaigns', 'marketing', 'database',
   'ratio', 'number', 8.0, 9.0, 6.0, true, ARRAY['customer', 'company_admin', 'manager']),
  ('kpi_techcorp_leads', 'comp_techcorp_001', 'cust_techcorp_001', 'user_techcorp_manager', 
   'Monthly Leads', 'Total leads generated per month', 'sales', 'database',
   'sum', 'number', 500.0, 600.0, 400.0, true, ARRAY['customer', 'company_admin', 'manager']);

-- TechCorp Tickets
INSERT INTO tickets (
  id, company_id, customer_id, ticket_number, title, description, status, priority, category,
  assigned_to_user_id, created_by_user_id, created_at
) VALUES 
  ('ticket_techcorp_001', 'comp_techcorp_001', 'cust_techcorp_001', 'TECH-2024-001',
   'Campaign Optimization Request', 'Need to optimize LinkedIn campaign targeting', 'open', 'medium', 'optimization',
   'user_techcorp_manager', 'user_techcorp_customer', NOW() - INTERVAL '2 days'),
  ('ticket_techcorp_002', 'comp_techcorp_001', 'cust_techcorp_001', 'TECH-2024-002',
   'Custom Dashboard Setup', 'Request for custom KPI dashboard with lead tracking', 'in_progress', 'high', 'setup',
   'user_techcorp_admin', 'user_techcorp_customer', NOW() - INTERVAL '1 day');

-- ===============================
-- COMPANY 2: RetailMax Inc
-- ===============================
INSERT INTO companies (id, name, email, subscription_plan, max_users, is_active, created_at) VALUES 
  ('comp_retailmax_002', 'RetailMax Inc', 'admin@retailmax.com', 'premium', 50, true, NOW() - INTERVAL '8 months');

-- RetailMax Users
INSERT INTO users (id, company_id, name, email, user_type, is_active, created_at) VALUES 
  ('user_retailmax_admin', 'comp_retailmax_002', 'David Chen', 'admin@retailmax.com', 'company_admin', true, NOW() - INTERVAL '8 months'),
  ('user_retailmax_manager', 'comp_retailmax_002', 'Lisa Rodriguez', 'manager@retailmax.com', 'manager', true, NOW() - INTERVAL '7 months'),
  ('user_retailmax_customer', 'comp_retailmax_002', 'John Parker', 'customer@retailmax.com', 'customer', true, NOW() - INTERVAL '5 months');

-- RetailMax Customers
INSERT INTO customers (id, company_id, name, email, subscription_plan, is_active, kpi_access_level, custom_kpis_enabled) VALUES 
  ('cust_retailmax_001', 'comp_retailmax_002', 'Fashion Forward Store', 'store@fashionforward.com', 'premium', true, 'standard', true);

-- RetailMax Marketing Campaigns
INSERT INTO marketing_campaigns (
  id, company_id, customer_id, name, description, campaign_type, channel, status,
  budget, daily_budget, start_date, end_date, target_audience,
  impressions, clicks, conversions, spend, revenue,
  ctr, cpc, cpm, roas, conversion_rate, created_by_user_id
) VALUES 
  (
    'camp_retailmax_001', 'comp_retailmax_002', 'cust_retailmax_001', 'Summer Fashion Sale', 
    'Seasonal fashion sale targeting women 25-45',
    'seasonal_sale', 'facebook_ads', 'active',
    75000.00, 2500.00, '2024-05-01', '2024-08-31', 'Women 25-45, Fashion enthusiasts, Urban areas',
    3200000, 96000, 4800, 48000.00, 240000.00,
    3.0, 0.50, 15.00, 5.0, 5.0, 'user_retailmax_manager'
  ),
  (
    'camp_retailmax_002', 'comp_retailmax_002', 'cust_retailmax_001', 'Back to School', 
    'Back to school campaign for kids and teens clothing',
    'seasonal', 'instagram_ads', 'completed',
    40000.00, 1333.33, '2024-07-01', '2024-09-15', 'Parents with kids 5-18, Back to school shoppers',
    1800000, 72000, 2160, 36000.00, 129600.00,
    4.0, 0.50, 20.00, 3.6, 3.0, 'user_retailmax_admin'
  );

-- RetailMax Social Media
INSERT INTO social_media_accounts (
  id, company_id, customer_id, platform, account_name, account_handle, followers_count, following_count, posts_count, is_active
) VALUES 
  ('social_retailmax_001', 'comp_retailmax_002', 'cust_retailmax_001', 'instagram', 'Fashion Forward', '@fashionforward_store', 125000, 890, 2456, true),
  ('social_retailmax_002', 'comp_retailmax_002', 'cust_retailmax_001', 'facebook', 'Fashion Forward Store', '@fashionforwardstore', 89000, 450, 1890, true);

-- RetailMax KPIs
INSERT INTO custom_kpis (
  id, company_id, customer_id, created_by_user_id, name, description, category, data_source,
  calculation_type, display_format, target_value, threshold_good, threshold_warning, is_active, visible_to_roles
) VALUES 
  ('kpi_retailmax_conv', 'comp_retailmax_002', 'cust_retailmax_001', 'user_retailmax_admin', 
   'Conversion Rate', 'E-commerce conversion rate for Fashion Forward', 'sales', 'database',
   'ratio', 'percentage', 4.5, 5.0, 3.5, true, ARRAY['customer', 'company_admin', 'manager']),
  ('kpi_retailmax_aov', 'comp_retailmax_002', 'cust_retailmax_001', 'user_retailmax_manager', 
   'Average Order Value', 'Average order value for online sales', 'sales', 'database',
   'avg', 'currency', 85.00, 95.00, 75.00, true, ARRAY['customer', 'company_admin', 'manager']);

-- RetailMax Tickets
INSERT INTO tickets (
  id, company_id, customer_id, ticket_number, title, description, status, priority, category,
  assigned_to_user_id, created_by_user_id, created_at
) VALUES 
  ('ticket_retailmax_001', 'comp_retailmax_002', 'cust_retailmax_001', 'RETAIL-2024-001',
   'Instagram Ad Performance Issue', 'Instagram ads showing low engagement rates', 'open', 'high', 'performance',
   'user_retailmax_manager', 'user_retailmax_customer', NOW() - INTERVAL '3 days'),
  ('ticket_retailmax_002', 'comp_retailmax_002', 'cust_retailmax_001', 'RETAIL-2024-002',
   'Seasonal Campaign Planning', 'Need assistance with holiday season campaign strategy', 'resolved', 'medium', 'planning',
   'user_retailmax_admin', 'user_retailmax_customer', NOW() - INTERVAL '1 week');

-- ===============================
-- COMPANY 3: HealthTech Startup
-- ===============================
INSERT INTO companies (id, name, email, subscription_plan, max_users, is_active, created_at) VALUES 
  ('comp_healthtech_003', 'HealthTech Startup', 'admin@healthtech-startup.com', 'standard', 25, true, NOW() - INTERVAL '3 months');

-- HealthTech Users
INSERT INTO users (id, company_id, name, email, user_type, is_active, created_at) VALUES 
  ('user_healthtech_admin', 'comp_healthtech_003', 'Dr. Amanda Foster', 'admin@healthtech-startup.com', 'company_admin', true, NOW() - INTERVAL '3 months'),
  ('user_healthtech_manager', 'comp_healthtech_003', 'Robert Kim', 'manager@healthtech-startup.com', 'manager', true, NOW() - INTERVAL '2 months'),
  ('user_healthtech_customer', 'comp_healthtech_003', 'Jennifer Lee', 'customer@healthtech-startup.com', 'customer', true, NOW() - INTERVAL '1 month');

-- HealthTech Customers
INSERT INTO customers (id, company_id, name, email, subscription_plan, is_active, kpi_access_level, custom_kpis_enabled) VALUES 
  ('cust_healthtech_001', 'comp_healthtech_003', 'MedPractice Group', 'contact@medpractice.com', 'standard', true, 'basic', true);

-- HealthTech Marketing Campaigns
INSERT INTO marketing_campaigns (
  id, company_id, customer_id, name, description, campaign_type, channel, status,
  budget, daily_budget, start_date, end_date, target_audience,
  impressions, clicks, conversions, spend, revenue,
  ctr, cpc, cpm, roas, conversion_rate, created_by_user_id
) VALUES 
  (
    'camp_healthtech_001', 'comp_healthtech_003', 'cust_healthtech_001', 'Telemedicine App Launch', 
    'Launch campaign for new telemedicine mobile app',
    'app_launch', 'google_ads', 'active',
    25000.00, 833.33, '2024-08-01', '2024-11-30', 'Healthcare professionals, Doctors, Nurses',
    980000, 19600, 588, 14700.00, 58800.00,
    2.0, 0.75, 15.00, 4.0, 3.0, 'user_healthtech_manager'
  ),
  (
    'camp_healthtech_002', 'comp_healthtech_003', 'cust_healthtech_001', 'Medical Conference Sponsorship', 
    'Sponsorship campaign for healthcare technology conference',
    'event_sponsorship', 'linkedin', 'completed',
    15000.00, 500.00, '2024-09-01', '2024-09-30', 'Healthcare executives, Medical professionals',
    450000, 9000, 180, 13500.00, 27000.00,
    2.0, 1.50, 30.00, 2.0, 2.0, 'user_healthtech_admin'
  );

-- HealthTech Social Media
INSERT INTO social_media_accounts (
  id, company_id, customer_id, platform, account_name, account_handle, followers_count, following_count, posts_count, is_active
) VALUES 
  ('social_healthtech_001', 'comp_healthtech_003', 'cust_healthtech_001', 'linkedin', 'HealthTech Startup', '@healthtech-startup', 8500, 650, 245, true),
  ('social_healthtech_002', 'comp_healthtech_003', 'cust_healthtech_001', 'twitter', 'HealthTech Startup', '@healthtechstartup', 5200, 890, 456, true);

-- HealthTech KPIs
INSERT INTO custom_kpis (
  id, company_id, customer_id, created_by_user_id, name, description, category, data_source,
  calculation_type, display_format, target_value, threshold_good, threshold_warning, is_active, visible_to_roles
) VALUES 
  ('kpi_healthtech_downloads', 'comp_healthtech_003', 'cust_healthtech_001', 'user_healthtech_admin', 
   'App Downloads', 'Monthly app downloads from campaigns', 'marketing', 'database',
   'sum', 'number', 1000.0, 1200.0, 800.0, true, ARRAY['customer', 'company_admin', 'manager']),
  ('kpi_healthtech_cac', 'comp_healthtech_003', 'cust_healthtech_001', 'user_healthtech_manager', 
   'Customer Acquisition Cost', 'Cost to acquire new healthcare clients', 'marketing', 'database',
   'ratio', 'currency', 75.00, 60.00, 90.00, true, ARRAY['customer', 'company_admin', 'manager']);

-- HealthTech Tickets
INSERT INTO tickets (
  id, company_id, customer_id, ticket_number, title, description, status, priority, category,
  assigned_to_user_id, created_by_user_id, created_at
) VALUES 
  ('ticket_healthtech_001', 'comp_healthtech_003', 'cust_healthtech_001', 'HEALTH-2024-001',
   'Compliance Review Request', 'Need HIPAA compliance review for marketing materials', 'in_progress', 'high', 'compliance',
   'user_healthtech_admin', 'user_healthtech_customer', NOW() - INTERVAL '5 days'),
  ('ticket_healthtech_002', 'comp_healthtech_003', 'cust_healthtech_001', 'HEALTH-2024-002',
   'Target Audience Refinement', 'Request to refine targeting for medical professionals', 'open', 'medium', 'targeting',
   'user_healthtech_manager', 'user_healthtech_customer', NOW() - INTERVAL '1 day');

-- ===============================
-- ADD SAMPLE KPI VALUES FOR TRENDS
-- ===============================

-- TechCorp KPI Values (Last 30 days)
INSERT INTO kpi_values (id, kpi_id, date_recorded, time_period, value, target_value, data_source) VALUES 
  ('val_techcorp_001', 'kpi_techcorp_roas', CURRENT_DATE - INTERVAL '29 days', 'daily', 7.2, 8.0, 'calculated'),
  ('val_techcorp_002', 'kpi_techcorp_roas', CURRENT_DATE - INTERVAL '28 days', 'daily', 7.5, 8.0, 'calculated'),
  ('val_techcorp_003', 'kpi_techcorp_roas', CURRENT_DATE - INTERVAL '27 days', 'daily', 7.8, 8.0, 'calculated'),
  ('val_techcorp_004', 'kpi_techcorp_roas', CURRENT_DATE - INTERVAL '26 days', 'daily', 8.1, 8.0, 'calculated'),
  ('val_techcorp_005', 'kpi_techcorp_roas', CURRENT_DATE - INTERVAL '25 days', 'daily', 8.3, 8.0, 'calculated'),
  ('val_techcorp_006', 'kpi_techcorp_leads', CURRENT_DATE - INTERVAL '6 days', 'weekly', 580, 500, 'calculated'),
  ('val_techcorp_007', 'kpi_techcorp_leads', CURRENT_DATE, 'weekly', 620, 500, 'calculated');

-- RetailMax KPI Values (Last 30 days)
INSERT INTO kpi_values (id, kpi_id, date_recorded, time_period, value, target_value, data_source) VALUES 
  ('val_retailmax_001', 'kpi_retailmax_conv', CURRENT_DATE - INTERVAL '29 days', 'daily', 4.2, 4.5, 'calculated'),
  ('val_retailmax_002', 'kpi_retailmax_conv', CURRENT_DATE - INTERVAL '28 days', 'daily', 4.4, 4.5, 'calculated'),
  ('val_retailmax_003', 'kpi_retailmax_conv', CURRENT_DATE - INTERVAL '27 days', 'daily', 4.6, 4.5, 'calculated'),
  ('val_retailmax_004', 'kpi_retailmax_conv', CURRENT_DATE - INTERVAL '26 days', 'daily', 4.8, 4.5, 'calculated'),
  ('val_retailmax_005', 'kpi_retailmax_conv', CURRENT_DATE - INTERVAL '25 days', 'daily', 4.7, 4.5, 'calculated'),
  ('val_retailmax_006', 'kpi_retailmax_aov', CURRENT_DATE - INTERVAL '6 days', 'weekly', 88.50, 85.00, 'calculated'),
  ('val_retailmax_007', 'kpi_retailmax_aov', CURRENT_DATE, 'weekly', 92.30, 85.00, 'calculated');

-- HealthTech KPI Values (Last 30 days)
INSERT INTO kpi_values (id, kpi_id, date_recorded, time_period, value, target_value, data_source) VALUES 
  ('val_healthtech_001', 'kpi_healthtech_downloads', CURRENT_DATE - INTERVAL '29 days', 'daily', 850, 1000, 'calculated'),
  ('val_healthtech_002', 'kpi_healthtech_downloads', CURRENT_DATE - INTERVAL '28 days', 'daily', 920, 1000, 'calculated'),
  ('val_healthtech_003', 'kpi_healthtech_downloads', CURRENT_DATE - INTERVAL '27 days', 'daily', 980, 1000, 'calculated'),
  ('val_healthtech_004', 'kpi_healthtech_downloads', CURRENT_DATE - INTERVAL '26 days', 'daily', 1050, 1000, 'calculated'),
  ('val_healthtech_005', 'kpi_healthtech_downloads', CURRENT_DATE - INTERVAL '25 days', 'daily', 1120, 1000, 'calculated'),
  ('val_healthtech_006', 'kpi_healthtech_cac', CURRENT_DATE - INTERVAL '6 days', 'weekly', 78.50, 75.00, 'calculated'),
  ('val_healthtech_007', 'kpi_healthtech_cac', CURRENT_DATE, 'weekly', 72.25, 75.00, 'calculated');

-- ===============================
-- CREATE DASHBOARDS FOR EACH COMPANY
-- ===============================

-- TechCorp Dashboard
INSERT INTO kpi_dashboards (
  id, company_id, customer_id, created_by_user_id, name, description, is_default, layout_config, is_public, visible_to_roles
) VALUES 
  ('dash_techcorp_001', 'comp_techcorp_001', 'cust_techcorp_001', 'user_techcorp_admin', 
   'TechCorp Analytics Dashboard', 'Enterprise software campaign performance dashboard',
   true, '{"columns": 3, "rows": 4, "responsive": true}', false, ARRAY['customer', 'company_admin', 'manager']);

-- RetailMax Dashboard
INSERT INTO kpi_dashboards (
  id, company_id, customer_id, created_by_user_id, name, description, is_default, layout_config, is_public, visible_to_roles
) VALUES 
  ('dash_retailmax_001', 'comp_retailmax_002', 'cust_retailmax_001', 'user_retailmax_admin', 
   'Fashion Forward Dashboard', 'E-commerce performance tracking dashboard',
   true, '{"columns": 3, "rows": 4, "responsive": true}', false, ARRAY['customer', 'company_admin', 'manager']);

-- HealthTech Dashboard
INSERT INTO kpi_dashboards (
  id, company_id, customer_id, created_by_user_id, name, description, is_default, layout_config, is_public, visible_to_roles
) VALUES 
  ('dash_healthtech_001', 'comp_healthtech_003', 'cust_healthtech_001', 'user_healthtech_admin', 
   'HealthTech Performance Dashboard', 'Medical app marketing performance tracking',
   true, '{"columns": 3, "rows": 4, "responsive": true}', false, ARRAY['customer', 'company_admin', 'manager']);

COMMIT;

-- ===============================
-- VERIFICATION QUERIES
-- ===============================
SELECT 'Data Isolation Verification:' as status;

SELECT 
  'Company' as entity,
  name as company_name,
  id as company_id
FROM companies 
WHERE id LIKE 'comp_%'
ORDER BY created_at;

SELECT 
  'Users per Company' as entity,
  c.name as company_name,
  COUNT(u.id) as user_count,
  STRING_AGG(u.user_type, ', ') as user_types
FROM companies c
LEFT JOIN users u ON c.id = u.company_id
WHERE c.id LIKE 'comp_%'
GROUP BY c.id, c.name
ORDER BY c.created_at;

SELECT 
  'Customers per Company' as entity,
  c.name as company_name,
  COUNT(cu.id) as customer_count
FROM companies c
LEFT JOIN customers cu ON c.id = cu.company_id
WHERE c.id LIKE 'comp_%'
GROUP BY c.id, c.name
ORDER BY c.created_at;

SELECT 
  'Campaigns per Company' as entity,
  c.name as company_name,
  COUNT(mc.id) as campaign_count,
  SUM(mc.budget) as total_budget
FROM companies c
LEFT JOIN marketing_campaigns mc ON c.id = mc.company_id
WHERE c.id LIKE 'comp_%'
GROUP BY c.id, c.name
ORDER BY c.created_at;

SELECT 
  'KPIs per Company' as entity,
  c.name as company_name,
  COUNT(k.id) as kpi_count
FROM companies c
LEFT JOIN custom_kpis k ON c.id = k.company_id
WHERE c.id LIKE 'comp_%'
GROUP BY c.id, c.name
ORDER BY c.created_at;

SELECT 
  'Tickets per Company' as entity,
  c.name as company_name,
  COUNT(t.id) as ticket_count
FROM companies c
LEFT JOIN tickets t ON c.id = t.company_id
WHERE c.id LIKE 'comp_%'
GROUP BY c.id, c.name
ORDER BY c.created_at;