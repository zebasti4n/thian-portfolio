-- =====================================================
-- FIX: Client Team Roles & Component Assignments
-- Run this in Supabase SQL Editor to fix the missing roles bug.
-- =====================================================

BEGIN;

-- 1. Ensure Internal Profiles match the Matrix (Image provided)
INSERT INTO public.internal_profiles (name) VALUES
('CEO'),
('PLANNER'),
('TRAFFICKER'),
('PLATFORM SPECIALIST'),
('COPYWRITER'),
('CONTENT DIRECTOR'),
('COMMUNITY MANAGER'),
('SEO SPECIALIST'),
('IA SPECIALIST'),
('ANALYTIC SPECIALIST')
ON CONFLICT (name) DO NOTHING;

-- 2. Robust Assignment Helper (Handles accents and cases better)
CREATE OR REPLACE FUNCTION fix_assign_component_to_internal_profile(
  p_comp_pattern TEXT, 
  p_profile_name TEXT
) RETURNS VOID AS $$
DECLARE
  v_comp_id UUID;
  v_prof_id UUID;
  v_perm_id UUID;
BEGIN
  -- Find Component (Resilient to accents/case)
  SELECT id INTO v_comp_id FROM public.service_components 
  WHERE name ILIKE p_comp_pattern OR name = p_comp_pattern LIMIT 1;
  
  -- Find Profile
  SELECT id INTO v_prof_id FROM public.internal_profiles 
  WHERE name = p_profile_name LIMIT 1;
  
  -- Find Permission (Default EDITAR)
  SELECT id INTO v_perm_id FROM public.permission_types 
  WHERE code IN ('EDITAR', 'WRITE') LIMIT 1;

  IF v_comp_id IS NOT NULL AND v_prof_id IS NOT NULL AND v_perm_id IS NOT NULL THEN
    INSERT INTO public.component_internal_assignments (component_id, internal_profile_id, permission_type_id)
    VALUES (v_comp_id, v_prof_id, v_perm_id)
    ON CONFLICT (component_id, internal_profile_id) DO UPDATE 
    SET permission_type_id = EXCLUDED.permission_type_id;
  END IF;
END;
$$ LANGUAGE plpgsql;

-- 3. APPLY MATRIX (Based on User Images)

-- AGENDA
SELECT fix_assign_component_to_internal_profile('COMITÉ INICIAL', 'CEO');
SELECT fix_assign_component_to_internal_profile('COMITÉ TALLER DE MARCA', 'PLANNER');
SELECT fix_assign_component_to_internal_profile('COMITÉ ALINEACIÓN', 'PLANNER');
SELECT fix_assign_component_to_internal_profile('COMITÉ TRÁFICO', 'TRAFFICKER');
SELECT fix_assign_component_to_internal_profile('COMITÉ MARCA', 'PLANNER');
SELECT fix_assign_component_to_internal_profile('COMITÉ WEB MASTER', 'PLATFORM SPECIALIST');
SELECT fix_assign_component_to_internal_profile('COMITÉ CONTENIDO', 'COPYWRITER');
SELECT fix_assign_component_to_internal_profile('COMITÉ ESTRATEGIA', 'PLANNER');

-- CONTENIDO
-- Brand Content
SELECT fix_assign_component_to_internal_profile('%BRAND MARKETING%BASIC%', 'CONTENT DIRECTOR');
SELECT fix_assign_component_to_internal_profile('%BRAND MARKETING%STANDARD%', 'CONTENT DIRECTOR');
SELECT fix_assign_component_to_internal_profile('%BRAND MARKETING%ADVANCED%', 'CONTENT DIRECTOR');
-- Growth Content
SELECT fix_assign_component_to_internal_profile('%GROWTH MARKETING%BASIC%', 'CONTENT DIRECTOR');
SELECT fix_assign_component_to_internal_profile('%GROWTH MARKETING%STANDARD%', 'CONTENT DIRECTOR');
SELECT fix_assign_component_to_internal_profile('%GROWTH MARKETING%ADVANCED%', 'CONTENT DIRECTOR');
-- Audiovisual
SELECT fix_assign_component_to_internal_profile('%AUDIOVISUAL%BASIC%', 'PLATFORM SPECIALIST');
SELECT fix_assign_component_to_internal_profile('%AUDIOVISUAL%STANDARD%', 'PLATFORM SPECIALIST');
SELECT fix_assign_component_to_internal_profile('%AUDIOVISUAL%ADVANCED%', 'PLATFORM SPECIALIST');

-- RRSS
SELECT fix_assign_component_to_internal_profile('%GESTIÓN RRSS%BASIC%', 'COMMUNITY MANAGER');
SELECT fix_assign_component_to_internal_profile('%GESTIÓN RRSS%STANDARD%', 'COMMUNITY MANAGER');
SELECT fix_assign_component_to_internal_profile('%GESTIÓN RRSS%ADVANCED%', 'COMMUNITY MANAGER');
-- BOTS
SELECT fix_assign_component_to_internal_profile('%GESTIÓN BOT%BASIC%', 'TRAFFICKER');
SELECT fix_assign_component_to_internal_profile('%GESTIÓN BOT%STANDARD%', 'TRAFFICKER');
SELECT fix_assign_component_to_internal_profile('%GESTIÓN BOT%ADVANCED%', 'TRAFFICKER');

-- SEO
SELECT fix_assign_component_to_internal_profile('%SEO - PLAN BASIC%', 'SEO SPECIALIST');
SELECT fix_assign_component_to_internal_profile('%SEO - PLAN STANDARD%', 'SEO SPECIALIST');
SELECT fix_assign_component_to_internal_profile('%SEO - PLAN ADVANCED%', 'SEO SPECIALIST');

-- GOOGLE ADS
SELECT fix_assign_component_to_internal_profile('%GOOGLE DISCOVER%', 'TRAFFICKER');
SELECT fix_assign_component_to_internal_profile('%GOOGLE DISPLAY%', 'TRAFFICKER');
SELECT fix_assign_component_to_internal_profile('%GOOGLE MAPS%', 'TRAFFICKER');
SELECT fix_assign_component_to_internal_profile('%GOOGLE PERFORMANCE MAX%', 'TRAFFICKER');
SELECT fix_assign_component_to_internal_profile('%GOOGLE SEARCH%', 'TRAFFICKER');
SELECT fix_assign_component_to_internal_profile('%GOOGLE SHOPPING%', 'TRAFFICKER');
SELECT fix_assign_component_to_internal_profile('%GOOGLE YOUTUBE%', 'TRAFFICKER');

-- SOCIAL ADS
SELECT fix_assign_component_to_internal_profile('%META ADS%', 'TRAFFICKER');
SELECT fix_assign_component_to_internal_profile('%TIKTOK ADS%', 'TRAFFICKER');
SELECT fix_assign_component_to_internal_profile('%LINKED ADS%', 'TRAFFICKER');
SELECT fix_assign_component_to_internal_profile('%X ADS%', 'TRAFFICKER');

-- 4. Cleanup
DROP FUNCTION fix_assign_component_to_internal_profile(TEXT, TEXT);

COMMIT;
