-- Add 'crm' as a valid channel to funnel_manual_data
-- This is required for the global Sales Registration form results

ALTER TABLE funnel_manual_data DROP CONSTRAINT IF EXISTS funnel_manual_data_channel_check;

ALTER TABLE funnel_manual_data ADD CONSTRAINT funnel_manual_data_channel_check 
CHECK (channel IN ('google_ads', 'meta', 'seo', 'crm'));
