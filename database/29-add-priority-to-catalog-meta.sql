-- Add priority column to catalog_category_meta for controlling field order in wizard
ALTER TABLE catalog_category_meta 
ADD COLUMN IF NOT EXISTS priority INTEGER DEFAULT 0;

COMMENT ON COLUMN catalog_category_meta.priority IS 'Orden de aparición en el wizard (menor = primero)';

-- Set initial priorities for Step 1 fields based on the desired order
UPDATE catalog_category_meta SET priority = 1 WHERE category_id = 'client_type';      -- TIPO DE CLIENTE
UPDATE catalog_category_meta SET priority = 2 WHERE category_id = 'sector';           -- SECTOR DEL CLIENTE
UPDATE catalog_category_meta SET priority = 3 WHERE category_id = 'nature';           -- NATURALEZA DEL CLIENTE
UPDATE catalog_category_meta SET priority = 4 WHERE category_id = 'tier';             -- POTENCIAL DEL CLIENTE
UPDATE catalog_category_meta SET priority = 5 WHERE category_id = 'size';             -- TAMAÑO DEL CLIENTE
UPDATE catalog_category_meta SET priority = 6 WHERE category_id = 'source';           -- FUENTE DEL NEGOCIO
UPDATE catalog_category_meta SET priority = 7 WHERE category_id = 'plan_type';        -- TIPO DE PLAN
UPDATE catalog_category_meta SET priority = 8 WHERE category_id = 'objective';        -- OBJETIVO

-- Step 2 fields priorities
UPDATE catalog_category_meta SET priority = 1 WHERE category_id = 'id_type';
UPDATE catalog_category_meta SET priority = 2 WHERE category_id = 'contact_type';
UPDATE catalog_category_meta SET priority = 3 WHERE category_id = 'external_role';
UPDATE catalog_category_meta SET priority = 4 WHERE category_id = 'phone_prefix';
UPDATE catalog_category_meta SET priority = 5 WHERE category_id = 'internal_role';

-- Step 3 fields priorities
UPDATE catalog_category_meta SET priority = 1 WHERE category_id = 'currency';
UPDATE catalog_category_meta SET priority = 2 WHERE category_id = 'automation_tool';
UPDATE catalog_category_meta SET priority = 3 WHERE category_id = 'crm_tool';
UPDATE catalog_category_meta SET priority = 4 WHERE category_id = 'ecommerce_platform';
UPDATE catalog_category_meta SET priority = 5 WHERE category_id = 'service_technology';
UPDATE catalog_category_meta SET priority = 6 WHERE category_id = 'audiovisual';
