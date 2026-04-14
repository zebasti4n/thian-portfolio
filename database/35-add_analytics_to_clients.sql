-- Add Analytics fields to CLIENTS table (migrating from companies strategy)

DO $$ 
BEGIN
    -- GA4 Property ID
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'clients' AND column_name = 'ga4_property_id') THEN
        ALTER TABLE clients ADD COLUMN ga4_property_id TEXT;
    END IF;

    -- Google Search Console Domain
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'clients' AND column_name = 'gsc_domain') THEN
        ALTER TABLE clients ADD COLUMN gsc_domain TEXT;
    END IF;

    -- Google Ads ID
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'clients' AND column_name = 'google_ads_id') THEN
        ALTER TABLE clients ADD COLUMN google_ads_id TEXT;
    END IF;

    -- Meta Ad Account ID
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'clients' AND column_name = 'meta_ad_account_id') THEN
        ALTER TABLE clients ADD COLUMN meta_ad_account_id TEXT;
    END IF;
END $$;
