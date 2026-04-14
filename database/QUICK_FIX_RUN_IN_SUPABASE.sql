-- ============================================
-- QUICK FIX: Run this in Supabase SQL Editor
-- Copy and paste this entire file into Supabase Dashboard > SQL Editor > New Query
-- ============================================

-- Step 1: Add missing columns to deals table
ALTER TABLE deals ADD COLUMN IF NOT EXISTS notes TEXT;
ALTER TABLE deals ADD COLUMN IF NOT EXISTS company_name VARCHAR(255);
ALTER TABLE deals ADD COLUMN IF NOT EXISTS assigned_to_user_id UUID;
ALTER TABLE deals ADD COLUMN IF NOT EXISTS next_action TEXT;
ALTER TABLE deals ADD COLUMN IF NOT EXISTS next_action_date TIMESTAMP WITH TIME ZONE;
ALTER TABLE deals ADD COLUMN IF NOT EXISTS lead_source VARCHAR(100);

-- Step 2: Add missing columns to tickets table
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS assigned_to_user_id UUID;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS internal_notes TEXT;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS resolution_notes TEXT;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS time_spent_minutes INTEGER DEFAULT 0;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS first_response_at TIMESTAMP WITH TIME ZONE;

-- Step 3: Create indexes
CREATE INDEX IF NOT EXISTS idx_deals_assigned_to ON deals(assigned_to_user_id);
CREATE INDEX IF NOT EXISTS idx_deals_company_name ON deals(company_name);
CREATE INDEX IF NOT EXISTS idx_tickets_assigned_to ON tickets(assigned_to_user_id);

-- Step 4: Update existing data
UPDATE deals SET company_name = COALESCE(company_name, 'Unknown Company') WHERE company_name IS NULL;

-- Step 5: Verify changes (check output)
SELECT 
  'deals' as table_name,
  column_name,
  data_type
FROM information_schema.columns
WHERE table_name = 'deals' 
  AND column_name IN ('notes', 'company_name', 'assigned_to_user_id', 'next_action')
ORDER BY column_name;

SELECT 
  'tickets' as table_name,
  column_name,
  data_type
FROM information_schema.columns
WHERE table_name = 'tickets' 
  AND column_name IN ('assigned_to_user_id', 'internal_notes', 'resolution_notes')
ORDER BY column_name;

-- If you see 8 rows in the results (4 from deals, 3 from tickets), migration succeeded!
