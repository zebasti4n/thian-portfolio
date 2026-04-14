-- Fix for "value too long for type character varying(100)" error
-- Allows category and subcategory to store unlimited text length
ALTER TABLE ticket_reasons ALTER COLUMN subcategory TYPE TEXT;
ALTER TABLE ticket_reasons ALTER COLUMN category TYPE TEXT;
