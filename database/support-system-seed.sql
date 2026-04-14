-- AI-Powered Support System - Seed Data
-- Creates teams, members, sample tickets, KB articles, and escalation rules

-- =====================================================
-- SUPPORT TEAMS
-- =====================================================

-- Marketing Operations Team
INSERT INTO support_teams (id, company_id, name, department, description, skills, categories, max_concurrent_tickets, working_hours, sla_targets) VALUES
('team_marketing_ops', 'company_techcorp', 'Marketing Operations', 'marketing_ops', 'Campaign setup, optimization, performance troubleshooting', 
 ARRAY['campaign_management', 'google_ads', 'meta_ads', 'linkedin_ads', 'optimization', 'budget_management'],
 ARRAY['campaign_performance', 'platform_training', 'general_inquiry'],
 50,
 '{"timezone": "America/New_York", "schedule": {"monday": {"start": "09:00", "end": "18:00"}, "tuesday": {"start": "09:00", "end": "18:00"}, "wednesday": {"start": "09:00", "end": "18:00"}, "thursday": {"start": "09:00", "end": "18:00"}, "friday": {"start": "09:00", "end": "17:00"}}}',
 '{"critical": {"firstResponse": 30, "resolution": 240}, "high": {"firstResponse": 120, "resolution": 480}, "medium": {"firstResponse": 480, "resolution": 1440}, "low": {"firstResponse": 1440, "resolution": 4320}}'
);

-- Data & Analytics Team
INSERT INTO support_teams (id, company_id, name, department, description, skills, categories, max_concurrent_tickets, working_hours, sla_targets) VALUES
('team_data_analytics', 'company_techcorp', 'Data & Analytics', 'data_analytics', 'Custom reporting, data analysis, dashboard creation, metric explanations',
 ARRAY['data_analysis', 'reporting', 'dashboards', 'sql', 'analytics', 'data_export'],
 ARRAY['data_reporting', 'integration_support'],
 40,
 '{"timezone": "America/New_York", "schedule": {"monday": {"start": "08:00", "end": "17:00"}, "tuesday": {"start": "08:00", "end": "17:00"}, "wednesday": {"start": "08:00", "end": "17:00"}, "thursday": {"start": "08:00", "end": "17:00"}, "friday": {"start": "08:00", "end": "16:00"}}}',
 '{"critical": {"firstResponse": 60, "resolution": 480}, "high": {"firstResponse": 240, "resolution": 960}, "medium": {"firstResponse": 480, "resolution": 2880}, "low": {"firstResponse": 1440, "resolution": 5760}}'
);

-- Technical Support Team
INSERT INTO support_teams (id, company_id, name, department, description, skills, categories, max_concurrent_tickets, working_hours, sla_targets) VALUES
('team_technical', 'company_techcorp', 'Technical Support', 'technical', 'Platform bugs, API issues, integration troubleshooting, system errors',
 ARRAY['debugging', 'api', 'integrations', 'webhooks', 'oauth', 'database', 'technical_troubleshooting'],
 ARRAY['technical_issue', 'integration_support'],
 30,
 '{"timezone": "America/New_York", "schedule": {"monday": {"start": "07:00", "end": "19:00"}, "tuesday": {"start": "07:00", "end": "19:00"}, "wednesday": {"start": "07:00", "end": "19:00"}, "thursday": {"start": "07:00", "end": "19:00"}, "friday": {"start": "07:00", "end": "19:00"}}}',
 '{"critical": {"firstResponse": 15, "resolution": 120}, "high": {"firstResponse": 60, "resolution": 240}, "medium": {"firstResponse": 240, "resolution": 960}, "low": {"firstResponse": 960, "resolution": 2880}}'
);

-- Account Management Team
INSERT INTO support_teams (id, company_id, name, department, description, skills, categories, max_concurrent_tickets, working_hours, sla_targets) VALUES
('team_account_mgmt', 'company_techcorp', 'Account Management', 'account_management', 'Billing inquiries, account setup, user access, contracts, subscriptions',
 ARRAY['billing', 'account_management', 'contracts', 'user_management', 'subscriptions'],
 ARRAY['account_billing', 'general_inquiry'],
 45,
 '{"timezone": "America/New_York", "schedule": {"monday": {"start": "09:00", "end": "18:00"}, "tuesday": {"start": "09:00", "end": "18:00"}, "wednesday": {"start": "09:00", "end": "18:00"}, "thursday": {"start": "09:00", "end": "18:00"}, "friday": {"start": "09:00", "end": "17:00"}}}',
 '{"critical": {"firstResponse": 60, "resolution": 480}, "high": {"firstResponse": 120, "resolution": 720}, "medium": {"firstResponse": 480, "resolution": 1440}, "low": {"firstResponse": 1440, "resolution": 4320}}'
);

-- Creative Services Team
INSERT INTO support_teams (id, company_id, name, department, description, skills, categories, max_concurrent_tickets, working_hours, sla_targets) VALUES
('team_creative', 'company_techcorp', 'Creative Services', 'creative', 'Ad design, creative review, content creation, brand guidelines',
 ARRAY['design', 'copywriting', 'brand_strategy', 'creative_review', 'asset_creation'],
 ARRAY['creative_services', 'general_inquiry'],
 25,
 '{"timezone": "America/New_York", "schedule": {"monday": {"start": "09:00", "end": "18:00"}, "tuesday": {"start": "09:00", "end": "18:00"}, "wednesday": {"start": "09:00", "end": "18:00"}, "thursday": {"start": "09:00", "end": "18:00"}, "friday": {"start": "09:00", "end": "17:00"}}}',
 '{"critical": {"firstResponse": 240, "resolution": 1440}, "high": {"firstResponse": 480, "resolution": 2880}, "medium": {"firstResponse": 1440, "resolution": 5760}, "low": {"firstResponse": 2880, "resolution": 10080}}'
);

-- Strategic Consulting Team
INSERT INTO support_teams (id, company_id, name, department, description, skills, categories, max_concurrent_tickets, working_hours, sla_targets) VALUES
('team_strategic', 'company_techcorp', 'Strategic Consulting', 'consulting', 'Strategy reviews, optimization recommendations, audits, training',
 ARRAY['strategy', 'consulting', 'optimization', 'training', 'audits', 'best_practices'],
 ARRAY['strategic_consulting', 'platform_training'],
 20,
 '{"timezone": "America/New_York", "schedule": {"monday": {"start": "10:00", "end": "18:00"}, "tuesday": {"start": "10:00", "end": "18:00"}, "wednesday": {"start": "10:00", "end": "18:00"}, "thursday": {"start": "10:00", "end": "18:00"}, "friday": {"start": "10:00", "end": "16:00"}}}',
 '{"critical": {"firstResponse": 240, "resolution": 1440}, "high": {"firstResponse": 480, "resolution": 2880}, "medium": {"firstResponse": 1440, "resolution": 4320}, "low": {"firstResponse": 2880, "resolution": 8640}}'
);

-- =====================================================
-- TEAM MEMBERS (using existing users from database)
-- =====================================================

-- Note: Using actual UUIDs from the users table
-- admin@techcorp.com: 11111111-1111-1111-1111-111111111111
-- manager@techcorp.com: 11111111-1111-1111-1111-111111111112
-- customer@techcorp.com: 11111111-1111-1111-1111-111111111113
-- admin@scalehackerlab.com: 550e8400-e29b-41d4-a716-446655440000

-- Marketing Ops Team Members
INSERT INTO support_team_members (id, team_id, user_id, role, skills, max_concurrent_tickets) VALUES
('member_001', 'team_marketing_ops', '11111111-1111-1111-1111-111111111111', 'lead', ARRAY['campaign_management', 'google_ads', 'meta_ads', 'optimization'], 15);

INSERT INTO support_team_members (id, team_id, user_id, role, skills, max_concurrent_tickets) VALUES
('member_002', 'team_marketing_ops', '11111111-1111-1111-1111-111111111112', 'senior', ARRAY['campaign_management', 'linkedin_ads', 'budget_management'], 12);

-- Data Analytics Team Members
INSERT INTO support_team_members (id, team_id, user_id, role, skills, max_concurrent_tickets) VALUES
('member_003', 'team_data_analytics', '11111111-1111-1111-1111-111111111112', 'lead', ARRAY['data_analysis', 'reporting', 'dashboards', 'sql'], 10);

-- Technical Support Team Members
INSERT INTO support_team_members (id, team_id, user_id, role, skills, max_concurrent_tickets) VALUES
('member_004', 'team_technical', '550e8400-e29b-41d4-a716-446655440000', 'lead', ARRAY['debugging', 'api', 'integrations', 'webhooks', 'oauth'], 8);

-- Account Management Team Members
INSERT INTO support_team_members (id, team_id, user_id, role, skills, max_concurrent_tickets) VALUES
('member_005', 'team_account_mgmt', '11111111-1111-1111-1111-111111111111', 'senior', ARRAY['billing', 'account_management', 'contracts'], 12);

-- Creative Team Members
INSERT INTO support_team_members (id, team_id, user_id, role, skills, max_concurrent_tickets) VALUES
('member_006', 'team_creative', '11111111-1111-1111-1111-111111111112', 'lead', ARRAY['design', 'copywriting', 'brand_strategy'], 8);

-- Strategic Consulting Team Members
INSERT INTO support_team_members (id, team_id, user_id, role, skills, max_concurrent_tickets) VALUES
('member_007', 'team_strategic', '550e8400-e29b-41d4-a716-446655440000', 'senior', ARRAY['strategy', 'consulting', 'optimization'], 6);

-- =====================================================
-- KNOWLEDGE BASE ARTICLES
-- =====================================================

INSERT INTO kb_articles (id, company_id, title, content, summary, category, tags, keywords, is_public, is_published) VALUES
('kb_001', 'company_techcorp', 
 'How to Connect Your Google Ads Account',
 'To connect your Google Ads account to the platform, follow these steps:\n\n1. Navigate to Marketing > Channels\n2. Click "Connect Channel" and select "Google Ads"\n3. Click "Authorize" to open Google OAuth\n4. Select your Google account and grant permissions\n5. Choose which Google Ads accounts to import\n6. Click "Complete Setup"\n\nTroubleshooting:\n- If you see "Permission Denied", make sure your Google account has Admin access to the Google Ads account\n- If accounts don''t appear, try refreshing the OAuth token\n- For multiple accounts, you can connect them one at a time',
 'Step-by-step guide to connect Google Ads accounts with OAuth authorization',
 'integration_support',
 ARRAY['google_ads', 'connection', 'oauth', 'setup'],
 ARRAY['google', 'ads', 'connect', 'oauth', 'permission', 'authorization'],
 true,
 true
);

INSERT INTO kb_articles (id, company_id, title, content, summary, category, tags, keywords, is_public, is_published) VALUES
('kb_002', 'company_techcorp',
 'Understanding Campaign Performance Metrics',
 'Key metrics to monitor for campaign performance:\n\n**Impressions**: Number of times your ad was shown\n**Clicks**: Number of times users clicked your ad\n**CTR (Click-Through Rate)**: Clicks ÷ Impressions × 100\n**CPC (Cost Per Click)**: Total Spend ÷ Clicks\n**Conversions**: Number of desired actions completed\n**Conversion Rate**: Conversions ÷ Clicks × 100\n**ROAS (Return on Ad Spend)**: Revenue ÷ Ad Spend\n\nBest Practices:\n- CTR above 2% is generally good for search ads\n- Monitor CPC trends to optimize bidding\n- Track conversions to measure true ROI\n- Use ROAS to determine campaign profitability',
 'Explanation of key campaign performance metrics and benchmarks',
 'campaign_performance',
 ARRAY['metrics', 'kpis', 'performance', 'analytics'],
 ARRAY['metrics', 'ctr', 'cpc', 'roas', 'conversions', 'impressions'],
 true,
 true
);

INSERT INTO kb_articles (id, company_id, title, content, summary, category, tags, keywords, is_public, is_published) VALUES
('kb_003', 'company_techcorp',
 'How to Export Campaign Data',
 'Export your campaign data in multiple formats:\n\n**CSV Export**:\n1. Go to Marketing > Campaigns\n2. Select campaigns to export\n3. Click "Export" > "CSV"\n4. Choose date range and metrics\n5. Download file\n\n**API Access**:\nUse our REST API to fetch campaign data programmatically:\n```\nGET /api/marketing/campaigns?startDate=2025-01-01&endDate=2025-01-31\n```\n\n**Scheduled Reports**:\n1. Go to Marketing > Reports\n2. Click "Schedule Report"\n3. Configure frequency (daily, weekly, monthly)\n4. Enter recipient emails\n5. Save schedule',
 'Guide to exporting campaign data via CSV, API, or scheduled reports',
 'data_reporting',
 ARRAY['export', 'data', 'csv', 'api', 'reports'],
 ARRAY['export', 'download', 'csv', 'api', 'data', 'report'],
 true,
 true
);

INSERT INTO kb_articles (id, company_id, title, content, summary, category, tags, keywords, is_public, is_published) VALUES
('kb_004', 'company_techcorp',
 'Billing and Payment FAQs',
 '**How am I billed?**\nBilling is based on your subscription tier plus usage charges for premium features.\n\n**Payment Methods**:\n- Credit card (Visa, Mastercard, Amex)\n- ACH bank transfer (for annual plans)\n- Wire transfer (enterprise only)\n\n**Billing Cycle**:\n- Monthly plans: Billed on the day you signed up\n- Annual plans: Billed once per year with 15% discount\n\n**Viewing Invoices**:\n1. Go to Account > Billing\n2. Click "Invoice History"\n3. Download past invoices as PDF\n\n**Updating Payment Method**:\n1. Go to Account > Billing\n2. Click "Update Payment Method"\n3. Enter new card details\n4. Save changes',
 'Common billing and payment questions answered',
 'account_billing',
 ARRAY['billing', 'payment', 'invoice', 'subscription'],
 ARRAY['billing', 'payment', 'invoice', 'charge', 'subscription', 'price'],
 true,
 true
);

INSERT INTO kb_articles (id, company_id, title, content, summary, category, tags, keywords, is_public, is_published) VALUES
('kb_005', 'company_techcorp',
 'API Rate Limits and Best Practices',
 '**Rate Limits**:\n- Standard: 100 requests per minute\n- Premium: 500 requests per minute\n- Enterprise: Custom limits\n\n**Best Practices**:\n1. Implement exponential backoff for retries\n2. Cache responses when possible\n3. Use batch endpoints for multiple operations\n4. Monitor rate limit headers in responses\n\n**Rate Limit Headers**:\n```\nX-RateLimit-Limit: 100\nX-RateLimit-Remaining: 85\nX-RateLimit-Reset: 1633024800\n```\n\n**Error Handling**:\nIf you hit rate limits, you''ll receive:\n```\n429 Too Many Requests\n{\n  "error": "Rate limit exceeded",\n  "retryAfter": 60\n}\n```',
 'API rate limits, headers, and best practices for developers',
 'technical_issue',
 ARRAY['api', 'rate_limit', 'development', 'integration'],
 ARRAY['api', 'rate', 'limit', 'error', '429', 'retry'],
 false,
 true
);

-- =====================================================
-- ESCALATION RULES
-- =====================================================

-- SLA Breach Escalation
INSERT INTO escalation_rules (id, company_id, name, description, trigger_type, trigger_conditions, actions, priority) VALUES
('rule_001', 'company_techcorp',
 'Critical Ticket SLA Breach',
 'Escalate critical tickets that breach SLA to management',
 'sla_breach',
 '{"priority": "critical", "hoursOverdue": 2}',
 '{"notifyUsers": ["user_system_admin"], "notifyTeams": [], "changePriority": null, "escalationLevel": 2, "sendEmail": true, "sendSlack": true, "addWatchers": ["user_system_admin"]}',
 1
);

INSERT INTO escalation_rules (id, company_id, name, description, trigger_type, trigger_conditions, actions, priority) VALUES
('rule_002', 'company_techcorp',
 'Stale High Priority Ticket',
 'Escalate high priority tickets with no activity for 4 hours',
 'time_based',
 '{"priority": "high", "hoursWithoutActivity": 4, "status": ["assigned", "in_progress"]}',
 '{"notifyUsers": [], "notifyTeams": ["team_marketing_ops"], "changePriority": null, "escalationLevel": 1, "sendEmail": false, "sendSlack": true, "addWatchers": []}',
 2
);

INSERT INTO escalation_rules (id, company_id, name, description, trigger_type, trigger_conditions, actions, priority) VALUES
('rule_003', 'company_techcorp',
 'Multiple Reassignments',
 'Escalate tickets reassigned more than 3 times to team lead',
 'manual',
 '{"reassignmentCount": 3}',
 '{"notifyUsers": ["user_sarah_marketer"], "notifyTeams": [], "changePriority": "high", "escalationLevel": 1, "sendEmail": true, "sendSlack": true, "addWatchers": ["user_sarah_marketer"]}',
 3
);

INSERT INTO escalation_rules (id, company_id, name, description, trigger_type, trigger_conditions, actions, priority) VALUES
('rule_004', 'company_techcorp',
 'Negative Sentiment Detection',
 'Escalate tickets with very negative customer sentiment',
 'sentiment_negative',
 '{"sentimentScore": -0.7, "status": ["new", "assigned", "in_progress"]}',
 '{"notifyUsers": ["user_account_manager"], "notifyTeams": ["team_account_mgmt"], "changePriority": "high", "escalationLevel": 1, "sendEmail": true, "sendSlack": true, "addWatchers": ["user_account_manager"]}',
 1
);

-- =====================================================
-- CANNED RESPONSES
-- =====================================================

INSERT INTO canned_responses (id, company_id, title, content, shortcut, category) VALUES
('response_001', 'company_techcorp',
 'Ticket Received - Acknowledgment',
 'Thank you for contacting support! We''ve received your request and a team member will respond within [SLA_TIME]. Your ticket number is [TICKET_NUMBER] for reference.\n\nIn the meantime, you might find these resources helpful:\n- Knowledge Base: [KB_LINK]\n- Status Page: [STATUS_LINK]',
 '/received',
 'general_inquiry'
);

INSERT INTO canned_responses (id, company_id, title, content, shortcut, category) VALUES
('response_002', 'company_techcorp',
 'Request More Information',
 'Thanks for reaching out! To help us resolve this issue faster, could you please provide:\n\n- [SPECIFIC_INFO_NEEDED]\n- Screenshots or error messages if available\n- When did you first notice this issue?\n- What steps have you already tried?\n\nOnce we have this information, we''ll be able to investigate and provide a solution.',
 '/moreinfo',
 'general_inquiry'
);

INSERT INTO canned_responses (id, company_id, title, content, shortcut, category) VALUES
('response_003', 'company_techcorp',
 'Issue Resolved - Campaign Performance',
 'Great news! We''ve identified and resolved the issue with your campaign performance.\n\n**What we found**: [ISSUE_DESCRIPTION]\n**What we fixed**: [RESOLUTION_DESCRIPTION]\n\n**Expected results**: You should see improvements within 24-48 hours as the changes propagate.\n\n**Next steps**: Monitor your campaign dashboard and let us know if you have any questions.\n\nIs there anything else we can help you with?',
 '/resolved-campaign',
 'campaign_performance'
);

INSERT INTO canned_responses (id, company_id, title, content, shortcut, category) VALUES
('response_004', 'company_techcorp',
 'Data Export Completed',
 'Your data export is ready!\n\n**Download Link**: [DOWNLOAD_LINK]\n**File Size**: [FILE_SIZE]\n**Expires**: [EXPIRY_DATE]\n\n**What''s included**:\n- Date range: [DATE_RANGE]\n- Campaigns: [CAMPAIGN_COUNT]\n- Metrics: [METRICS_LIST]\n\nThe file is in CSV format and can be opened in Excel, Google Sheets, or any spreadsheet application.\n\nLet me know if you need the data in a different format!',
 '/export-ready',
 'data_reporting'
);

INSERT INTO canned_responses (id, company_id, title, content, shortcut, category) VALUES
('response_005', 'company_techcorp',
 'Escalating to Technical Team',
 'Thanks for your patience! This issue requires deeper technical investigation, so I''m escalating your ticket to our Technical Support team.\n\n**What happens next**:\n- A technical specialist will be assigned within [TIME]\n- They''ll have access to all the information you''ve provided\n- You''ll receive updates on their progress\n\n**Ticket Details**:\n- Ticket #: [TICKET_NUMBER]\n- Priority: [PRIORITY]\n- Assigned Team: Technical Support\n\nWe appreciate your understanding!',
 '/escalate-tech',
 'technical_issue'
);

-- =====================================================
-- SAMPLE TICKETS
-- =====================================================

-- Sample Ticket 1: Campaign Performance Issue
INSERT INTO tickets (
  id, company_id, customer_id, ticket_number, title, description,
  category, subcategory, priority, urgency, complexity, status,
  team_id, assigned_to_user_id, assignment_method,
  ai_confidence_score, ai_classification_method, ai_sentiment_score,
  source, created_by_user_id, created_at
) VALUES (
  'ticket_sample_001',
  'company_techcorp',
  '550e8400-e29b-41d4-a716-446655440001'::uuid,
  '20251009-0001',
  'Google Ads Campaign CTR Dropped by 50%',
  'Our main search campaign (Campaign ID: 12345) has seen a dramatic drop in CTR over the past 3 days. It was averaging 3.2% and now it''s down to 1.6%. Budget and bids haven''t changed. Could you help investigate what might be causing this?',
  'campaign_performance',
  'performance_decline',
  'high',
  'high',
  'moderate',
  'assigned',
  'team_marketing_ops',
  '11111111-1111-1111-1111-111111111111'::uuid,
  'auto_rule',
  0.92,
  'rule_based',
  -0.3,
  'web',
  '11111111-1111-1111-1111-111111111113'::uuid,
  NOW() - INTERVAL '2 hours'
);

-- Sample Ticket 2: Data Export Request
INSERT INTO tickets (
  id, company_id, customer_id, ticket_number, title, description,
  category, subcategory, priority, urgency, complexity, status,
  team_id, assigned_to_user_id, assignment_method,
  ai_confidence_score, ai_classification_method, ai_sentiment_score,
  source, created_by_user_id, created_at
) VALUES (
  'ticket_sample_002',
  'company_techcorp',
  '550e8400-e29b-41d4-a716-446655440001'::uuid,
  '20251009-0002',
  'Need Custom Report for Q3 Performance',
  'Hi, I need a custom CSV export with the following metrics for all campaigns from July 1 to September 30:\n- Daily impressions, clicks, conversions\n- Spend by channel\n- Conversion value\n- ROAS\n\nCan you help generate this report?',
  'data_reporting',
  'custom_export',
  'medium',
  'medium',
  'simple',
  'assigned',
  'team_data_analytics',
  '11111111-1111-1111-1111-111111111112'::uuid,
  'auto_rule',
  0.95,
  'rule_based',
  0.5,
  'web',
  '11111111-1111-1111-1111-111111111113'::uuid,
  NOW() - INTERVAL '1 day'
);

-- Sample Ticket 3: Technical Issue
INSERT INTO tickets (
  id, company_id, customer_id, ticket_number, title, description,
  category, subcategory, priority, urgency, complexity, status,
  team_id, assigned_to_user_id, assignment_method,
  ai_confidence_score, ai_classification_method, ai_sentiment_score,
  source, created_by_user_id, created_at
) VALUES (
  'ticket_sample_003',
  'company_techcorp',
  '550e8400-e29b-41d4-a716-446655440002'::uuid,
  '20251009-0003',
  'API Error: 401 Unauthorized when fetching campaigns',
  'Getting consistent 401 errors when calling GET /api/marketing/campaigns. Token seems valid (checked expiry). Happening for the past hour.\n\nError:\n{\n  "error": "Unauthorized",\n  "message": "Invalid token"\n}\n\nUsing OAuth token refreshed 30 minutes ago.',
  'technical_issue',
  'api_error',
  'critical',
  'high',
  'complex',
  'assigned',
  'team_technical',
  '550e8400-e29b-41d4-a716-446655440000'::uuid,
  'auto_rule',
  0.88,
  'rule_based',
  -0.5,
  'email',
  '11111111-1111-1111-1111-111111111113'::uuid,
  NOW() - INTERVAL '30 minutes'
);

-- Sample Ticket 4: New (Unassigned)
INSERT INTO tickets (
  id, company_id, customer_id, ticket_number, title, description,
  category, subcategory, priority, urgency, complexity, status,
  ai_confidence_score, ai_classification_method, ai_suggested_team,
  ai_sentiment_score, ai_key_issues,
  source, created_by_user_id, created_at
) VALUES (
  'ticket_sample_004',
  'company_techcorp',
  '550e8400-e29b-41d4-a716-446655440001'::uuid,
  '20251009-0004',
  'How do I add a new team member to the account?',
  'I need to add a new marketing manager to our account. What permissions should I give them? Also, will they be able to see historical data?',
  'account_billing',
  'user_management',
  'low',
  'low',
  'simple',
  'new',
  0.78,
  'rule_based',
  'team_account_mgmt',
  0.7,
  ARRAY['add user', 'permissions', 'access control'],
  'web',
  '11111111-1111-1111-1111-111111111113'::uuid,
  NOW() - INTERVAL '15 minutes'
);

COMMENT ON TABLE support_teams IS 'Support teams configured for TechCorp with Marketing Ops, Data Analytics, Technical, Account Management, Creative, and Strategic Consulting teams';
COMMENT ON TABLE kb_articles IS 'Knowledge base with articles covering common issues: Google Ads connection, metrics, data export, billing, and API rate limits';
COMMENT ON TABLE escalation_rules IS 'Automated escalation rules for SLA breaches, stale tickets, multiple reassignments, and negative sentiment';
