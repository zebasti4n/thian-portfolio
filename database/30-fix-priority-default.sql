-- Change default priority to 100 so new fields appear at the bottom by default
ALTER TABLE catalog_category_meta 
ALTER COLUMN priority SET DEFAULT 100;

-- Ensure existing categories have correct priorities (just reinforcing)
-- We use 10-based numbering to allow insertion if needed later
UPDATE catalog_category_meta SET priority = 10 WHERE category_id = 'client_type';
UPDATE catalog_category_meta SET priority = 20 WHERE category_id = 'sector';
UPDATE catalog_category_meta SET priority = 30 WHERE category_id = 'nature';
-- Country/City/Address are interlaced here in the UI
UPDATE catalog_category_meta SET priority = 40 WHERE category_id = 'tier';      -- POTENCIAL
UPDATE catalog_category_meta SET priority = 50 WHERE category_id = 'size';      -- TAMAÑO
UPDATE catalog_category_meta SET priority = 60 WHERE category_id = 'source';    -- FUENTE
-- Website/LTV are interlaced here in the UI
UPDATE catalog_category_meta SET priority = 70 WHERE category_id = 'plan_type';
UPDATE catalog_category_meta SET priority = 80 WHERE category_id = 'objective';

-- Any other existing categories (like 'prueba') should be pushed to 100 if they were 0
UPDATE catalog_category_meta SET priority = 100 WHERE priority = 0;
