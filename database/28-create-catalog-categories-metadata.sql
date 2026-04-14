-- Simplified: Add wizard_step metadata at category level
-- This stores which step each category appears in the wizard

CREATE TABLE IF NOT EXISTS catalog_category_meta (
    category_id TEXT PRIMARY KEY,
    wizard_step INTEGER DEFAULT 1 CHECK (wizard_step BETWEEN 1 AND 5),
    label TEXT,
    field_type TEXT DEFAULT 'select',
    active BOOLEAN DEFAULT true,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Seed with current categories and their wizard steps
INSERT INTO catalog_category_meta (category_id, label, wizard_step) VALUES
-- Step 1: Info General
('client_type', 'Tipo de Cliente', 1),
('sector', 'Sector', 1),
('nature', 'Naturaleza', 1),
('plan_type', 'Tipo de Plan', 1),
('objective', 'Objetivo', 1),
('tier', 'Potencial/Tier', 1),
('size', 'Tamaño', 1),
('source', 'Fuente', 1),

-- Step 2: Info Comercial / Contactos
('id_type', 'Tipo de ID', 2),
('phone_prefix', 'Prefijo Telefónico', 2),
('contact_type', 'Tipo de Contacto', 2),
('external_role', 'Rol en Proyecto', 2),
('external_charge', 'Cargo en Empresa', 2),
('internal_role', 'Roles Internos', 2),

-- Step 3: Info Contractual / Tecnológica
('currency', 'Moneda', 3),
('automation_tool', 'Herramienta de Automatización', 3),
('crm_tool', 'Herramienta CRM', 3),
('ecommerce_platform', 'Plataforma E-commerce', 3),
('service_technology', 'Tecnología de Servicio', 3),
('audiovisual', 'Plan Audiovisual', 3),
('ad_platform', 'Plataforma de Ads', 3),
('google_ads_campaigns', 'Campañas Google Ads', 3),

-- Step 5: Documentación / Plataformas
('platform', 'Plataforma (Cuentas)', 5)
ON CONFLICT (category_id) DO UPDATE SET
    label = EXCLUDED.label,
    wizard_step = EXCLUDED.wizard_step;

COMMENT ON TABLE catalog_category_meta IS 'Configuración de categorías: en qué paso del wizard aparece cada una';
