-- Migration: Add missing columns to deals and tickets tables
-- Date: 2025-10-02
-- Purpose: Fix database schema issues causing POST /api/sales to fail

-- ============================================
-- ADD MISSING COLUMNS TO DEALS TABLE
-- ============================================

-- Add notes column (currently missing, causing 500 error)
ALTER TABLE deals 
ADD COLUMN IF NOT EXISTS notes TEXT;

-- Add company_name column (used in frontend but missing in schema)
ALTER TABLE deals 
ADD COLUMN IF NOT EXISTS company_name VARCHAR(255);

-- Add assigned_to column for deal assignment
ALTER TABLE deals 
ADD COLUMN IF NOT EXISTS assigned_to_user_id UUID;

-- Add next action tracking
ALTER TABLE deals 
ADD COLUMN IF NOT EXISTS next_action TEXT;

ALTER TABLE deals 
ADD COLUMN IF NOT EXISTS next_action_date TIMESTAMP WITH TIME ZONE;

-- Add source tracking
ALTER TABLE deals 
ADD COLUMN IF NOT EXISTS lead_source VARCHAR(100);

-- ============================================
-- ADD MISSING COLUMNS TO TICKETS TABLE
-- ============================================

-- Add assigned_to column for ticket assignment
ALTER TABLE tickets 
ADD COLUMN IF NOT EXISTS assigned_to_user_id UUID;

-- Add internal notes (visible only to team)
ALTER TABLE tickets 
ADD COLUMN IF NOT EXISTS internal_notes TEXT;

-- Add resolution notes
ALTER TABLE tickets 
ADD COLUMN IF NOT EXISTS resolution_notes TEXT;

-- Add time tracking
ALTER TABLE tickets 
ADD COLUMN IF NOT EXISTS time_spent_minutes INTEGER DEFAULT 0;

ALTER TABLE tickets 
ADD COLUMN IF NOT EXISTS first_response_at TIMESTAMP WITH TIME ZONE;

-- Add customer satisfaction score
ALTER TABLE tickets 
ADD COLUMN IF NOT EXISTS satisfaction_rating INTEGER CHECK (satisfaction_rating >= 1 AND satisfaction_rating <= 5);

ALTER TABLE tickets 
ADD COLUMN IF NOT EXISTS satisfaction_comment TEXT;

-- ============================================
-- CREATE INDEXES FOR NEW COLUMNS
-- ============================================

CREATE INDEX IF NOT EXISTS idx_deals_assigned_to ON deals(assigned_to_user_id);
CREATE INDEX IF NOT EXISTS idx_deals_next_action_date ON deals(next_action_date);
CREATE INDEX IF NOT EXISTS idx_deals_company_name ON deals(company_name);

CREATE INDEX IF NOT EXISTS idx_tickets_assigned_to ON tickets(assigned_to_user_id);
CREATE INDEX IF NOT EXISTS idx_tickets_first_response ON tickets(first_response_at);

-- ============================================
-- UPDATE EXISTING DATA
-- ============================================

-- Update existing deals to populate company_name from contact info if empty
UPDATE deals 
SET company_name = COALESCE(company_name, 'Unknown Company')
WHERE company_name IS NULL;

COMMENT ON COLUMN deals.notes IS 'Internal notes about the deal, visible to team members';
COMMENT ON COLUMN deals.company_name IS 'Name of the company/organization for this deal';
COMMENT ON COLUMN deals.assigned_to_user_id IS 'User ID of the person assigned to this deal';
COMMENT ON COLUMN deals.next_action IS 'Description of the next action required';
COMMENT ON COLUMN deals.next_action_date IS 'When the next action is scheduled';

COMMENT ON COLUMN tickets.assigned_to_user_id IS 'User ID of support agent assigned to this ticket';
COMMENT ON COLUMN tickets.internal_notes IS 'Internal team notes, not visible to customer';
COMMENT ON COLUMN tickets.resolution_notes IS 'Notes about how the ticket was resolved';
COMMENT ON COLUMN tickets.satisfaction_rating IS 'Customer satisfaction rating 1-5';
