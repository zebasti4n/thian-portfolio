-- Add Google Business Profile configuration fields to clients table
-- Created at: 2026-01-29

ALTER TABLE public.clients
ADD COLUMN IF NOT EXISTS google_business_account_id TEXT,
ADD COLUMN IF NOT EXISTS google_business_location_id TEXT;

COMMENT ON COLUMN public.clients.google_business_account_id IS 'Account ID from Google Business Profile API (e.g. accounts/123456)';
COMMENT ON COLUMN public.clients.google_business_location_id IS 'Selected Location ID for Reputation Management (e.g. locations/987654)';
