// =====================================================
// API Utilities for Component-Role System
// =====================================================
// This file contains helper functions to work with the
// component-role relationship system
// =====================================================

import { pool } from '@/lib/server/db';

// =====================================================
// TYPES
// =====================================================

export interface InternalProfile {
    id: string;
    name: string;
    description: string | null;
    active: boolean;
}

export interface ExternalProfile {
    id: string;
    name: string;
    description: string | null;
    active: boolean;
}

export interface PermissionType {
    id: string;
    code: 'VER' | 'EDITAR' | 'CREAR' | 'ELIMINAR' | 'ADMIN' | 'NA';
    name: string;
    description: string | null;
}

export interface ComponentWithPermission {
    id: string;
    name: string;
    category: string | null;
    subcategory: string | null;
    function_area: string | null;
    permission: PermissionType;
}

export interface UserProfile {
    userId: string;
    userName: string;
    userEmail: string;
    internalProfiles: InternalProfile[];
    externalProfiles: ExternalProfile[];
}

// =====================================================
// INTERNAL USER (AGENT) FUNCTIONS
// =====================================================

/**
 * Get all internal profiles assigned to a user
 */
export async function getUserInternalProfiles(
    userId: string
): Promise<InternalProfile[]> {
    try {
        const result = await pool.query(`
            SELECT 
                ip.id,
                ip.name,
                ip.description,
                ip.active
            FROM user_internal_profiles uip
            JOIN internal_profiles ip ON uip.internal_profile_id = ip.id
            WHERE uip.user_id = $1
                AND uip.active = true
        `, [userId]);

        return result.rows;
    } catch (error) {
        console.error('Error fetching internal profiles:', error);
        return [];
    }
}

/**
 * Get all components accessible by an internal user with their permissions
 */
export async function getAccessibleComponentsForInternalUser(
    userId: string
): Promise<ComponentWithPermission[]> {
    try {
        // Call the RPC function we created
        const result = await pool.query(
            'SELECT * FROM get_internal_user_components($1)',
            [userId]
        );

        return result.rows;
    } catch (error) {
        console.error('Error fetching accessible components:', error);
        return [];
    }
}

/**
 * Check if an internal user has a specific permission for a component
 */
export async function checkInternalUserPermission(
    userId: string,
    componentId: string,
    requiredPermission: 'VER' | 'EDITAR' | 'CREAR' | 'ELIMINAR'
): Promise<boolean> {
    try {
        const result = await pool.query(
            'SELECT check_internal_user_permission($1, $2, $3) as has_permission',
            [userId, componentId, requiredPermission]
        );

        return result.rows[0]?.has_permission || false;
    } catch (error) {
        console.error('Error checking permission:', error);
        return false;
    }
}

/**
 * Assign an internal profile to a user
 */
export async function assignInternalProfileToUser(
    userId: string,
    profileName: string
): Promise<{ success: boolean; error?: string }> {
    try {
        // First get the profile ID
        const profileResult = await pool.query(
            'SELECT id FROM internal_profiles WHERE name = $1 AND active = true LIMIT 1',
            [profileName]
        );

        if (profileResult.rows.length === 0) {
            return {
                success: false,
                error: `Profile ${profileName} not found`,
            };
        }

        const profileId = profileResult.rows[0].id;

        // Then assign it to the user (upsert)
        await pool.query(`
            INSERT INTO user_internal_profiles (user_id, internal_profile_id, active)
            VALUES ($1, $2, true)
            ON CONFLICT (user_id, internal_profile_id)
            DO UPDATE SET active = true, assigned_at = NOW()
        `, [userId, profileId]);

        return { success: true };
    } catch (error: any) {
        return {
            success: false,
            error: error.message,
        };
    }
}

/**
 * Remove an internal profile from a user
 */
export async function removeInternalProfileFromUser(
    userId: string,
    profileId: string
): Promise<{ success: boolean; error?: string }> {
    try {
        await pool.query(
            'UPDATE user_internal_profiles SET active = false WHERE user_id = $1 AND internal_profile_id = $2',
            [userId, profileId]
        );

        return { success: true };
    } catch (error: any) {
        return {
            success: false,
            error: error.message,
        };
    }
}

// =====================================================
// EXTERNAL USER (CLIENT) FUNCTIONS
// =====================================================

/**
 * Get all external profiles assigned to a user for a specific client
 */
export async function getUserExternalProfiles(
    userId: string,
    clientId: string
): Promise<ExternalProfile[]> {
    try {
        const result = await pool.query(`
            SELECT 
                ep.id,
                ep.name,
                ep.description,
                ep.active
            FROM user_external_profiles uep
            JOIN external_profiles ep ON uep.external_profile_id = ep.id
            WHERE uep.user_id = $1
                AND uep.client_id = $2
                AND uep.active = true
        `, [userId, clientId]);

        return result.rows;
    } catch (error) {
        console.error('Error fetching external profiles:', error);
        return [];
    }
}

/**
 * Get all contracted components accessible by an external user
 */
export async function getAccessibleComponentsForExternalUser(
    userId: string,
    clientId: string
): Promise<ComponentWithPermission[]> {
    try {
        const result = await pool.query(
            'SELECT * FROM get_external_user_components($1, $2)',
            [userId, clientId]
        );

        return result.rows;
    } catch (error) {
        console.error('Error fetching accessible components:', error);
        return [];
    }
}

/**
 * Check if an external user has a specific permission for a contracted component
 */
export async function checkExternalUserPermission(
    userId: string,
    clientId: string,
    componentId: string,
    requiredPermission: 'VER' | 'EDITAR'
): Promise<boolean> {
    try {
        const result = await pool.query(
            'SELECT check_external_user_permission($1, $2, $3, $4) as has_permission',
            [userId, clientId, componentId, requiredPermission]
        );

        return result.rows[0]?.has_permission || false;
    } catch (error) {
        console.error('Error checking permission:', error);
        return false;
    }
}

/**
 * Assign an external profile to a user for a specific client
 */
export async function assignExternalProfileToUser(
    userId: string,
    clientId: string,
    profileName: string
): Promise<{ success: boolean; error?: string }> {
    try {
        // First get the profile ID
        const profileResult = await pool.query(
            'SELECT id FROM external_profiles WHERE name = $1 AND active = true LIMIT 1',
            [profileName]
        );

        if (profileResult.rows.length === 0) {
            return {
                success: false,
                error: `Profile ${profileName} not found`,
            };
        }

        const profileId = profileResult.rows[0].id;

        // Then assign it to the user (upsert)
        await pool.query(`
            INSERT INTO user_external_profiles (user_id, client_id, external_profile_id, active)
            VALUES ($1, $2, $3, true)
            ON CONFLICT (user_id, client_id, external_profile_id)
            DO UPDATE SET active = true, assigned_at = NOW()
        `, [userId, clientId, profileId]);

        return { success: true };
    } catch (error: any) {
        return {
            success: false,
            error: error.message,
        };
    }
}

// =====================================================
// COMPONENT ASSIGNMENT FUNCTIONS
// =====================================================

/**
 * Get all users who can work with a specific component
 */
export async function getAgentsForComponent(
    componentId: string
): Promise<
    Array<{
        userId: string;
        userName: string;
        userEmail: string;
        profileName: string;
        permission: string;
    }>
> {
    try {
        const result = await pool.query(
            'SELECT * FROM get_agents_for_component($1)',
            [componentId]
        );

        return result.rows.map(row => ({
            userId: row.user_id,
            userName: row.user_name,
            userEmail: row.user_email,
            profileName: row.profile_name,
            permission: row.permission,
        }));
    } catch (error) {
        console.error('Error fetching agents:', error);
        return [];
    }
}

/**
 * Get all components for a client with their assigned agents
 */
export async function getClientComponentsWithAgents(
    clientId: string
): Promise<
    Array<{
        componentId: string;
        componentName: string;
        category: string;
        subcategory: string;
        agents: Array<{
            userId: string;
            userName: string;
            profileName: string;
            permission: string;
        }>;
    }>
> {
    try {
        const result = await pool.query(
            'SELECT * FROM get_client_components_with_agents($1)',
            [clientId]
        );

        return result.rows.map(row => ({
            componentId: row.component_id,
            componentName: row.component_name,
            category: row.category,
            subcategory: row.subcategory,
            agents: row.agents || [],
        }));
    } catch (error) {
        console.error('Error fetching client components:', error);
        return [];
    }
}

/**
 * Get all internal roles (profiles) required by a client's contracted components
 * It includes roles assigned directly to the components, roles assigned to their parents,
 * and roles specified in the parent_manager field.
 */
export async function getRequiredRolesForClient(clientId: string): Promise<InternalProfile[]> {
    try {
        const result = await pool.query(`
            WITH contracted_components AS (
                SELECT sc.id, sc.name, sc.subcategory, sc.priority, sc.parent_manager
                FROM client_contracted_services ccs
                JOIN service_components sc ON ccs.component_id = sc.id
                WHERE ccs.client_id = $1
            ),
            resolved_component_ids AS (
                -- 1. Direct components
                SELECT id FROM contracted_components
                UNION
                -- 2. Parents of contracted children
                SELECT p.id
                FROM contracted_components cc
                JOIN service_components p ON cc.subcategory = p.subcategory
                WHERE cc.priority != 0 AND p.priority = 0 AND p.active = true
            )
            SELECT DISTINCT ON (ip.id) ip.id, ip.name, ip.description
            FROM (
                -- Roles assigned via assignments table
                SELECT cia.internal_profile_id as profile_id
                FROM resolved_component_ids rci
                JOIN component_internal_assignments cia ON rci.id = cia.component_id
                WHERE cia.active = true
                
                UNION
                
                -- Roles from parent_manager field (from both child and parent)
                SELECT ip.id as profile_id
                FROM (
                  -- Managers from children
                  SELECT parent_manager FROM contracted_components WHERE parent_manager IS NOT NULL AND parent_manager != ''
                  UNION
                  -- Managers from parents
                  SELECT p.parent_manager
                  FROM contracted_components cc
                  JOIN service_components p ON cc.subcategory = p.subcategory
                  WHERE cc.priority != 0 AND p.priority = 0 AND p.active = true AND p.parent_manager IS NOT NULL AND p.parent_manager != ''
                ) managers
                JOIN internal_profiles ip ON TRIM(LOWER(managers.parent_manager)) = TRIM(LOWER(ip.name))
                WHERE ip.active = true
            ) as combined_roles
            JOIN internal_profiles ip ON combined_roles.profile_id = ip.id
            WHERE ip.active = true
            ORDER BY ip.id, ip.name
        `, [clientId]);

        return result.rows;
    } catch (error) {
        console.error('Error fetching required roles:', error);
        return [];
    }
}

/**
 * Get component statistics
 */
export async function getComponentStats() {
    try {
        const statsResult = await pool.query(`
            SELECT 
                (SELECT COUNT(*) FROM service_components) as total_components,
                (SELECT COUNT(*) FROM component_internal_assignments WHERE active = true) as internal_assignments,
                (SELECT COUNT(*) FROM component_external_assignments WHERE active = true) as external_assignments
        `);

        const stats = statsResult.rows[0];

        return {
            totalComponents: parseInt(stats.total_components) || 0,
            internalAssignments: parseInt(stats.internal_assignments) || 0,
            externalAssignments: parseInt(stats.external_assignments) || 0,
        };
    } catch (error) {
        console.error('Error fetching component stats:', error);
        return {
            totalComponents: 0,
            internalAssignments: 0,
            externalAssignments: 0,
        };
    }
}

// =====================================================
// PROFILE MANAGEMENT FUNCTIONS
// =====================================================

/**
 * Get all available internal profiles
 */
export async function getAllInternalProfiles(): Promise<InternalProfile[]> {
    try {
        const result = await pool.query(`
            SELECT id, name, description, active
            FROM internal_profiles
            WHERE active = true
            ORDER BY name
        `);

        return result.rows;
    } catch (error) {
        console.error('Error fetching internal profiles:', error);
        return [];
    }
}

/**
 * Get all available external profiles
 */
export async function getAllExternalProfiles(): Promise<ExternalProfile[]> {
    try {
        const result = await pool.query(`
            SELECT id, name, description, active
            FROM external_profiles
            WHERE active = true
            ORDER BY name
        `);

        return result.rows;
    } catch (error) {
        console.error('Error fetching external profiles:', error);
        return [];
    }
}

/**
 * Get all permission types
 */
export async function getAllPermissionTypes(): Promise<PermissionType[]> {
    try {
        const result = await pool.query(`
            SELECT id, code, name, description
            FROM permission_types
            WHERE active = true
            ORDER BY code
        `);

        return result.rows;
    } catch (error) {
        console.error('Error fetching permission types:', error);
        return [];
    }
}
