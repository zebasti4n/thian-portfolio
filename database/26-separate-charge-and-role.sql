-- Migration: Separate Contact Charge and Role
-- Date: 2026-01-28

ALTER TABLE clients 
ADD COLUMN IF NOT EXISTS primary_contact_charge TEXT,
ADD COLUMN IF NOT EXISTS secondary_contact_charge TEXT,
ADD COLUMN IF NOT EXISTS secondary_contact_role TEXT;

-- Move existing values if needed (Optional, assuming role was used for charge)
-- UPDATE clients SET primary_contact_charge = primary_contact_role;
