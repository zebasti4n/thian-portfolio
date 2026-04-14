import { NextRequest, NextResponse } from 'next/server'
import { pool } from '@/lib/server/db'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const category = searchParams.get('category')
    const subcategory = searchParams.get('subcategory')

    if (category) {
      // 1. Buscar "Gestor" asignado al componente (Rol principal + herencia)
      const { rows: roleBasedAgents } = await pool.query(
        `
        WITH component_info AS (
          SELECT id, priority, subcategory, parent_manager
          FROM service_components
          WHERE TRIM(LOWER(name)) = TRIM(LOWER($1))
          LIMIT 1
        ),
        resolved_components AS (
          SELECT id, parent_manager FROM component_info
          UNION ALL
          SELECT sc.id, sc.parent_manager
          FROM service_components sc
          JOIN component_info ci ON sc.subcategory = ci.subcategory
          WHERE sc.priority = 0 AND ci.priority != 0 AND sc.active = true
        ),
        all_potential_roles AS (
          -- Roles por asignación explícita
          SELECT cia.internal_profile_id as profile_id, 2 as priority_score
          FROM resolved_components rc
          JOIN component_internal_assignments cia ON rc.id = cia.component_id
          WHERE cia.active = true
          UNION ALL
          -- Roles definidos en parent_manager name
          SELECT ip.id as profile_id, 1 as priority_score
          FROM resolved_components rc
          JOIN internal_profiles ip ON TRIM(LOWER(ip.name)) = TRIM(LOWER(rc.parent_manager))
          WHERE ip.active = true
        )
        SELECT u.id AS user_id, u.name AS agent_name, u.email
        FROM all_potential_roles apr
        JOIN user_internal_profiles uip ON apr.profile_id = uip.internal_profile_id
        JOIN users u ON uip.user_id = u.id
        WHERE uip.active = true AND u.is_active = true
        ORDER BY apr.priority_score ASC, RANDOM()
        LIMIT 1;
        `,
        [category.trim()]
      )

      let suggestedAgent = roleBasedAgents[0]

      if (!suggestedAgent) {
        // 2. Fallback: agent_assignments
        const { rows: assigned } = await pool.query(
          `SELECT u.id AS user_id, u.name AS agent_name, u.email
           FROM agent_assignments aa
           JOIN users u ON aa.agent_id = u.id
           WHERE TRIM(LOWER(aa.category)) = TRIM(LOWER($1))
             AND (TRIM(LOWER(aa.subcategory)) = TRIM(LOWER($2)) OR aa.subcategory IS NULL OR aa.subcategory = '')
           ORDER BY (CASE WHEN TRIM(LOWER(aa.subcategory)) = TRIM(LOWER($2)) THEN 0 ELSE 1 END) ASC
           LIMIT 1;`,
          [category.trim(), subcategory?.trim() || '']
        )
        if (assigned.length > 0) suggestedAgent = assigned[0]
      }

      return NextResponse.json({ agents: suggestedAgent ? [suggestedAgent] : [] }, { status: 200 })
    }

    // Default: return all agents
    const { rows } = await pool.query(`
      SELECT 
        u.id AS user_id,
        u.name AS agent_name,
        u.email,
        u.user_type
      FROM users u
      WHERE LOWER(u.user_type) IN ('administrador', 'agente')
      ORDER BY u.user_type, u.name;
    `)

    return NextResponse.json({ agents: rows }, { status: 200 })
  } catch (error: any) {
    console.error('❌ Error fetching agents:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
