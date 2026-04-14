import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { componentNames = [], clientId } = body

    if (!Array.isArray(componentNames) || componentNames.length === 0) {
      console.log('[Roles] No component names provided')
      return NextResponse.json({ roles: [] })
    }

    console.log('[Roles] Looking for roles for components:', componentNames)

    // Get component details including hierarchy info
    const { data: components, error: componentError } = await supabase
      .from('service_components')
      .select('id, priority, subcategory, parent_manager')
      .in('name', componentNames)

    if (componentError || !components || components.length === 0) {
      console.log('[Roles] Components not found:', componentError)
      return NextResponse.json({ roles: [] })
    }

    // Capture explicit parent managers from selected components
    const parentManagers = [...new Set(components.map((c: any) => c.parent_manager).filter(Boolean))]

    // Resolve component IDs to check for roles
    // Logic: ALWAYS include the component itself. Also include its Parent (Priority 0) in the same subcategory if it's a child.
    const resolvedComponentIds = new Set<string>()
    const subcatsToResolve = new Set<string>()

    components.forEach((c: any) => {
      // Include the component itself
      resolvedComponentIds.add(c.id)

      // If it's a child, we also want to capture its parent's roles
      if (c.priority !== 0 && c.subcategory) {
        subcatsToResolve.add(c.subcategory)
      }
    })

    // Fetch parents for the identified subcategories to include their roles and managers
    if (subcatsToResolve.size > 0) {
      const { data: parents } = await supabase
        .from('service_components')
        .select('id, subcategory, parent_manager')
        .in('subcategory', Array.from(subcatsToResolve))
        .eq('priority', 0)
        .eq('active', true)

      if (parents) {
        parents.forEach((p: any) => {
          resolvedComponentIds.add(p.id)
          if (p.parent_manager) parentManagers.push(p.parent_manager)
        })
        console.log('[Roles] Resolved parents for subcategories:', parents.map((p: any) => p.subcategory))
      }
    }

    const componentIds = Array.from(resolvedComponentIds)
    console.log('[Roles] Final resolved component IDs:', componentIds)

    // Get roles from component_internal_assignments for these components
    const { data: assignments, error: assignmentError } = await supabase
      .from('component_internal_assignments')
      .select('internal_profile_id')
      .in('component_id', componentIds)
      .eq('active', true)

    if (assignmentError || !assignments) {
      console.error('[Roles] Error fetching assignments:', assignmentError)
      return NextResponse.json({ roles: [] })
    }

    const roleIds = [...new Set(assignments.map((a: any) => a.internal_profile_id))]
    console.log('[Roles] Found role IDs from assignments:', roleIds)

    // Build the query for roles - Fetch all active roles and filter in memory for precision & case-insensitivity
    const { data: allActiveRoles, error: rolesError } = await supabase
      .from('internal_profiles')
      .select('id, name, description')
      .eq('active', true)
      .order('name', { ascending: true })

    if (rolesError || !allActiveRoles) {
      console.error('[Roles] Error fetching role details:', rolesError)
      return NextResponse.json({ roles: [] })
    }

    const uniqueManagersNormalized = [...new Set(parentManagers.map(m => String(m).trim().toLowerCase()))]

    const roles = allActiveRoles
      .map(role => {
        const isExplicitlyAssigned = (roleIds as string[]).includes(role.id)
        const isParentManager = uniqueManagersNormalized.includes(String(role.name).trim().toLowerCase())

        if (!isExplicitlyAssigned && !isParentManager) return null

        return {
          ...role,
          roleType: isParentManager ? 'manager' : 'associated'
        }
      })
      .filter(Boolean)

    if (roles.length === 0) {
      console.warn('[Roles] No roles identified')
      return NextResponse.json({ roles: [] })
    }

    console.log(`[Roles] Found ${roles.length} roles for the selected components`)
    let rolesToReturn = roles

    // For each role, get the available agents
    const rolesWithAgents = await Promise.all(
      rolesToReturn.map(async (role: any) => {
        const { data: usersByRole } = await supabase
          .from('user_internal_profiles')
          .select(`
            user_id,
            users (id, name, email)
          `)
          .eq('internal_profile_id', role.id)
          .eq('active', true)

        const agents = (usersByRole || [])
          .map(u => u.users)
          .filter(Boolean)

        return {
          id: role.id,
          name: role.name,
          description: role.description,
          roleType: role.roleType,
          agents: agents
        }
      })
    )

    console.log('[Roles] Returning roles:', rolesWithAgents.length, rolesWithAgents.map((r: any) => r.name))
    return NextResponse.json({ roles: rolesWithAgents })
  } catch (err: any) {
    console.error('[Roles] Error:', err.message)
    return NextResponse.json(
      { error: 'Error al calcular roles requeridos', debug: err.message },
      { status: 500 }
    )
  }
}
