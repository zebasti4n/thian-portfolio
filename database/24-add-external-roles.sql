-- Migration: Add External Roles for Client Contacts
-- Date: 2026-01-28

-- 1. Ensure internal and external roles are differentiated
-- We use 'external_role' for client contacts and 'internal_role' for agency team

-- 2. Insert standard external roles
INSERT INTO "public"."catalog_options" ("category", "name", "active", "priority") VALUES 
('external_role', 'Gerente General', 'true', 1),
('external_role', 'Director de Marketing', 'true', 2),
('external_role', 'Gerente de Ventas', 'true', 3),
('external_role', 'Coordinador de Proyectos', 'true', 4),
('external_role', 'Analista de Negocios', 'true', 5),
('external_role', 'Asistente Administrativo', 'true', 6),
('external_role', 'Representante Legal', 'true', 7),
('external_role', 'Director de Tecnología (CTO)', 'true', 8)
ON CONFLICT DO NOTHING;

-- 3. Insert initial currencies
INSERT INTO "public"."catalog_options" ("category", "name", "active", "priority") VALUES 
('currency', 'COP', 'true', 1),
('currency', 'USD', 'true', 2),
('currency', 'EUR', 'true', 3),
('currency', 'MXN', 'true', 4),
('currency', 'CLP', 'true', 5)
ON CONFLICT DO NOTHING;

-- Note: The UI has been updated to use catalog.external_role for contacts.
