-- =====================================================
-- Database Functions (RPC) for Component-Role System
-- =====================================================
-- These functions provide efficient queries for the
-- component-role permission system
-- =====================================================

-- =====================================================
-- Function: get_internal_user_components
-- Description: Get all components accessible by an internal user with permissions
-- =====================================================
CREATE OR REPLACE FUNCTION get_internal_user_components(p_user_id UUID)
RETURNS TABLE (
  id UUID,
  name TEXT,
  category TEXT,
  subcategory TEXT,
  function_area TEXT,
  permission JSONB
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    sc.id,
    sc.name,
    sc.category,
    sc.subcategory,
    sc.function_area,
    jsonb_build_object(
      'id', pt.id,
      'code', pt.code,
      'name', pt.name,
      'description', pt.description
    ) as permission
  FROM users u
  JOIN user_internal_profiles uip ON u.id = uip.user_id
  JOIN component_internal_assignments cia ON uip.internal_profile_id = cia.internal_profile_id
  JOIN service_components sc ON cia.component_id = sc.id
  JOIN permission_types pt ON cia.permission_type_id = pt.id
  WHERE u.id = p_user_id
    AND uip.active = true
    AND cia.active = true
    AND sc.active = true
  ORDER BY sc.category, sc.subcategory, sc.name;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- Function: get_external_user_components
-- Description: Get contracted components accessible by an external user
-- =====================================================
CREATE OR REPLACE FUNCTION get_external_user_components(
  p_user_id UUID,
  p_client_id UUID
)
RETURNS TABLE (
  id UUID,
  name TEXT,
  category TEXT,
  subcategory TEXT,
  function_area TEXT,
  permission JSONB,
  quantity INTEGER,
  contracted_details JSONB
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    sc.id,
    sc.name,
    sc.category,
    sc.subcategory,
    sc.function_area,
    jsonb_build_object(
      'id', pt.id,
      'code', pt.code,
      'name', pt.name,
      'description', pt.description
    ) as permission,
    ccs.quantity,
    ccs.details as contracted_details
  FROM users u
  JOIN user_external_profiles uep ON u.id = uep.user_id
  JOIN clients c ON uep.client_id = c.id
  JOIN client_contracted_services ccs ON c.id = ccs.client_id
  JOIN service_components sc ON ccs.component_id = sc.id
  JOIN component_external_assignments cea ON sc.id = cea.component_id
  JOIN permission_types pt ON cea.permission_type_id = pt.id
  WHERE u.id = p_user_id
    AND c.id = p_client_id
    AND uep.external_profile_id = cea.external_profile_id
    AND uep.active = true
    AND cea.active = true
    AND sc.active = true
  ORDER BY sc.category, sc.subcategory, sc.name;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- Function: check_internal_user_permission
-- Description: Check if an internal user has a specific permission for a component
-- =====================================================
CREATE OR REPLACE FUNCTION check_internal_user_permission(
  p_user_id UUID,
  p_component_id UUID,
  p_permission_code TEXT
)
RETURNS BOOLEAN AS $$
DECLARE
  has_permission BOOLEAN;
BEGIN
  SELECT EXISTS (
    SELECT 1
    FROM users u
    JOIN user_internal_profiles uip ON u.id = uip.user_id
    JOIN component_internal_assignments cia ON uip.internal_profile_id = cia.internal_profile_id
    JOIN permission_types pt ON cia.permission_type_id = pt.id
    WHERE u.id = p_user_id
      AND cia.component_id = p_component_id
      AND (pt.code = p_permission_code OR pt.code = 'ADMIN')
      AND uip.active = true
      AND cia.active = true
  ) INTO has_permission;
  
  RETURN has_permission;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- Function: check_external_user_permission
-- Description: Check if an external user has permission for a contracted component
-- =====================================================
CREATE OR REPLACE FUNCTION check_external_user_permission(
  p_user_id UUID,
  p_client_id UUID,
  p_component_id UUID,
  p_permission_code TEXT
)
RETURNS BOOLEAN AS $$
DECLARE
  has_permission BOOLEAN;
BEGIN
  SELECT EXISTS (
    SELECT 1
    FROM users u
    JOIN user_external_profiles uep ON u.id = uep.user_id
    JOIN clients c ON uep.client_id = c.id
    JOIN client_contracted_services ccs ON c.id = ccs.client_id
    JOIN service_components sc ON ccs.component_id = sc.id
    JOIN component_external_assignments cea ON sc.id = cea.component_id
    JOIN permission_types pt ON cea.permission_type_id = pt.id
    WHERE u.id = p_user_id
      AND c.id = p_client_id
      AND sc.id = p_component_id
      AND uep.external_profile_id = cea.external_profile_id
      AND (pt.code = p_permission_code OR pt.code = 'ADMIN')
      AND uep.active = true
      AND cea.active = true
  ) INTO has_permission;
  
  RETURN has_permission;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- Function: get_agents_for_component
-- Description: Get all internal users who can work with a specific component
-- =====================================================
CREATE OR REPLACE FUNCTION get_agents_for_component(p_component_id UUID)
RETURNS TABLE (
  user_id UUID,
  user_name TEXT,
  user_email TEXT,
  profile_name TEXT,
  permission TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    u.id as user_id,
    u.name as user_name,
    u.email as user_email,
    ip.name as profile_name,
    pt.name as permission
  FROM service_components sc
  JOIN component_internal_assignments cia ON sc.id = cia.component_id
  JOIN internal_profiles ip ON cia.internal_profile_id = ip.id
  JOIN user_internal_profiles uip ON ip.id = uip.internal_profile_id
  JOIN users u ON uip.user_id = u.id
  JOIN permission_types pt ON cia.permission_type_id = pt.id
  WHERE sc.id = p_component_id
    AND cia.active = true
    AND uip.active = true
    AND u.is_active = true
  ORDER BY ip.name, u.name;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- Function: get_client_components_with_agents
-- Description: Get all contracted components for a client with assigned agents
-- =====================================================
CREATE OR REPLACE FUNCTION get_client_components_with_agents(p_client_id UUID)
RETURNS TABLE (
  component_id UUID,
  component_name TEXT,
  category TEXT,
  subcategory TEXT,
  agents JSONB
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    sc.id as component_id,
    sc.name as component_name,
    sc.category,
    sc.subcategory,
    jsonb_agg(
      jsonb_build_object(
        'userId', u.id,
        'userName', u.name,
        'userEmail', u.email,
        'profileName', ip.name,
        'permission', pt.name
      )
    ) as agents
  FROM clients c
  JOIN client_contracted_services ccs ON c.id = ccs.client_id
  JOIN service_components sc ON ccs.component_id = sc.id
  JOIN component_internal_assignments cia ON sc.id = cia.component_id
  JOIN internal_profiles ip ON cia.internal_profile_id = ip.id
  JOIN user_internal_profiles uip ON ip.id = uip.internal_profile_id
  JOIN users u ON uip.user_id = u.id
  JOIN permission_types pt ON cia.permission_type_id = pt.id
  WHERE c.id = p_client_id
    AND cia.active = true
    AND uip.active = true
    AND u.is_active = true
  GROUP BY sc.id, sc.name, sc.category, sc.subcategory
  ORDER BY sc.category, sc.subcategory, sc.name;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- Function: get_user_profile_summary
-- Description: Get a complete summary of a user's profiles and permissions
-- =====================================================
CREATE OR REPLACE FUNCTION get_user_profile_summary(p_user_id UUID)
RETURNS JSONB AS $$
DECLARE
  result JSONB;
  user_type TEXT;
BEGIN
  -- Get user type
  SELECT u.user_type INTO user_type FROM users u WHERE u.id = p_user_id;
  
  IF user_type = 'agent' THEN
    -- Internal user summary
    SELECT jsonb_build_object(
      'userId', u.id,
      'userName', u.name,
      'userEmail', u.email,
      'userType', u.user_type,
      'internalProfiles', (
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', ip.id,
            'name', ip.name,
            'description', ip.description,
            'componentCount', (
              SELECT COUNT(*)
              FROM component_internal_assignments cia
              WHERE cia.internal_profile_id = ip.id
                AND cia.active = true
            )
          )
        )
        FROM user_internal_profiles uip
        JOIN internal_profiles ip ON uip.internal_profile_id = ip.id
        WHERE uip.user_id = p_user_id
          AND uip.active = true
      ),
      'accessibleComponentsCount', (
        SELECT COUNT(DISTINCT sc.id)
        FROM user_internal_profiles uip
        JOIN component_internal_assignments cia ON uip.internal_profile_id = cia.internal_profile_id
        JOIN service_components sc ON cia.component_id = sc.id
        WHERE uip.user_id = p_user_id
          AND uip.active = true
          AND cia.active = true
      )
    ) INTO result
    FROM users u
    WHERE u.id = p_user_id;
  ELSE
    -- External user summary
    SELECT jsonb_build_object(
      'userId', u.id,
      'userName', u.name,
      'userEmail', u.email,
      'userType', u.user_type,
      'clients', (
        SELECT jsonb_agg(
          jsonb_build_object(
            'clientId', c.id,
            'clientName', c.name,
            'externalProfiles', (
              SELECT jsonb_agg(
                jsonb_build_object(
                  'id', ep.id,
                  'name', ep.name,
                  'description', ep.description
                )
              )
              FROM user_external_profiles uep2
              JOIN external_profiles ep ON uep2.external_profile_id = ep.id
              WHERE uep2.user_id = p_user_id
                AND uep2.client_id = c.id
                AND uep2.active = true
            ),
            'accessibleComponentsCount', (
              SELECT COUNT(DISTINCT sc.id)
              FROM user_external_profiles uep3
              JOIN client_contracted_services ccs ON uep3.client_id = ccs.client_id
              JOIN service_components sc ON ccs.component_id = sc.id
              JOIN component_external_assignments cea ON sc.id = cea.component_id
              WHERE uep3.user_id = p_user_id
                AND uep3.client_id = c.id
                AND uep3.external_profile_id = cea.external_profile_id
                AND uep3.active = true
                AND cea.active = true
            )
          )
        )
        FROM user_external_profiles uep
        JOIN clients c ON uep.client_id = c.id
        WHERE uep.user_id = p_user_id
          AND uep.active = true
        GROUP BY c.id, c.name
      )
    ) INTO result
    FROM users u
    WHERE u.id = p_user_id;
  END IF;
  
  RETURN result;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- Function: assign_component_to_internal_profile
-- Description: Assign a component to an internal profile with a permission
-- =====================================================
CREATE OR REPLACE FUNCTION assign_component_to_internal_profile(
  p_component_name TEXT,
  p_profile_name TEXT,
  p_permission_code TEXT DEFAULT 'EDITAR'
)
RETURNS BOOLEAN AS $$
DECLARE
  v_component_id UUID;
  v_profile_id UUID;
  v_permission_id UUID;
BEGIN
  -- Get component ID
  SELECT id INTO v_component_id
  FROM service_components
  WHERE name = p_component_name
  LIMIT 1;
  
  -- Get profile ID
  SELECT id INTO v_profile_id
  FROM internal_profiles
  WHERE name = p_profile_name
  LIMIT 1;
  
  -- Get permission ID
  SELECT id INTO v_permission_id
  FROM permission_types
  WHERE code = p_permission_code
  LIMIT 1;
  
  -- Check if all IDs were found
  IF v_component_id IS NULL OR v_profile_id IS NULL OR v_permission_id IS NULL THEN
    RETURN FALSE;
  END IF;
  
  -- Insert or update
  INSERT INTO component_internal_assignments (component_id, internal_profile_id, permission_type_id)
  VALUES (v_component_id, v_profile_id, v_permission_id)
  ON CONFLICT (component_id, internal_profile_id)
  DO UPDATE SET 
    permission_type_id = EXCLUDED.permission_type_id,
    updated_at = now(),
    active = true;
  
  RETURN TRUE;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- Function: assign_component_to_external_profile
-- Description: Assign a component to an external profile with a permission
-- =====================================================
CREATE OR REPLACE FUNCTION assign_component_to_external_profile(
  p_component_name TEXT,
  p_profile_name TEXT,
  p_permission_code TEXT DEFAULT 'VER'
)
RETURNS BOOLEAN AS $$
DECLARE
  v_component_id UUID;
  v_profile_id UUID;
  v_permission_id UUID;
BEGIN
  -- Get component ID
  SELECT id INTO v_component_id
  FROM service_components
  WHERE name = p_component_name
  LIMIT 1;
  
  -- Get profile ID
  SELECT id INTO v_profile_id
  FROM external_profiles
  WHERE name = p_profile_name
  LIMIT 1;
  
  -- Get permission ID
  SELECT id INTO v_permission_id
  FROM permission_types
  WHERE code = p_permission_code
  LIMIT 1;
  
  -- Check if all IDs were found
  IF v_component_id IS NULL OR v_profile_id IS NULL OR v_permission_id IS NULL THEN
    RETURN FALSE;
  END IF;
  
  -- Insert or update
  INSERT INTO component_external_assignments (component_id, external_profile_id, permission_type_id)
  VALUES (v_component_id, v_profile_id, v_permission_id)
  ON CONFLICT (component_id, external_profile_id)
  DO UPDATE SET 
    permission_type_id = EXCLUDED.permission_type_id,
    updated_at = now(),
    active = true;
  
  RETURN TRUE;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- Comments and Documentation
-- =====================================================
COMMENT ON FUNCTION get_internal_user_components IS 'Returns all components accessible by an internal user with their permissions';
COMMENT ON FUNCTION get_external_user_components IS 'Returns contracted components accessible by an external user for a specific client';
COMMENT ON FUNCTION check_internal_user_permission IS 'Checks if an internal user has a specific permission for a component';
COMMENT ON FUNCTION check_external_user_permission IS 'Checks if an external user has permission for a contracted component';
COMMENT ON FUNCTION get_agents_for_component IS 'Returns all internal users who can work with a specific component';
COMMENT ON FUNCTION get_client_components_with_agents IS 'Returns all contracted components for a client with their assigned agents';
COMMENT ON FUNCTION get_user_profile_summary IS 'Returns a complete summary of a user profile including all their profiles and permissions';
COMMENT ON FUNCTION assign_component_to_internal_profile IS 'Helper function to assign a component to an internal profile';
COMMENT ON FUNCTION assign_component_to_external_profile IS 'Helper function to assign a component to an external profile';
