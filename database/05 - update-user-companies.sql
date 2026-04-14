-- Update users table to match new company IDs
-- This aligns users with the seeded companies

UPDATE users SET company_id = 'company_techcorp' WHERE company_id = 'comp_techcorp_001';
UPDATE users SET company_id = 'company_retailmax' WHERE company_id = 'comp_retailmax_002';
UPDATE users SET company_id = 'company_healthtech' WHERE company_id = 'comp_healthtech_003';

-- Verify the update
SELECT email, user_type, company_id FROM users ORDER BY company_id, user_type;
