-- ============================================
-- Component to Internal Profile Assignments
-- ============================================
-- This script establishes relationships between
-- service components and internal roles (profiles)
-- ============================================

-- First, get or create permission type VER
DO $$
DECLARE
    v_permission_id uuid;
BEGIN
    SELECT id INTO v_permission_id FROM permission_types WHERE code = 'VER' LIMIT 1;
    
    IF v_permission_id IS NULL THEN
        INSERT INTO permission_types (code, name, description) 
        VALUES ('VER', 'Ver', 'Ver componente') 
        RETURNING id INTO v_permission_id;
    END IF;

    -- COMITÉ INICIAL -> CEO
    INSERT INTO component_internal_assignments (component_id, internal_profile_id, permission_type_id, active)
    SELECT sc.id, ip.id, v_permission_id, true
    FROM service_components sc, internal_profiles ip
    WHERE sc.name ILIKE '%COMITÉ INICIAL%'
    AND ip.name = 'CEO'
    ON CONFLICT (component_id, internal_profile_id) DO UPDATE SET active = true;

    -- COMITÉ TALLER DE MARCA -> PLANNER
    INSERT INTO component_internal_assignments (component_id, internal_profile_id, permission_type_id, active)
    SELECT sc.id, ip.id, v_permission_id, true
    FROM service_components sc, internal_profiles ip
    WHERE sc.name ILIKE '%TALLER DE MARCA%'
    AND ip.name = 'PLANNER'
    ON CONFLICT (component_id, internal_profile_id) DO UPDATE SET active = true;

    -- COMITÉ ALINEACIÓN -> PLANNER
    INSERT INTO component_internal_assignments (component_id, internal_profile_id, permission_type_id, active)
    SELECT sc.id, ip.id, v_permission_id, true
    FROM service_components sc, internal_profiles ip
    WHERE sc.name ILIKE '%COMITÉ ALINEACIÓN%'
    AND ip.name = 'PLANNER'
    ON CONFLICT (component_id, internal_profile_id) DO UPDATE SET active = true;

    -- COMITÉ TRÁFICO -> TRAFFICKER
    INSERT INTO component_internal_assignments (component_id, internal_profile_id, permission_type_id, active)
    SELECT sc.id, ip.id, v_permission_id, true
    FROM service_components sc, internal_profiles ip
    WHERE sc.name ILIKE '%COMITÉ TRÁFICO%'
    AND ip.name = 'TRAFFICKER'
    ON CONFLICT (component_id, internal_profile_id) DO UPDATE SET active = true;

    -- COMITÉ MARCA -> PLANNER
    INSERT INTO component_internal_assignments (component_id, internal_profile_id, permission_type_id, active)
    SELECT sc.id, ip.id, v_permission_id, true
    FROM service_components sc, internal_profiles ip
    WHERE sc.name ILIKE '%COMITÉ MARCA%'
    AND ip.name = 'PLANNER'
    ON CONFLICT (component_id, internal_profile_id) DO UPDATE SET active = true;

    -- COMITÉ WEB MASTER -> PLATFORM SPECIALIST
    INSERT INTO component_internal_assignments (component_id, internal_profile_id, permission_type_id, active)
    SELECT sc.id, ip.id, v_permission_id, true
    FROM service_components sc, internal_profiles ip
    WHERE sc.name ILIKE '%COMITÉ WEB%'
    AND ip.name = 'PLATFORM SPECIALIST'
    ON CONFLICT (component_id, internal_profile_id) DO UPDATE SET active = true;

    -- COMITÉ CONTENIDO -> COPYWRITER
    INSERT INTO component_internal_assignments (component_id, internal_profile_id, permission_type_id, active)
    SELECT sc.id, ip.id, v_permission_id, true
    FROM service_components sc, internal_profiles ip
    WHERE sc.name ILIKE '%COMITÉ CONTENIDO%'
    AND ip.name = 'COPYWRITER'
    ON CONFLICT (component_id, internal_profile_id) DO UPDATE SET active = true;

    -- COMITÉ ESTRATEGIA -> PLANNER
    INSERT INTO component_internal_assignments (component_id, internal_profile_id, permission_type_id, active)
    SELECT sc.id, ip.id, v_permission_id, true
    FROM service_components sc, internal_profiles ip
    WHERE sc.name ILIKE '%COMITÉ ESTRATEGIA%'
    AND ip.name = 'PLANNER'
    ON CONFLICT (component_id, internal_profile_id) DO UPDATE SET active = true;

    -- CONTENIDO BRAND MARKETING -> CONTENT DIRECTOR
    INSERT INTO component_internal_assignments (component_id, internal_profile_id, permission_type_id, active)
    SELECT sc.id, ip.id, v_permission_id, true
    FROM service_components sc, internal_profiles ip
    WHERE sc.name ILIKE '%CONTENIDO BRAND MARKETING%'
    AND ip.name = 'CONTENT DIRECTOR'
    ON CONFLICT (component_id, internal_profile_id) DO UPDATE SET active = true;

    -- CONTENIDO GROWTH MARKETING -> CONTENT DIRECTOR
    INSERT INTO component_internal_assignments (component_id, internal_profile_id, permission_type_id, active)
    SELECT sc.id, ip.id, v_permission_id, true
    FROM service_components sc, internal_profiles ip
    WHERE sc.name ILIKE '%CONTENIDO GROWTH MARKETING%'
    AND ip.name = 'CONTENT DIRECTOR'
    ON CONFLICT (component_id, internal_profile_id) DO UPDATE SET active = true;

    -- CONTENIDO AUDIOVISUAL -> PLATFORM SPECIALIST
    INSERT INTO component_internal_assignments (component_id, internal_profile_id, permission_type_id, active)
    SELECT sc.id, ip.id, v_permission_id, true
    FROM service_components sc, internal_profiles ip
    WHERE sc.name ILIKE '%CONTENIDO AUDIOVISUAL%'
    AND ip.name = 'PLATFORM SPECIALIST'
    ON CONFLICT (component_id, internal_profile_id) DO UPDATE SET active = true;

    -- GESTIÓN RRSS -> COMMUNITY MANAGER
    INSERT INTO component_internal_assignments (component_id, internal_profile_id, permission_type_id, active)
    SELECT sc.id, ip.id, v_permission_id, true
    FROM service_components sc, internal_profiles ip
    WHERE sc.name ILIKE '%GESTIÓN RRSS%'
    AND ip.name = 'COMMUNITY MANAGER'
    ON CONFLICT (component_id, internal_profile_id) DO UPDATE SET active = true;

    -- GESTIÓN BOT -> TRAFFICKER
    INSERT INTO component_internal_assignments (component_id, internal_profile_id, permission_type_id, active)
    SELECT sc.id, ip.id, v_permission_id, true
    FROM service_components sc, internal_profiles ip
    WHERE sc.name ILIKE '%GESTIÓN BOT%'
    AND ip.name = 'TRAFFICKER'
    ON CONFLICT (component_id, internal_profile_id) DO UPDATE SET active = true;

    -- SEO -> SEO SPECIALIST
    INSERT INTO component_internal_assignments (component_id, internal_profile_id, permission_type_id, active)
    SELECT sc.id, ip.id, v_permission_id, true
    FROM service_components sc, internal_profiles ip
    WHERE sc.name ILIKE '%SEO%'
    AND ip.name = 'SEO SPECIALIST'
    ON CONFLICT (component_id, internal_profile_id) DO UPDATE SET active = true;

    -- GOOGLE ADS -> TRAFFICKER
    INSERT INTO component_internal_assignments (component_id, internal_profile_id, permission_type_id, active)
    SELECT sc.id, ip.id, v_permission_id, true
    FROM service_components sc, internal_profiles ip
    WHERE sc.name ILIKE '%GOOGLE%'
    AND ip.name = 'TRAFFICKER'
    ON CONFLICT (component_id, internal_profile_id) DO UPDATE SET active = true;

    -- SOCIAL ADS -> TRAFFICKER
    INSERT INTO component_internal_assignments (component_id, internal_profile_id, permission_type_id, active)
    SELECT sc.id, ip.id, v_permission_id, true
    FROM service_components sc, internal_profiles ip
    WHERE sc.name ILIKE '%ADS%'
    AND (sc.name ILIKE '%META%' OR sc.name ILIKE '%TIKTOK%' OR sc.name ILIKE '%LINKEDIN%' OR sc.name ILIKE '%X ADS%')
    AND ip.name = 'TRAFFICKER'
    ON CONFLICT (component_id, internal_profile_id) DO UPDATE SET active = true;

    -- MARKETING AUTOMATION -> TRAFFICKER
    INSERT INTO component_internal_assignments (component_id, internal_profile_id, permission_type_id, active)
    SELECT sc.id, ip.id, v_permission_id, true
    FROM service_components sc, internal_profiles ip
    WHERE sc.name ILIKE '%MARKETING AUTOMATION%'
    AND ip.name = 'TRAFFICKER'
    ON CONFLICT (component_id, internal_profile_id) DO UPDATE SET active = true;

    -- WHATSAPP MARKETING -> TRAFFICKER
    INSERT INTO component_internal_assignments (component_id, internal_profile_id, permission_type_id, active)
    SELECT sc.id, ip.id, v_permission_id, true
    FROM service_components sc, internal_profiles ip
    WHERE sc.name ILIKE '%WHATSAPP%'
    AND ip.name = 'TRAFFICKER'
    ON CONFLICT (component_id, internal_profile_id) DO UPDATE SET active = true;

    -- EMAIL MARKETING -> TRAFFICKER
    INSERT INTO component_internal_assignments (component_id, internal_profile_id, permission_type_id, active)
    SELECT sc.id, ip.id, v_permission_id, true
    FROM service_components sc, internal_profiles ip
    WHERE sc.name ILIKE '%EMAIL MARKETING%'
    AND ip.name = 'TRAFFICKER'
    ON CONFLICT (component_id, internal_profile_id) DO UPDATE SET active = true;

    -- IA SALES INSIGHT -> IA SPECIALIST
    INSERT INTO component_internal_assignments (component_id, internal_profile_id, permission_type_id, active)
    SELECT sc.id, ip.id, v_permission_id, true
    FROM service_components sc, internal_profiles ip
    WHERE sc.name ILIKE '%SALES INSIGHT%'
    AND ip.name = 'IA SPECIALIST'
    ON CONFLICT (component_id, internal_profile_id) DO UPDATE SET active = true;

    -- IA PROCESO -> IA SPECIALIST
    INSERT INTO component_internal_assignments (component_id, internal_profile_id, permission_type_id, active)
    SELECT sc.id, ip.id, v_permission_id, true
    FROM service_components sc, internal_profiles ip
    WHERE sc.name ILIKE '%IA PROCESO%'
    AND ip.name = 'IA SPECIALIST'
    ON CONFLICT (component_id, internal_profile_id) DO UPDATE SET active = true;

    -- REPORTE -> ANALITYC SPECIALIST
    INSERT INTO component_internal_assignments (component_id, internal_profile_id, permission_type_id, active)
    SELECT sc.id, ip.id, v_permission_id, true
    FROM service_components sc, internal_profiles ip
    WHERE sc.name ILIKE '%REPORTE%'
    AND ip.name = 'ANALITYC SPECIALIST'
    ON CONFLICT (component_id, internal_profile_id) DO UPDATE SET active = true;

    -- LICENCIA -> PLANNER
    INSERT INTO component_internal_assignments (component_id, internal_profile_id, permission_type_id, active)
    SELECT sc.id, ip.id, v_permission_id, true
    FROM service_components sc, internal_profiles ip
    WHERE sc.name ILIKE '%LICENCIA%'
    AND ip.name = 'PLANNER'
    ON CONFLICT (component_id, internal_profile_id) DO UPDATE SET active = true;

    -- BRIEF -> CEO
    INSERT INTO component_internal_assignments (component_id, internal_profile_id, permission_type_id, active)
    SELECT sc.id, ip.id, v_permission_id, true
    FROM service_components sc, internal_profiles ip
    WHERE sc.name ILIKE '%BRIEF%'
    AND ip.name = 'CEO'
    ON CONFLICT (component_id, internal_profile_id) DO UPDATE SET active = true;

    -- PLAN DE MARKETING DIGITAL -> PLANNER
    INSERT INTO component_internal_assignments (component_id, internal_profile_id, permission_type_id, active)
    SELECT sc.id, ip.id, v_permission_id, true
    FROM service_components sc, internal_profiles ip
    WHERE sc.name ILIKE '%PLAN DE MARKETING DIGITAL%'
    AND ip.name = 'PLANNER'
    ON CONFLICT (component_id, internal_profile_id) DO UPDATE SET active = true;

    -- CRONOGRAMA -> PLANNER
    INSERT INTO component_internal_assignments (component_id, internal_profile_id, permission_type_id, active)
    SELECT sc.id, ip.id, v_permission_id, true
    FROM service_components sc, internal_profiles ip
    WHERE sc.name ILIKE '%CRONOGRAMA%'
    AND ip.name = 'PLANNER'
    ON CONFLICT (component_id, internal_profile_id) DO UPDATE SET active = true;

    -- WEB MASTER -> PLATFORM SPECIALIST
    INSERT INTO component_internal_assignments (component_id, internal_profile_id, permission_type_id, active)
    SELECT sc.id, ip.id, v_permission_id, true
    FROM service_components sc, internal_profiles ip
    WHERE sc.name ILIKE '%WEB MASTER%'
    AND ip.name = 'PLATFORM SPECIALIST'
    ON CONFLICT (component_id, internal_profile_id) DO UPDATE SET active = true;

    -- SITIO WEB -> PLATFORM SPECIALIST
    INSERT INTO component_internal_assignments (component_id, internal_profile_id, permission_type_id, active)
    SELECT sc.id, ip.id, v_permission_id, true
    FROM service_components sc, internal_profiles ip
    WHERE sc.name ILIKE '%SITIO WEB%'
    AND ip.name = 'PLATFORM SPECIALIST'
    ON CONFLICT (component_id, internal_profile_id) DO UPDATE SET active = true;

    -- SOPORTE TÉCNICO -> PLATFORM SPECIALIST
    INSERT INTO component_internal_assignments (component_id, internal_profile_id, permission_type_id, active)
    SELECT sc.id, ip.id, v_permission_id, true
    FROM service_components sc, internal_profiles ip
    WHERE sc.name ILIKE '%SOPORTE TÉCNICO%'
    AND ip.name = 'PLATFORM SPECIALIST'
    ON CONFLICT (component_id, internal_profile_id) DO UPDATE SET active = true;

    -- ECOMMERCE -> PLATFORM SPECIALIST
    INSERT INTO component_internal_assignments (component_id, internal_profile_id, permission_type_id, active)
    SELECT sc.id, ip.id, v_permission_id, true
    FROM service_components sc, internal_profiles ip
    WHERE sc.name ILIKE '%ECOMMERCE%'
    AND ip.name = 'PLATFORM SPECIALIST'
    ON CONFLICT (component_id, internal_profile_id) DO UPDATE SET active = true;

    -- HOSTING -> PLATFORM SPECIALIST
    INSERT INTO component_internal_assignments (component_id, internal_profile_id, permission_type_id, active)
    SELECT sc.id, ip.id, v_permission_id, true
    FROM service_components sc, internal_profiles ip
    WHERE sc.name ILIKE '%HOSTING%'
    AND ip.name = 'PLATFORM SPECIALIST'
    ON CONFLICT (component_id, internal_profile_id) DO UPDATE SET active = true;

    RAISE NOTICE 'Component-Role assignments completed!';
    RAISE NOTICE 'Total assignments: %', (SELECT COUNT(*) FROM component_internal_assignments WHERE active = true);

END $$;

-- Show what was created
SELECT 
    sc.name as component,
    ip.name as role,
    cia.active
FROM component_internal_assignments cia
JOIN service_components sc ON cia.component_id = sc.id
JOIN internal_profiles ip ON cia.internal_profile_id = ip.id
ORDER BY sc.name, ip.name;
