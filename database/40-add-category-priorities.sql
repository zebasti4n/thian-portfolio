-- Add priority columns for categories and subcategories in service_components table
-- This allows ordering of the catalog groups beyond just alphabetical
ALTER TABLE service_components 
ADD COLUMN IF NOT EXISTS category_priority INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS subcategory_priority INTEGER DEFAULT 0;
