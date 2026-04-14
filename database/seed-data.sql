-- Database Seed Data for Custom KPI System Demo
-- This script creates sample data to demonstrate the custom KPI and role-based dashboard functionality

-- First, let's insert sample companies and users
INSERT INTO companies (id, name, email, subscription_plan, max_users, is_active) VALUES 
  ('comp_demo_123', 'Demo Marketing Agency', 'demo@marketingagency.com', 'enterprise', 50, true),
  ('comp_demo_456', 'Acme Corporation', 'admin@acmecorp.com', 'premium', 25, true)
ON CONFLICT (id) DO NOTHING;

-- Insert sample users with different roles
INSERT INTO users (id, company_id, name, email, user_type, is_active, created_at) VALUES 
  ('user_admin_123', 'comp_demo_123', 'John Admin', 'admin@marketingagency.com', 'company_admin', true, NOW()),
  ('user_manager_456', 'comp_demo_123', 'Sarah Manager', 'manager@marketingagency.com', 'manager', true, NOW()),
  ('user_customer_789', 'comp_demo_123', 'Mike Customer', 'customer@acmecorp.com', 'customer', true, NOW()),
  ('user_viewer_101', 'comp_demo_123', 'Lisa Viewer', 'viewer@marketingagency.com', 'viewer', true, NOW())
ON CONFLICT (id) DO NOTHING;

-- Insert sample marketing campaigns with real data
INSERT INTO marketing_campaigns (
  id, company_id, customer_id, name, description, campaign_type, channel, status,
  budget, daily_budget, start_date, end_date, target_audience,
  impressions, clicks, conversions, spend, revenue,
  ctr, cpc, cpm, roas, conversion_rate,
  created_by_user_id, created_at, updated_at
) VALUES 
  (
    'camp_demo_001', 'comp_demo_123', NULL, 'Q1 Brand Awareness Campaign', 
    'Multi-channel brand awareness campaign focusing on millennials',
    'brand_awareness', 'social', 'active',
    50000.00, 1666.67, '2024-01-01', '2024-03-31', 'Millennials 25-40, Urban areas',
    2500000, 45000, 1200, 28000.50, 180000.00,
    1.8, 0.62, 11.20, 6.43, 2.67,
    'user_admin_123', NOW(), NOW()
  ),
  (
    'camp_demo_002', 'comp_demo_123', 'user_customer_789', 'Acme Product Launch', 
    'Product launch campaign for new software release',
    'product_launch', 'paid', 'active',
    25000.00, 833.33, '2024-02-01', '2024-04-30', 'B2B decision makers, Tech industry',
    850000, 18500, 750, 15200.00, 112500.00,
    2.18, 0.82, 17.88, 7.40, 4.05,
    'user_manager_456', NOW(), NOW()
  ),
  (
    'camp_demo_003', 'comp_demo_123', NULL, 'Summer Sale Campaign', 
    'Seasonal promotional campaign for summer products',
    'promotion', 'search', 'completed',
    15000.00, 500.00, '2024-06-01', '2024-08-31', 'Existing customers, Summer product interests',
    1200000, 32000, 960, 14800.00, 86400.00,
    2.67, 0.46, 12.33, 5.84, 3.00,
    'user_admin_123', NOW(), NOW()
  );

-- Insert daily performance data for campaigns
INSERT INTO campaign_daily_performance (
  id, campaign_id, date, impressions, clicks, conversions, spend, revenue,
  ctr, cpc, cpm, roas, data_source, last_updated_at
) VALUES 
  -- Data for Q1 Brand Campaign (last 7 days)
  ('perf_001_001', 'camp_demo_001', CURRENT_DATE - INTERVAL '6 days', 35000, 630, 15, 420.50, 2250.00, 1.8, 0.67, 12.01, 5.35, 'mcp_integration', NOW()),
  ('perf_001_002', 'camp_demo_001', CURRENT_DATE - INTERVAL '5 days', 38000, 684, 18, 456.80, 2700.00, 1.8, 0.67, 12.02, 5.91, 'mcp_integration', NOW()),
  ('perf_001_003', 'camp_demo_001', CURRENT_DATE - INTERVAL '4 days', 42000, 756, 20, 505.20, 3000.00, 1.8, 0.67, 12.03, 5.94, 'mcp_integration', NOW()),
  ('perf_001_004', 'camp_demo_001', CURRENT_DATE - INTERVAL '3 days', 40000, 720, 19, 481.20, 2850.00, 1.8, 0.67, 12.03, 5.92, 'mcp_integration', NOW()),
  ('perf_001_005', 'camp_demo_001', CURRENT_DATE - INTERVAL '2 days', 45000, 810, 22, 541.70, 3300.00, 1.8, 0.67, 12.04, 6.09, 'mcp_integration', NOW()),
  ('perf_001_006', 'camp_demo_001', CURRENT_DATE - INTERVAL '1 days', 47000, 846, 25, 566.20, 3750.00, 1.8, 0.67, 12.05, 6.62, 'mcp_integration', NOW()),
  ('perf_001_007', 'camp_demo_001', CURRENT_DATE, 44000, 792, 21, 529.60, 3150.00, 1.8, 0.67, 12.04, 5.95, 'mcp_integration', NOW()),
  
  -- Data for Acme Product Launch (last 7 days)
  ('perf_002_001', 'camp_demo_002', CURRENT_DATE - INTERVAL '6 days', 12000, 260, 10, 213.20, 1500.00, 2.17, 0.82, 17.77, 7.04, 'mcp_integration', NOW()),
  ('perf_002_002', 'camp_demo_002', CURRENT_DATE - INTERVAL '5 days', 13500, 293, 12, 240.26, 1800.00, 2.17, 0.82, 17.80, 7.49, 'mcp_integration', NOW()),
  ('perf_002_003', 'camp_demo_002', CURRENT_DATE - INTERVAL '4 days', 11800, 256, 11, 209.92, 1650.00, 2.17, 0.82, 17.79, 7.86, 'mcp_integration', NOW()),
  ('perf_002_004', 'camp_demo_002', CURRENT_DATE - INTERVAL '3 days', 14200, 308, 13, 252.56, 1950.00, 2.17, 0.82, 17.78, 7.72, 'mcp_integration', NOW()),
  ('perf_002_005', 'camp_demo_002', CURRENT_DATE - INTERVAL '2 days', 15100, 328, 15, 269.00, 2250.00, 2.17, 0.82, 17.81, 8.36, 'mcp_integration', NOW()),
  ('perf_002_006', 'camp_demo_002', CURRENT_DATE - INTERVAL '1 days', 13800, 299, 12, 245.18, 1800.00, 2.17, 0.82, 17.77, 7.34, 'mcp_integration', NOW()),
  ('perf_002_007', 'camp_demo_002', CURRENT_DATE, 16500, 358, 16, 293.56, 2400.00, 2.17, 0.82, 17.79, 8.17, 'mcp_integration', NOW());

-- Insert social media accounts
INSERT INTO social_media_accounts (
  id, company_id, customer_id, platform, account_name, account_handle, account_url,
  followers_count, following_count, posts_count, is_active, sync_status, created_at, updated_at
) VALUES 
  ('social_001', 'comp_demo_123', NULL, 'facebook', 'Demo Marketing Agency', '@demomarketing', 'https://facebook.com/demomarketing', 15420, 847, 324, true, 'success', NOW(), NOW()),
  ('social_002', 'comp_demo_123', NULL, 'instagram', 'Demo Marketing', '@demo_marketing', 'https://instagram.com/demo_marketing', 28750, 1204, 567, true, 'success', NOW(), NOW()),
  ('social_003', 'comp_demo_123', 'user_customer_789', 'linkedin', 'Acme Corporation', '@acme-corp', 'https://linkedin.com/company/acme-corp', 8920, 445, 156, true, 'success', NOW(), NOW()),
  ('social_004', 'comp_demo_123', NULL, 'twitter', 'Demo Marketing', '@demomarketing', 'https://twitter.com/demomarketing', 12340, 956, 892, true, 'success', NOW(), NOW());

-- Insert social media posts with engagement data
INSERT INTO social_media_posts (
  id, account_id, platform_post_id, post_type, content, hashtags,
  likes_count, comments_count, shares_count, saves_count, views_count, reach, impressions,
  engagement_rate, published_at, last_updated_at
) VALUES 
  ('post_001', 'social_001', 'fb_12345678', 'post', 'Check out our latest marketing insights! 📈 #MarketingTips #DigitalStrategy', ARRAY['MarketingTips', 'DigitalStrategy'], 
   245, 18, 32, 67, 5420, 4890, 6200, 5.92, CURRENT_TIMESTAMP - INTERVAL '2 hours', NOW()),
  ('post_002', 'social_002', 'ig_87654321', 'post', 'Behind the scenes of our creative process 🎨 #CreativeProcess #BehindTheScenes', ARRAY['CreativeProcess', 'BehindTheScenes'], 
   892, 45, 123, 234, 12350, 11200, 14500, 9.15, CURRENT_TIMESTAMP - INTERVAL '5 hours', NOW()),
  ('post_003', 'social_003', 'li_11223344', 'post', 'Acme Corp is proud to announce our new software release! #Innovation #TechNews', ARRAY['Innovation', 'TechNews'], 
   156, 28, 45, 89, 3450, 2980, 4200, 10.74, CURRENT_TIMESTAMP - INTERVAL '1 day', NOW()),
  ('post_004', 'social_004', 'tw_99887766', 'post', 'Marketing automation trends for 2024 🚀 What are you most excited about? #MarketingAutomation #2024Trends', ARRAY['MarketingAutomation', '2024Trends'], 
   78, 15, 24, 0, 2100, 1890, 2450, 6.19, CURRENT_TIMESTAMP - INTERVAL '3 hours', NOW());

-- Insert custom KPIs for different user types
INSERT INTO custom_kpis (
  id, company_id, customer_id, created_by_user_id, name, description, category, data_source,
  calculation_type, source_table, source_column, custom_formula, filters, display_format,
  target_value, threshold_good, threshold_warning, is_active, is_public, visible_to_roles
) VALUES 
  -- Company-wide KPIs (visible to all)
  (
    'kpi_roas_001', 'comp_demo_123', NULL, 'user_admin_123', 
    'Overall ROAS', 'Return on Ad Spend across all campaigns', 'marketing', 'database',
    'ratio', 'marketing_campaigns', 'revenue,spend', 'SUM(revenue) / SUM(spend)', '{}', 'number',
    5.0, 6.0, 4.0, true, true, ARRAY['company_admin', 'manager', 'user', 'customer', 'viewer']
  ),
  (
    'kpi_ctr_001', 'comp_demo_123', NULL, 'user_admin_123', 
    'Average CTR', 'Click-through rate across all active campaigns', 'marketing', 'database',
    'avg', 'marketing_campaigns', 'ctr', 'AVG(ctr)', '{"status": "active"}', 'percentage',
    2.5, 3.0, 2.0, true, true, ARRAY['company_admin', 'manager', 'user', 'customer', 'viewer']
  ),
  (
    'kpi_social_eng_001', 'comp_demo_123', NULL, 'user_manager_456', 
    'Social Engagement Rate', 'Average engagement rate across all social media posts', 'marketing', 'database',
    'avg', 'social_media_posts', 'engagement_rate', 'AVG(engagement_rate)', '{}', 'percentage',
    8.0, 10.0, 6.0, true, true, ARRAY['company_admin', 'manager', 'user']
  ),
  
  -- Customer-specific KPIs
  (
    'kpi_acme_conv_001', 'comp_demo_123', 'user_customer_789', 'user_customer_789', 
    'Acme Conversion Rate', 'Conversion rate for Acme Corporation campaigns', 'marketing', 'database',
    'avg', 'marketing_campaigns', 'conversion_rate', 'AVG(conversion_rate)', '{"customer_id": "user_customer_789"}', 'percentage',
    4.0, 5.0, 3.0, true, false, ARRAY['customer', 'company_admin', 'manager']
  ),
  (
    'kpi_acme_cost_001', 'comp_demo_123', 'user_customer_789', 'user_manager_456', 
    'Acme Cost Per Lead', 'Cost per lead for Acme campaigns', 'marketing', 'calculated',
    'custom_formula', NULL, NULL, 'SUM(spend) / SUM(conversions)', '{"customer_id": "user_customer_789"}', 'currency',
    20.0, 15.0, 25.0, true, false, ARRAY['customer', 'company_admin', 'manager']
  ),
  
  -- Advanced KPIs for admins/managers
  (
    'kpi_profit_margin_001', 'comp_demo_123', NULL, 'user_admin_123', 
    'Campaign Profit Margin', 'Profit margin calculation: (Revenue - Spend) / Revenue * 100', 'financial', 'calculated',
    'custom_formula', NULL, NULL, '(SUM(revenue) - SUM(spend)) / SUM(revenue) * 100', '{}', 'percentage',
    30.0, 40.0, 20.0, true, false, ARRAY['company_admin', 'manager']
  );

-- Insert KPI values (historical data for charts)
INSERT INTO kpi_values (id, kpi_id, date_recorded, time_period, value, target_value, previous_period_value, data_source) VALUES 
  -- ROAS data for last 30 days (daily values)
  ('val_roas_001', 'kpi_roas_001', CURRENT_DATE - INTERVAL '30 days', 'daily', 5.2, 5.0, 4.8, 'calculated'),
  ('val_roas_002', 'kpi_roas_001', CURRENT_DATE - INTERVAL '29 days', 'daily', 5.4, 5.0, 5.2, 'calculated'),
  ('val_roas_003', 'kpi_roas_001', CURRENT_DATE - INTERVAL '28 days', 'daily', 5.1, 5.0, 5.4, 'calculated'),
  ('val_roas_004', 'kpi_roas_001', CURRENT_DATE - INTERVAL '27 days', 'daily', 5.6, 5.0, 5.1, 'calculated'),
  ('val_roas_005', 'kpi_roas_001', CURRENT_DATE - INTERVAL '26 days', 'daily', 5.8, 5.0, 5.6, 'calculated'),
  ('val_roas_006', 'kpi_roas_001', CURRENT_DATE - INTERVAL '25 days', 'daily', 5.3, 5.0, 5.8, 'calculated'),
  ('val_roas_007', 'kpi_roas_001', CURRENT_DATE - INTERVAL '24 days', 'daily', 5.9, 5.0, 5.3, 'calculated'),
  ('val_roas_008', 'kpi_roas_001', CURRENT_DATE - INTERVAL '23 days', 'daily', 6.1, 5.0, 5.9, 'calculated'),
  ('val_roas_009', 'kpi_roas_001', CURRENT_DATE - INTERVAL '22 days', 'daily', 5.7, 5.0, 6.1, 'calculated'),
  ('val_roas_010', 'kpi_roas_001', CURRENT_DATE - INTERVAL '21 days', 'daily', 6.0, 5.0, 5.7, 'calculated'),
  ('val_roas_011', 'kpi_roas_001', CURRENT_DATE - INTERVAL '20 days', 'daily', 6.2, 5.0, 6.0, 'calculated'),
  ('val_roas_012', 'kpi_roas_001', CURRENT_DATE - INTERVAL '19 days', 'daily', 5.8, 5.0, 6.2, 'calculated'),
  ('val_roas_013', 'kpi_roas_001', CURRENT_DATE - INTERVAL '18 days', 'daily', 6.3, 5.0, 5.8, 'calculated'),
  ('val_roas_014', 'kpi_roas_001', CURRENT_DATE - INTERVAL '17 days', 'daily', 6.5, 5.0, 6.3, 'calculated'),
  ('val_roas_015', 'kpi_roas_001', CURRENT_DATE - INTERVAL '16 days', 'daily', 6.1, 5.0, 6.5, 'calculated'),
  ('val_roas_016', 'kpi_roas_001', CURRENT_DATE - INTERVAL '15 days', 'daily', 6.4, 5.0, 6.1, 'calculated'),
  ('val_roas_017', 'kpi_roas_001', CURRENT_DATE - INTERVAL '14 days', 'daily', 6.7, 5.0, 6.4, 'calculated'),
  ('val_roas_018', 'kpi_roas_001', CURRENT_DATE - INTERVAL '13 days', 'daily', 6.3, 5.0, 6.7, 'calculated'),
  ('val_roas_019', 'kpi_roas_001', CURRENT_DATE - INTERVAL '12 days', 'daily', 6.8, 5.0, 6.3, 'calculated'),
  ('val_roas_020', 'kpi_roas_001', CURRENT_DATE - INTERVAL '11 days', 'daily', 6.6, 5.0, 6.8, 'calculated'),
  ('val_roas_021', 'kpi_roas_001', CURRENT_DATE - INTERVAL '10 days', 'daily', 6.9, 5.0, 6.6, 'calculated'),
  ('val_roas_022', 'kpi_roas_001', CURRENT_DATE - INTERVAL '9 days', 'daily', 7.1, 5.0, 6.9, 'calculated'),
  ('val_roas_023', 'kpi_roas_001', CURRENT_DATE - INTERVAL '8 days', 'daily', 6.8, 5.0, 7.1, 'calculated'),
  ('val_roas_024', 'kpi_roas_001', CURRENT_DATE - INTERVAL '7 days', 'daily', 7.0, 5.0, 6.8, 'calculated'),
  ('val_roas_025', 'kpi_roas_001', CURRENT_DATE - INTERVAL '6 days', 'daily', 7.2, 5.0, 7.0, 'calculated'),
  ('val_roas_026', 'kpi_roas_001', CURRENT_DATE - INTERVAL '5 days', 'daily', 6.9, 5.0, 7.2, 'calculated'),
  ('val_roas_027', 'kpi_roas_001', CURRENT_DATE - INTERVAL '4 days', 'daily', 7.3, 5.0, 6.9, 'calculated'),
  ('val_roas_028', 'kpi_roas_001', CURRENT_DATE - INTERVAL '3 days', 'daily', 7.1, 5.0, 7.3, 'calculated'),
  ('val_roas_029', 'kpi_roas_001', CURRENT_DATE - INTERVAL '2 days', 'daily', 7.4, 5.0, 7.1, 'calculated'),
  ('val_roas_030', 'kpi_roas_001', CURRENT_DATE - INTERVAL '1 days', 'daily', 7.6, 5.0, 7.4, 'calculated'),
  ('val_roas_031', 'kpi_roas_001', CURRENT_DATE, 'daily', 7.3, 5.0, 7.6, 'calculated'),
  
  -- CTR data (weekly values)
  ('val_ctr_001', 'kpi_ctr_001', CURRENT_DATE - INTERVAL '28 days', 'weekly', 1.95, 2.5, 1.88, 'calculated'),
  ('val_ctr_002', 'kpi_ctr_001', CURRENT_DATE - INTERVAL '21 days', 'weekly', 2.12, 2.5, 1.95, 'calculated'),
  ('val_ctr_003', 'kpi_ctr_001', CURRENT_DATE - INTERVAL '14 days', 'weekly', 2.34, 2.5, 2.12, 'calculated'),
  ('val_ctr_004', 'kpi_ctr_001', CURRENT_DATE - INTERVAL '7 days', 'weekly', 2.58, 2.5, 2.34, 'calculated'),
  ('val_ctr_005', 'kpi_ctr_001', CURRENT_DATE, 'weekly', 2.67, 2.5, 2.58, 'calculated'),
  
  -- Social engagement data
  ('val_social_001', 'kpi_social_eng_001', CURRENT_DATE - INTERVAL '7 days', 'daily', 7.2, 8.0, 6.8, 'calculated'),
  ('val_social_002', 'kpi_social_eng_001', CURRENT_DATE - INTERVAL '6 days', 'daily', 8.1, 8.0, 7.2, 'calculated'),
  ('val_social_003', 'kpi_social_eng_001', CURRENT_DATE - INTERVAL '5 days', 'daily', 8.5, 8.0, 8.1, 'calculated'),
  ('val_social_004', 'kpi_social_eng_001', CURRENT_DATE - INTERVAL '4 days', 'daily', 7.9, 8.0, 8.5, 'calculated'),
  ('val_social_005', 'kpi_social_eng_001', CURRENT_DATE - INTERVAL '3 days', 'daily', 9.2, 8.0, 7.9, 'calculated'),
  ('val_social_006', 'kpi_social_eng_001', CURRENT_DATE - INTERVAL '2 days', 'daily', 8.7, 8.0, 9.2, 'calculated'),
  ('val_social_007', 'kpi_social_eng_001', CURRENT_DATE - INTERVAL '1 days', 'daily', 9.1, 8.0, 8.7, 'calculated'),
  ('val_social_008', 'kpi_social_eng_001', CURRENT_DATE, 'daily', 8.9, 8.0, 9.1, 'calculated'),
  
  -- Acme-specific KPI values
  ('val_acme_conv_001', 'kpi_acme_conv_001', CURRENT_DATE - INTERVAL '14 days', 'weekly', 3.8, 4.0, 3.5, 'calculated'),
  ('val_acme_conv_002', 'kpi_acme_conv_001', CURRENT_DATE - INTERVAL '7 days', 'weekly', 4.2, 4.0, 3.8, 'calculated'),
  ('val_acme_conv_003', 'kpi_acme_conv_001', CURRENT_DATE, 'weekly', 4.6, 4.0, 4.2, 'calculated'),
  
  ('val_acme_cost_001', 'kpi_acme_cost_001', CURRENT_DATE - INTERVAL '14 days', 'weekly', 22.50, 20.0, 24.30, 'calculated'),
  ('val_acme_cost_002', 'kpi_acme_cost_001', CURRENT_DATE - INTERVAL '7 days', 'weekly', 19.80, 20.0, 22.50, 'calculated'),
  ('val_acme_cost_003', 'kpi_acme_cost_001', CURRENT_DATE, 'weekly', 18.45, 20.0, 19.80, 'calculated');

-- Create sample dashboards
INSERT INTO kpi_dashboards (
  id, company_id, customer_id, created_by_user_id, name, description, is_default, layout_config, is_public, visible_to_roles
) VALUES 
  (
    'dash_overview_001', 'comp_demo_123', NULL, 'user_admin_123', 
    'Marketing Overview Dashboard', 'High-level view of all marketing performance metrics',
    true, '{"columns": 4, "rows": 3, "gridSize": 12, "responsive": true, "widgets": []}', 
    true, ARRAY['company_admin', 'manager', 'user', 'customer', 'viewer']
  ),
  (
    'dash_acme_001', 'comp_demo_123', 'user_customer_789', 'user_manager_456', 
    'Acme Corporation Dashboard', 'Custom dashboard for Acme Corporation metrics',
    true, '{"columns": 3, "rows": 4, "gridSize": 12, "responsive": true, "widgets": []}', 
    false, ARRAY['customer', 'company_admin', 'manager']
  ),
  (
    'dash_social_001', 'comp_demo_123', NULL, 'user_manager_456', 
    'Social Media Performance', 'Dashboard focused on social media metrics and engagement',
    false, '{"columns": 2, "rows": 3, "gridSize": 12, "responsive": true, "widgets": []}', 
    true, ARRAY['company_admin', 'manager', 'user']
  );

-- Create sample widgets for dashboards
INSERT INTO kpi_dashboard_widgets (
  id, dashboard_id, kpi_id, widget_type, title, position_x, position_y, width, height,
  chart_config, time_range, refresh_interval, visible_to_roles
) VALUES 
  -- Marketing Overview Dashboard widgets
  (
    'widget_001', 'dash_overview_001', 'kpi_roas_001', 'metric_card', 'Overall ROAS', 0, 0, 1, 1,
    '{"chartType": "gauge", "colors": ["#10B981", "#F59E0B", "#EF4444"], "showLegend": false, "showGrid": false, "animation": true}',
    '30d', 300, ARRAY['company_admin', 'manager', 'user', 'customer', 'viewer']
  ),
  (
    'widget_002', 'dash_overview_001', 'kpi_ctr_001', 'metric_card', 'Average CTR', 1, 0, 1, 1,
    '{"chartType": "gauge", "colors": ["#3B82F6", "#10B981", "#F59E0B"], "showLegend": false, "showGrid": false, "animation": true}',
    '30d', 300, ARRAY['company_admin', 'manager', 'user', 'customer', 'viewer']
  ),
  (
    'widget_003', 'dash_overview_001', 'kpi_social_eng_001', 'metric_card', 'Social Engagement', 2, 0, 1, 1,
    '{"chartType": "gauge", "colors": ["#8B5CF6", "#10B981", "#F59E0B"], "showLegend": false, "showGrid": false, "animation": true}',
    '7d', 600, ARRAY['company_admin', 'manager', 'user']
  ),
  (
    'widget_004', 'dash_overview_001', 'kpi_roas_001', 'chart', 'ROAS Trend', 0, 1, 4, 2,
    '{"chartType": "line", "colors": ["#10B981"], "showLegend": true, "showGrid": true, "animation": true, "comparison": {"enabled": true, "type": "target"}}',
    '30d', 900, ARRAY['company_admin', 'manager', 'user', 'customer', 'viewer']
  ),
  
  -- Acme Corporation Dashboard widgets  
  (
    'widget_005', 'dash_acme_001', 'kpi_acme_conv_001', 'metric_card', 'Conversion Rate', 0, 0, 1, 1,
    '{"chartType": "gauge", "colors": ["#3B82F6", "#10B981", "#F59E0B"], "showLegend": false, "showGrid": false, "animation": true}',
    '14d', 300, ARRAY['customer', 'company_admin', 'manager']
  ),
  (
    'widget_006', 'dash_acme_001', 'kpi_acme_cost_001', 'metric_card', 'Cost Per Lead', 1, 0, 1, 1,
    '{"chartType": "gauge", "colors": ["#10B981", "#F59E0B", "#EF4444"], "showLegend": false, "showGrid": false, "animation": true}',
    '14d', 300, ARRAY['customer', 'company_admin', 'manager']
  ),
  (
    'widget_007', 'dash_acme_001', 'kpi_acme_conv_001', 'chart', 'Conversion Trend', 0, 1, 2, 2,
    '{"chartType": "area", "colors": ["#3B82F6"], "showLegend": true, "showGrid": true, "animation": true}',
    '30d', 600, ARRAY['customer', 'company_admin', 'manager']
  ),
  (
    'widget_008', 'dash_acme_001', 'kpi_acme_cost_001', 'chart', 'Cost Trend', 0, 3, 2, 1,
    '{"chartType": "bar", "colors": ["#F59E0B"], "showLegend": false, "showGrid": true, "animation": true}',
    '30d', 600, ARRAY['customer', 'company_admin', 'manager']
  ),
  
  -- Social Media Dashboard widgets
  (
    'widget_009', 'dash_social_001', 'kpi_social_eng_001', 'metric_card', 'Engagement Rate', 0, 0, 1, 1,
    '{"chartType": "gauge", "colors": ["#8B5CF6", "#10B981", "#F59E0B"], "showLegend": false, "showGrid": false, "animation": true}',
    '7d', 300, ARRAY['company_admin', 'manager', 'user']
  ),
  (
    'widget_010', 'dash_social_001', 'kpi_social_eng_001', 'chart', 'Daily Engagement', 0, 1, 2, 2,
    '{"chartType": "line", "colors": ["#8B5CF6"], "showLegend": true, "showGrid": true, "animation": true}',
    '14d', 600, ARRAY['company_admin', 'manager', 'user']
  );

-- Insert user preferences to demonstrate role-based customization
INSERT INTO user_preferences (
  id, user_id, company_id, default_dashboard_id, preferred_time_range, preferred_refresh_interval,
  theme, sidebar_collapsed, density, email_notifications, kpi_alerts, threshold_alerts, preferences
) VALUES 
  (
    'pref_admin_001', 'user_admin_123', 'comp_demo_123', 'dash_overview_001', '30d', 300,
    'light', false, 'comfortable', true, true, true, 
    '{"showAdvancedMetrics": true, "enableExport": true, "defaultChartType": "line"}'
  ),
  (
    'pref_manager_001', 'user_manager_456', 'comp_demo_123', 'dash_overview_001', '14d', 600,
    'dark', false, 'compact', true, true, false,
    '{"showAdvancedMetrics": true, "enableExport": false, "defaultChartType": "area"}'
  ),
  (
    'pref_customer_001', 'user_customer_789', 'comp_demo_123', 'dash_acme_001', '7d', 900,
    'auto', true, 'comfortable', false, true, true,
    '{"showAdvancedMetrics": false, "enableExport": true, "defaultChartType": "bar"}'
  );

-- Insert sample KPI alerts
INSERT INTO kpi_alerts (
  id, kpi_id, user_id, alert_type, condition_config, notification_channels, 
  is_active, last_triggered_at, trigger_count
) VALUES 
  (
    'alert_001', 'kpi_roas_001', 'user_admin_123', 'threshold',
    '{"operator": "lt", "value": 4.0, "timeWindow": "24h", "consecutivePeriods": 1}',
    ARRAY['email'], true, NULL, 0
  ),
  (
    'alert_002', 'kpi_acme_conv_001', 'user_customer_789', 'target_missed',
    '{"operator": "lt", "value": 3.5, "timeWindow": "7d", "consecutivePeriods": 2}',
    ARRAY['email'], true, NULL, 0
  ),
  (
    'alert_003', 'kpi_social_eng_001', 'user_manager_456', 'trend',
    '{"operator": "change_lt", "value": -15, "timeWindow": "7d", "consecutivePeriods": 1}',
    ARRAY['email'], true, NULL, 0
  );

-- Add some sample tickets with role-based fields
INSERT INTO tickets (
  id, company_id, customer_id, ticket_number, title, description, status, priority, category, tags,
  internal_notes, escalation_level, customer_visible, custom_fields,
  assigned_to_user_id, created_by_user_id, sla_due_date, created_at, updated_at
) VALUES 
  (
    'ticket_001', 'comp_demo_123', 'user_customer_789', 'TICK-2024-001',
    'Dashboard Performance Issues', 'Customer reports slow loading times on custom dashboard',
    'in_progress', 'high', 'technical', ARRAY['performance', 'dashboard'],
    'Issue seems related to complex KPI calculations. Need to optimize queries.',
    1, true, '{"browser": "Chrome", "loadTime": "8.5s", "widgets": 6}',
    'user_manager_456', 'user_customer_789', CURRENT_DATE + INTERVAL '2 days', NOW() - INTERVAL '1 day', NOW()
  ),
  (
    'ticket_002', 'comp_demo_123', NULL, 'TICK-2024-002',
    'New KPI Request', 'Need to add conversion rate by traffic source KPI',
    'open', 'medium', 'feature_request', ARRAY['kpi', 'enhancement'],
    'This requires new data source integration. Estimate 4-6 hours development time.',
    0, false, '{"requestedBy": "Marketing Team", "priority": "Q2", "complexity": "medium"}',
    'user_admin_123', 'user_manager_456', CURRENT_DATE + INTERVAL '5 days', NOW() - INTERVAL '3 hours', NOW()
  ),
  (
    'ticket_003', 'comp_demo_123', 'user_customer_789', 'TICK-2024-003',
    'Access Permission Issue', 'Cannot view social media widgets on dashboard',
    'resolved', 'low', 'access', ARRAY['permissions', 'social'],
    'Fixed by updating user role permissions. Customer role now included in social widget visibility.',
    0, true, '{"affectedWidgets": ["widget_003", "widget_010"], "resolution": "permissions_updated"}',
    'user_admin_123', 'user_customer_789', CURRENT_DATE + INTERVAL '1 day', NOW() - INTERVAL '2 days', NOW() - INTERVAL '4 hours'
  );

-- Create sample calculation triggers to demonstrate real-time KPI updates
-- These would normally be handled by scheduled jobs or database triggers

COMMIT;

-- Display summary of seeded data
SELECT 
  'Companies' as entity_type, COUNT(*) as count FROM companies WHERE id LIKE 'comp_demo_%'
UNION ALL
SELECT 'Users', COUNT(*) FROM users WHERE company_id LIKE 'comp_demo_%'
UNION ALL  
SELECT 'Marketing Campaigns', COUNT(*) FROM marketing_campaigns WHERE company_id LIKE 'comp_demo_%'
UNION ALL
SELECT 'Campaign Performance Records', COUNT(*) FROM campaign_daily_performance WHERE campaign_id LIKE 'camp_demo_%'
UNION ALL
SELECT 'Social Media Accounts', COUNT(*) FROM social_media_accounts WHERE company_id LIKE 'comp_demo_%'
UNION ALL
SELECT 'Social Media Posts', COUNT(*) FROM social_media_posts WHERE account_id LIKE 'social_%'
UNION ALL
SELECT 'Custom KPIs', COUNT(*) FROM custom_kpis WHERE company_id LIKE 'comp_demo_%'
UNION ALL
SELECT 'KPI Values', COUNT(*) FROM kpi_values WHERE kpi_id LIKE 'kpi_%'
UNION ALL
SELECT 'Dashboards', COUNT(*) FROM kpi_dashboards WHERE company_id LIKE 'comp_demo_%'
UNION ALL
SELECT 'Dashboard Widgets', COUNT(*) FROM kpi_dashboard_widgets WHERE dashboard_id LIKE 'dash_%'
UNION ALL
SELECT 'User Preferences', COUNT(*) FROM user_preferences WHERE company_id LIKE 'comp_demo_%'
UNION ALL
SELECT 'KPI Alerts', COUNT(*) FROM kpi_alerts WHERE kpi_id LIKE 'kpi_%'
UNION ALL
SELECT 'Tickets', COUNT(*) FROM tickets WHERE company_id LIKE 'comp_demo_%';