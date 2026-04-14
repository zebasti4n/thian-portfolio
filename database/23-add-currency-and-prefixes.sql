-- Migration: Add Currency and Phone Prefix fields
-- Date: 2026-01-28

-- 1. Add fields to clients table
ALTER TABLE clients 
ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'COP',
ADD COLUMN IF NOT EXISTS billing_phone_prefix TEXT;

-- 2. Add prefix fields to contacts indirectly via the JSON if they exist, 
-- but since primary_contact_phone is a column in some schemas (or meta table),
-- we'll check the current users/clients structure.

-- In this project, contact info is often handled via the 'users' table 
-- linked to the client or via columns.
ALTER TABLE clients 
ADD COLUMN IF NOT EXISTS primary_contact_prefix TEXT,
ADD COLUMN IF NOT EXISTS secondary_contact_prefix TEXT;

COMMENT ON COLUMN clients.currency IS 'Tipo de moneda (COP, USD, etc)';
