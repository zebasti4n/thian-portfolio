-- =====================================================
-- Complete Component Role Assignments - Based on Matrix
-- =====================================================
-- This file contains ALL the component-role relationships
-- from the complete matrix provided
-- =====================================================

-- First, ensure we have all the required profiles
-- (This is a safety check, they should already exist from the previous seed)

-- Verify Permission Types exist
INSERT INTO public.permission_types (code, name, description) VALUES
  ('VER', 'Ver', 'Permiso para visualizar'),
  ('EDITAR', 'Editar', 'Permiso para editar'),
  ('NA', 'No Aplica', 'No aplica permiso')
ON CONFLICT (code) DO NOTHING;

-- =====================================================
-- COMPLETE INTERNAL ASSIGNMENTS BY COMPONENT
-- =====================================================

-- Helper function to make insertions cleaner
CREATE OR REPLACE FUNCTION assign_component_to_internal_profile(
  p_component_name TEXT,
  p_profile_name TEXT,
  p_permission_code TEXT DEFAULT 'EDITAR'
)
RETURNS void AS $$
BEGIN
  INSERT INTO public.component_internal_assignments (component_id, internal_profile_id, permission_type_id)
  SELECT 
    (SELECT id FROM public.service_components WHERE name = p_component_name LIMIT 1),
    (SELECT id FROM public.internal_profiles WHERE name = p_profile_name LIMIT 1),
    (SELECT id FROM public.permission_types WHERE code = p_permission_code LIMIT 1)
  WHERE EXISTS (SELECT 1 FROM public.service_components WHERE name = p_component_name)
    AND EXISTS (SELECT 1 FROM public.internal_profiles WHERE name = p_profile_name)
    AND EXISTS (SELECT 1 FROM public.permission_types WHERE code = p_permission_code)
  ON CONFLICT (component_id, internal_profile_id) DO UPDATE
    SET permission_type_id = EXCLUDED.permission_type_id,
        updated_at = now();
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION assign_component_to_external_profile(
  p_component_name TEXT,
  p_profile_name TEXT,
  p_permission_code TEXT DEFAULT 'VER'
)
RETURNS void AS $$
BEGIN
  INSERT INTO public.component_external_assignments (component_id, external_profile_id, permission_type_id)
  SELECT 
    (SELECT id FROM public.service_components WHERE name = p_component_name LIMIT 1),
    (SELECT id FROM public.external_profiles WHERE name = p_profile_name LIMIT 1),
    (SELECT id FROM public.permission_types WHERE code = p_permission_code LIMIT 1)
  WHERE EXISTS (SELECT 1 FROM public.service_components WHERE name = p_component_name)
    AND EXISTS (SELECT 1 FROM public.external_profiles WHERE name = p_profile_name)
    AND EXISTS (SELECT 1 FROM public.permission_types WHERE code = p_permission_code)
  ON CONFLICT (component_id, external_profile_id) DO UPDATE
    SET permission_type_id = EXCLUDED.permission_type_id,
        updated_at = now();
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- AGENDA - COMITES
-- =====================================================

-- COMITE INICIAL: CEO
SELECT assign_component_to_internal_profile('COMITE INICIAL', 'CEO', 'EDITAR');
SELECT assign_component_to_external_profile('COMITE INICIAL', 'STRATEGY CONTACT', 'VER');

-- COMITE PLAN DE MARCA: PLANNER
SELECT assign_component_to_internal_profile('COMITE PLAN DE MARCA', 'PLANNER', 'EDITAR');
SELECT assign_component_to_external_profile('COMITE PLAN DE MARCA', 'STRATEGY CONTACT', 'VER');

-- COMITE ALINEACION: PLANNER
SELECT assign_component_to_internal_profile('COMITE ALINEACION', 'PLANNER', 'EDITAR');
SELECT assign_component_to_external_profile('COMITE ALINEACION', 'STRATEGY CONTACT', 'VER');

-- COMITE TRAFICO: TRAFFICKER
SELECT assign_component_to_internal_profile('COMITE TRAFICO', 'TRAFFICKER', 'EDITAR');
SELECT assign_component_to_external_profile('COMITE TRAFICO', 'STRATEGY CONTACT', 'VER');

-- COMITE CREACION: CONTENT DIRECTOR
SELECT assign_component_to_internal_profile('COMITE CREACION', 'CONTENT DIRECTOR', 'EDITAR');
SELECT assign_component_to_external_profile('COMITE CREACION', 'STRATEGY CONTACT', 'VER');

-- COMITE WEB MASTER: PLATFORM SPECIALIST
SELECT assign_component_to_internal_profile('COMITE WEB MASTER', 'PLATFORM SPECIALIST', 'EDITAR');
SELECT assign_component_to_external_profile('COMITE WEB MASTER', 'OPERATIONAL CONTACT', 'VER');

-- COMITE CONTENIDO: CONTENT DIRECTOR
SELECT assign_component_to_internal_profile('COMITE CONTENIDO', 'CONTENT DIRECTOR', 'EDITAR');
SELECT assign_component_to_external_profile('COMITE CONTENIDO', 'STRATEGY CONTACT', 'VER');

-- COMITE ESTRATEGIA: PLANNER
SELECT assign_component_to_internal_profile('COMITE ESTRATEGIA', 'PLANNER', 'EDITAR');
SELECT assign_component_to_external_profile('COMITE ESTRATEGIA', 'STRATEGY CONTACT', 'VER');

-- =====================================================
-- CONTENIDO
-- =====================================================

-- All CONTENIDO BRAND MARKETING: CONTENT DIRECTOR
SELECT assign_component_to_internal_profile('CONTENIDO BRAND MARKETING - PLAN BASICO (6C)', 'CONTENT DIRECTOR', 'EDITAR');
SELECT assign_component_to_external_profile('CONTENIDO BRAND MARKETING - PLAN BASICO (6C)', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('CONTENIDO BRAND MARKETING - PLAN STANDARD (8C)', 'CONTENT DIRECTOR', 'EDITAR');
SELECT assign_component_to_external_profile('CONTENIDO BRAND MARKETING - PLAN STANDARD (8C)', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('CONTENIDO BRAND MARKETING - PLAN ADVANCED (12C)', 'CONTENT DIRECTOR', 'EDITAR');
SELECT assign_component_to_external_profile('CONTENIDO BRAND MARKETING - PLAN ADVANCED (12C)', 'OPERATIONAL CONTACT', 'VER');

-- All CONTENIDO GROWTH MARKETING: CONTENT DIRECTOR
SELECT assign_component_to_internal_profile('CONTENIDO GROWTH MARKETING - PLAN BASICO (6C)', 'CONTENT DIRECTOR', 'EDITAR');
SELECT assign_component_to_external_profile('CONTENIDO GROWTH MARKETING - PLAN BASICO (6C)', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('CONTENIDO GROWTH MARKETING - PLAN STANDARD (8C)', 'CONTENT DIRECTOR', 'EDITAR');
SELECT assign_component_to_external_profile('CONTENIDO GROWTH MARKETING - PLAN STANDARD (8C)', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('CONTENIDO GROWTH MARKETING - PLAN ADVANCED (12C)', 'CONTENT DIRECTOR', 'EDITAR');
SELECT assign_component_to_external_profile('CONTENIDO GROWTH MARKETING - PLAN ADVANCED (12C)', 'OPERATIONAL CONTACT', 'VER');

-- CONTENIDO AUDIOVISUAL: PLATFORM SPECIALIST
SELECT assign_component_to_internal_profile('CONTENIDO AUDIOVISUAL - PLAN BASICO (3C)', 'PLATFORM SPECIALIST', 'EDITAR');
SELECT assign_component_to_external_profile('CONTENIDO AUDIOVISUAL - PLAN BASICO (3C)', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('CONTENIDO AUDIOVISUAL - PLAN ESTANDARD (4C)', 'PLATFORM SPECIALIST', 'EDITAR');
SELECT assign_component_to_external_profile('CONTENIDO AUDIOVISUAL - PLAN ESTANDARD (4C)', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('CONTENIDO AUDIOVISUAL - PLAN ADVANCED (12C)', 'PLATFORM SPECIALIST', 'EDITAR');
SELECT assign_component_to_external_profile('CONTENIDO AUDIOVISUAL - PLAN ADVANCED (12C)', 'OPERATIONAL CONTACT', 'VER');

-- =====================================================
-- REDES SOCIALES
-- =====================================================

-- GESTION RRSS: COMMUNITY MANAGER
SELECT assign_component_to_internal_profile('GESTION RRSS - PLAN STANDARD (3R)', 'COMMUNITY MANAGER', 'EDITAR');
SELECT assign_component_to_external_profile('GESTION RRSS - PLAN STANDARD (3R)', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('GESTION RRSS - PLAN ADVANCED (5R)', 'COMMUNITY MANAGER', 'EDITAR');
SELECT assign_component_to_external_profile('GESTION RRSS - PLAN ADVANCED (5R)', 'OPERATIONAL CONTACT', 'VER');

-- ADMINISTRACION RRSS: COMMUNITY MANAGER
SELECT assign_component_to_internal_profile('ADMINISTRACION RRSS', 'COMMUNITY MANAGER', 'EDITAR');
SELECT assign_component_to_external_profile('ADMINISTRACION RRSS', 'OPERATIONAL CONTACT', 'VER');

-- AUTOMATIZACION RRSS: TRAFFICKER
SELECT assign_component_to_internal_profile('AUTOMATIZACION RRSS', 'TRAFFICKER', 'EDITAR');
SELECT assign_component_to_external_profile('AUTOMATIZACION RRSS', 'OPERATIONAL CONTACT', 'VER');

-- =====================================================
-- SEO
-- =====================================================

-- SEO BASICO: TRAFFICKER
SELECT assign_component_to_internal_profile('SEO - PLAN BASICO', 'TRAFFICKER', 'EDITAR');
SELECT assign_component_to_external_profile('SEO - PLAN BASICO', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('SEO - PLAN ESTANDARD', 'TRAFFICKER', 'EDITAR');
SELECT assign_component_to_external_profile('SEO - PLAN ESTANDARD', 'OPERATIONAL CONTACT', 'VER');

-- SEO ADVANCED: SEO SPECIALIST
SELECT assign_component_to_internal_profile('SEO - PLAN ADVANCED', 'SEO SPECIALIST', 'EDITAR');
SELECT assign_component_to_external_profile('SEO - PLAN ADVANCED', 'OPERATIONAL CONTACT', 'VER');

-- =====================================================
-- ADS (GOOGLE ADS)
-- =====================================================

-- All Google Ads: TRAFFICKER
SELECT assign_component_to_internal_profile('GOOGLE DISCOVERY', 'TRAFFICKER', 'EDITAR');
SELECT assign_component_to_external_profile('GOOGLE DISCOVERY', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('GOOGLE DISPLAY', 'TRAFFICKER', 'EDITAR');
SELECT assign_component_to_external_profile('GOOGLE DISPLAY', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('GOOGLE MAPS', 'TRAFFICKER', 'EDITAR');
SELECT assign_component_to_external_profile('GOOGLE MAPS', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('GOOGLE PERFORMANCE MAX', 'TRAFFICKER', 'EDITAR');
SELECT assign_component_to_external_profile('GOOGLE PERFORMANCE MAX', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('GOOGLE SEARCH', 'TRAFFICKER', 'EDITAR');
SELECT assign_component_to_external_profile('GOOGLE SEARCH', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('GOOGLE SHOPPING', 'TRAFFICKER', 'EDITAR');
SELECT assign_component_to_external_profile('GOOGLE SHOPPING', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('GOOGLE YOUTUBE', 'TRAFFICKER', 'EDITAR');
SELECT assign_component_to_external_profile('GOOGLE YOUTUBE', 'OPERATIONAL CONTACT', 'VER');

-- =====================================================
-- ADS (SOCIAL ADS)
-- =====================================================

-- All Social Ads: TRAFFICKER
SELECT assign_component_to_internal_profile('FACEBOOK ADS', 'TRAFFICKER', 'EDITAR');
SELECT assign_component_to_external_profile('FACEBOOK ADS', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('TIKTOK ADS', 'TRAFFICKER', 'EDITAR');
SELECT assign_component_to_external_profile('TIKTOK ADS', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('LINKEDIN ADS', 'TRAFFICKER', 'EDITAR');
SELECT assign_component_to_external_profile('LINKEDIN ADS', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('X ADS', 'TRAFFICKER', 'EDITAR');
SELECT assign_component_to_external_profile('X ADS', 'OPERATIONAL CONTACT', 'VER');

-- =====================================================
-- MARKETING AUTOMATION
-- =====================================================

SELECT assign_component_to_internal_profile('ADMINISTRACION PLATAFORMA MARKETING AUTOMATIZACION', 'TRAFFICKER', 'EDITAR');
SELECT assign_component_to_external_profile('ADMINISTRACION PLATAFORMA MARKETING AUTOMATIZACION', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('ADMINISTRACION PLATAFORMA NAPIER365 AUTOMATIZACION', 'TRAFFICKER', 'EDITAR');
SELECT assign_component_to_external_profile('ADMINISTRACION PLATAFORMA NAPIER365 AUTOMATIZACION', 'OPERATIONAL CONTACT', 'VER');

-- =====================================================
-- MULTI-CHANNEL
-- =====================================================

-- WhatsApp Marketing: TRAFFICKER
SELECT assign_component_to_internal_profile('GESTION WHATSAPP MARKETING - PLAN STANDARD (2E)', 'TRAFFICKER', 'EDITAR');
SELECT assign_component_to_external_profile('GESTION WHATSAPP MARKETING - PLAN STANDARD (2E)', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('GESTION WHATSAPP MARKETING - PLAN ADVANCED (4E)', 'TRAFFICKER', 'EDITAR');
SELECT assign_component_to_external_profile('GESTION WHATSAPP MARKETING - PLAN ADVANCED (4E)', 'OPERATIONAL CONTACT', 'VER');

-- Email Marketing: TRAFFICKER
SELECT assign_component_to_internal_profile('GESTION EMAIL MARKETING - PLAN BASICO (2E)', 'TRAFFICKER', 'EDITAR');
SELECT assign_component_to_external_profile('GESTION EMAIL MARKETING - PLAN BASICO (2E)', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('GESTION EMAIL MARKETING - PLAN STANDARD (4E)', 'TRAFFICKER', 'EDITAR');
SELECT assign_component_to_external_profile('GESTION EMAIL MARKETING - PLAN STANDARD (4E)', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('GESTION EMAIL MARKETING - PLAN ADVANCED (8E)', 'TRAFFICKER', 'EDITAR');
SELECT assign_component_to_external_profile('GESTION EMAIL MARKETING - PLAN ADVANCED (8E)', 'OPERATIONAL CONTACT', 'VER');

-- Tele Marketing: TRAFFICKER
SELECT assign_component_to_internal_profile('GESTION TELE MARKETING', 'TRAFFICKER', 'EDITAR');
SELECT assign_component_to_external_profile('GESTION TELE MARKETING', 'OPERATIONAL CONTACT', 'VER');

-- =====================================================
-- AI / AUTOMATION
-- =====================================================

-- Sales Insight: IA SPECIALIST
SELECT assign_component_to_internal_profile('GESTION AI SALES INSIGHT - PLAN BASICO', 'IA SPECIALIST', 'EDITAR');
SELECT assign_component_to_external_profile('GESTION AI SALES INSIGHT - PLAN BASICO', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('GESTION AI SALES INSIGHT - PLAN STANDARD', 'IA SPECIALIST', 'EDITAR');
SELECT assign_component_to_external_profile('GESTION AI SALES INSIGHT - PLAN STANDARD', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('GESTION AI SALES INSIGHT - PLAN ADVANCED', 'IA SPECIALIST', 'EDITAR');
SELECT assign_component_to_external_profile('GESTION AI SALES INSIGHT - PLAN ADVANCED', 'OPERATIONAL CONTACT', 'VER');

-- Process: IA SPECIALIST
SELECT assign_component_to_internal_profile('GESTION AI PROCESS - PLAN BASICO', 'IA SPECIALIST', 'EDITAR');
SELECT assign_component_to_external_profile('GESTION AI PROCESS - PLAN BASICO', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('GESTION AI PROCESS - PLAN STANDARD', 'IA SPECIALIST', 'EDITAR');
SELECT assign_component_to_external_profile('GESTION AI PROCESS - PLAN STANDARD', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('GESTION AI PROCESS - PLAN ADVANCED', 'IA SPECIALIST', 'EDITAR');
SELECT assign_component_to_external_profile('GESTION AI PROCESS - PLAN ADVANCED', 'OPERATIONAL CONTACT', 'VER');

-- =====================================================
-- REPORTES
-- =====================================================

SELECT assign_component_to_internal_profile('REPORTE PROCESO DE ANALITICA', 'ANALYTIC SPECIALIST', 'EDITAR');
SELECT assign_component_to_external_profile('REPORTE PROCESO DE ANALITICA', 'STRATEGY CONTACT', 'VER');

-- =====================================================
-- DOCUMENTACION
-- =====================================================

-- Strategic Docs: CEO
SELECT assign_component_to_internal_profile('DISEÑO MARKETING DIGITAL', 'CEO', 'EDITAR');
SELECT assign_component_to_external_profile('DISEÑO MARKETING DIGITAL', 'STRATEGY CONTACT', 'VER');

-- Planning Docs: PLANNER
SELECT assign_component_to_internal_profile('LICENCIA IDC DIGITAL MARKETING LIGTH', 'PLANNER', 'EDITAR');
SELECT assign_component_to_external_profile('LICENCIA IDC DIGITAL MARKETING LIGTH', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('LICENCIA INSPIRATION DIGITAL CLASS', 'PLANNER', 'EDITAR');
SELECT assign_component_to_external_profile('LICENCIA INSPIRATION DIGITAL CLASS', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('LICENCIA INSPIRATION MARKETING LIGTH', 'PLANNER', 'EDITAR');
SELECT assign_component_to_external_profile('LICENCIA INSPIRATION MARKETING LIGTH', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('LICENCIA SEO PRO', 'PLANNER', 'EDITAR');
SELECT assign_component_to_external_profile('LICENCIA SEO PRO', 'OPERATIONAL CONTACT', 'VER');

-- Briefs: CEO/PLANNER
SELECT assign_component_to_internal_profile('DISEÑO MARKETING DIGITAL', 'PLANNER', 'EDITAR');
SELECT assign_component_to_external_profile('DISEÑO MARKETING DIGITAL', 'STRATEGY CONTACT', 'VER');

SELECT assign_component_to_internal_profile('BRIEF DE TECNOLOGIA', 'CEO', 'EDITAR');
SELECT assign_component_to_external_profile('BRIEF DE TECNOLOGIA', 'STRATEGY CONTACT', 'VER');

SELECT assign_component_to_internal_profile('PLAN DE MARKETING DIGITAL (PMD)', 'PLANNER', 'EDITAR');
SELECT assign_component_to_external_profile('PLAN DE MARKETING DIGITAL (PMD)', 'STRATEGY CONTACT', 'VER');

SELECT assign_component_to_internal_profile('MARCO TEMATICO', 'CONTENT DIRECTOR', 'EDITAR');
SELECT assign_component_to_external_profile('MARCO TEMATICO', 'STRATEGY CONTACT', 'VER');

SELECT assign_component_to_internal_profile('COMPOSICION VISUAL', 'CONTENT DIRECTOR', 'EDITAR');
SELECT assign_component_to_external_profile('COMPOSICION VISUAL', 'OPERATIONAL CONTACT', 'VER');

-- =====================================================
-- TECNOLOGIA - SERVICIOS WEB
-- =====================================================

-- All Web Services: PLATFORM SPECIALIST
SELECT assign_component_to_internal_profile('WEB MASTER - PLAN BASICO', 'PLATFORM SPECIALIST', 'EDITAR');
SELECT assign_component_to_external_profile('WEB MASTER - PLAN BASICO', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('WEB MASTER - PLAN STANDARD', 'PLATFORM SPECIALIST', 'EDITAR');
SELECT assign_component_to_external_profile('WEB MASTER - PLAN STANDARD', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('WEB MASTER - PLAN ADVANCED', 'PLATFORM SPECIALIST', 'EDITAR');
SELECT assign_component_to_external_profile('WEB MASTER - PLAN ADVANCED', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('SOPORTE TECNICO - PLAN BASICO', 'PLATFORM SPECIALIST', 'EDITAR');
SELECT assign_component_to_external_profile('SOPORTE TECNICO - PLAN BASICO', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('SOPORTE TECNICO - PLAN STANDARD', 'PLATFORM SPECIALIST', 'EDITAR');
SELECT assign_component_to_external_profile('SOPORTE TECNICO - PLAN STANDARD', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('SOPORTE TECNICO - PLAN ADVANCED', 'PLATFORM SPECIALIST', 'EDITAR');
SELECT assign_component_to_external_profile('SOPORTE TECNICO - PLAN ADVANCED', 'OPERATIONAL CONTACT', 'VER');

-- Sitios Web
SELECT assign_component_to_internal_profile('SITIO WEB', 'PLATFORM SPECIALIST', 'EDITAR');
SELECT assign_component_to_external_profile('SITIO WEB', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('SITIO WEB CLASE AVANZADO', 'PLATFORM SPECIALIST', 'EDITAR');
SELECT assign_component_to_external_profile('SITIO WEB CLASE AVANZADO', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('SITIO WEB CLASE PREMIUM', 'PLATFORM SPECIALIST', 'EDITAR');
SELECT assign_component_to_external_profile('SITIO WEB CLASE PREMIUM', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('SITIO WEB CLASE ESTANDAR', 'PLATFORM SPECIALIST', 'EDITAR');
SELECT assign_component_to_external_profile('SITIO WEB CLASE ESTANDAR', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('SITIO WEB CLASE BASICO', 'PLATFORM SPECIALIST', 'EDITAR');
SELECT assign_component_to_external_profile('SITIO WEB CLASE BASICO', 'OPERATIONAL CONTACT', 'VER');

-- E-commerce
SELECT assign_component_to_internal_profile('ECOMMERCE CLASE ESTANDAR', 'PLATFORM SPECIALIST', 'EDITAR');
SELECT assign_component_to_external_profile('ECOMMERCE CLASE ESTANDAR', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('ECOMMERCE CLASE PREMIUM', 'PLATFORM SPECIALIST', 'EDITAR');
SELECT assign_component_to_external_profile('ECOMMERCE CLASE PREMIUM', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('ECOMMERCE CLASE BASICO', 'PLATFORM SPECIALIST', 'EDITAR');
SELECT assign_component_to_external_profile('ECOMMERCE CLASE BASICO', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('ECOMMERCE CLASE ADVANCED', 'PLATFORM SPECIALIST', 'EDITAR');
SELECT assign_component_to_external_profile('ECOMMERCE CLASE ADVANCED', 'OPERATIONAL CONTACT', 'VER');

-- Hosting
SELECT assign_component_to_internal_profile('HOSTING - PLAN HOSTING CLOUD BASICO', 'PLATFORM SPECIALIST', 'EDITAR');
SELECT assign_component_to_external_profile('HOSTING - PLAN HOSTING CLOUD BASICO', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('HOSTING - PLAN HOSTING CPANEL BASICO', 'PLATFORM SPECIALIST', 'EDITAR');
SELECT assign_component_to_external_profile('HOSTING - PLAN HOSTING CPANEL BASICO', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('HOSTING - PLAN HOSTING CPANEL ADVANCED', 'PLATFORM SPECIALIST', 'EDITAR');
SELECT assign_component_to_external_profile('HOSTING - PLAN HOSTING CPANEL ADVANCED', 'OPERATIONAL CONTACT', 'VER');

SELECT assign_component_to_internal_profile('HOSTING - PLAN HOSTING CPANEL BASIC', 'PLATFORM SPECIALIST', 'EDITAR');
SELECT assign_component_to_external_profile('HOSTING - PLAN HOSTING CPANEL BASIC', 'OPERATIONAL CONTACT', 'VER');

-- Drop the helper functions (cleanup)
DROP FUNCTION IF EXISTS assign_component_to_internal_profile(TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS assign_component_to_external_profile(TEXT, TEXT, TEXT);

-- =====================================================
-- Verification Queries
-- =====================================================

-- Count assignments
SELECT 
  'Internal Assignments' as type,
  COUNT(*) as total
FROM public.component_internal_assignments
UNION ALL
SELECT 
  'External Assignments' as type,
  COUNT(*) as total
FROM public.component_external_assignments;

-- Show breakdown by profile
SELECT 
  ip.name as profile,
  COUNT(cia.id) as component_count
FROM public.internal_profiles ip
LEFT JOIN public.component_internal_assignments cia ON ip.id = cia.internal_profile_id
GROUP BY ip.name
ORDER BY component_count DESC;
