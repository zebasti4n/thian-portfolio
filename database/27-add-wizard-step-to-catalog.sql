-- Add wizard_step column to catalog_options to map categories to form steps
ALTER TABLE catalog_options ADD COLUMN IF NOT EXISTS wizard_step INTEGER DEFAULT 1;

-- Update existing categories with their current wizard step positions
-- Step 1: Info General
UPDATE catalog_options SET wizard_step = 1 WHERE category IN ('client_type', 'sector', 'nature', 'plan_type', 'objective', 'tier', 'size', 'source');

-- Step 2: Info Comercial / Contactos
UPDATE catalog_options SET wizard_step = 2 WHERE category IN ('id_type', 'phone_prefix', 'contact_type', 'external_role', 'external_charge');

-- Step 3: Info Contractual / Tecnológica
UPDATE catalog_options SET wizard_step = 3 WHERE category IN ('currency', 'automation_tool', 'crm_tool', 'ecommerce_platform', 'service_technology', 'audiovisual');

-- Step 5: Documentación / Plataformas
UPDATE catalog_options SET wizard_step = 5 WHERE category IN ('platform');

COMMENT ON COLUMN catalog_options.wizard_step IS 'Paso del wizard (1-5) donde aparece esta categoría';
