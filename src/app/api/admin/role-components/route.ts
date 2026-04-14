import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { getUserFromRequest } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

async function checkAdmin(request: NextRequest) {
    const user = await getUserFromRequest()
    const meta = (user?.user_metadata || {}) as any
    const roleRaw = String(meta.role || meta.user_type || meta.userType || meta.rol || user?.role || '').toLowerCase()
    const adminRoles = ['admin', 'administrador', 'super_admin', 'agency_admin', 'company_admin']
    return adminRoles.includes(roleRaw)
}

// GET: Fetch all internal_profiles (roles) with their assigned components
export async function GET(request: NextRequest) {
    if (!await checkAdmin(request)) {
        return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    try {
        // Get all internal profiles (roles)
        const { data: roles, error: rolesError } = await supabase
            .from('internal_profiles')
            .select('id, name, description, active')
            .order('name', { ascending: true })

        if (rolesError) throw rolesError

        // Get all service components
        const { data: components, error: componentsError } = await supabase
            .from('service_components')
            .select('id, name, function_area, category, subcategory, active, priority, category_priority, subcategory_priority')
            .eq('active', true)
            .order('function_area', { ascending: true })
            .order('category_priority', { ascending: true })
            .order('category', { ascending: true })
            .order('subcategory_priority', { ascending: true })
            .order('subcategory', { ascending: true })
            .order('priority', { ascending: true })
            .order('name', { ascending: true })

        if (componentsError) throw componentsError

        // Get all assignments
        const { data: assignments, error: assignmentsError } = await supabase
            .from('component_internal_assignments')
            .select('id, component_id, internal_profile_id, active, priority')

        if (assignmentsError) throw assignmentsError

        // Build role-component map and priorities
        const roleComponentMap: Record<string, string[]> = {}
        const rolePriorities: Record<string, Record<string, number>> = {}

        if (assignments) {
            assignments.forEach((a: any) => {
                if (!roleComponentMap[a.internal_profile_id]) {
                    roleComponentMap[a.internal_profile_id] = []
                    rolePriorities[a.internal_profile_id] = {}
                }
                if (a.active) {
                    roleComponentMap[a.internal_profile_id].push(a.component_id)
                    rolePriorities[a.internal_profile_id][a.component_id] = a.priority || 0
                }
            })
        }

        // Group components by function_area
        const componentsByFunction: Record<string, any[]> = {}
        if (components) {
            components.forEach((c: any) => {
                const funcArea = c.function_area || 'SIN CLASIFICAR'
                if (!componentsByFunction[funcArea]) {
                    componentsByFunction[funcArea] = []
                }
                componentsByFunction[funcArea].push(c)
            })
        }

        return NextResponse.json({
            success: true,
            roles: roles || [],
            components: components || [],
            componentsByFunction,
            assignments: roleComponentMap,
            priorities: rolePriorities
        })
    } catch (err: any) {
        console.error('[RoleComponents] GET Error:', err)
        return NextResponse.json({ success: false, error: err.message }, { status: 500 })
    }
}

// POST: Create a new internal profile (role)
export async function POST(request: NextRequest) {
    if (!await checkAdmin(request)) {
        return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    try {
        const body = await request.json()
        const { name, description, componentIds, assignments } = body

        if (!name || !name.trim()) {
            return NextResponse.json({ error: 'El nombre es requerido' }, { status: 400 })
        }

        // Create the role
        const { data: newRole, error: roleError } = await supabase
            .from('internal_profiles')
            .insert([{
                name: name.trim().toUpperCase(),
                description: description || null,
                active: true
            }])
            .select()

        if (roleError) throw roleError
        if (!newRole || newRole.length === 0) throw new Error('No se pudo crear el rol')

        const roleId = newRole[0].id

        // If components were provided, create assignments
        // Support both old componentIds (string[]) and new assignments ({id, priority}[])
        const compsToAssign = assignments || (componentIds ? componentIds.map((id: string) => ({ id, priority: 0 })) : [])

        if (compsToAssign.length > 0) {
            // Get default permission type ID
            const { data: permType } = await supabase
                .from('permission_types')
                .select('id')
                .limit(1)
                .single()

            const permissionTypeId = permType?.id

            if (permissionTypeId) {
                const assignmentsToInsert = compsToAssign.map((comp: any) => ({
                    component_id: comp.id,
                    internal_profile_id: roleId,
                    active: true,
                    permission_type_id: permissionTypeId,
                    priority: comp.priority || 0
                }))

                const { error: assignError } = await supabase
                    .from('component_internal_assignments')
                    .insert(assignmentsToInsert)

                if (assignError) {
                    console.error('[RoleComponents] Assignment error:', assignError)
                }
            }
        }

        return NextResponse.json({ success: true, role: newRole[0] })
    } catch (err: any) {
        console.error('[RoleComponents] POST Error:', err)
        return NextResponse.json({ success: false, error: err.message }, { status: 500 })
    }
}

// PUT: Update role or its component assignments
export async function PUT(request: NextRequest) {
    if (!await checkAdmin(request)) {
        return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    try {
        const body = await request.json()
        const { roleId, name, description, active, componentIds, assignments, componentId, roleIds } = body

        // --- NEW: UPDATE ROLES FOR A SINGLE COMPONENT ---
        if (componentId && roleIds) {
            // Remove this component from all roles NOT in the roleIds list
            // (Only for roles that already had it, but easier to just clear and re-add for all relevant roles)

            // Actually, we can just delete all assignments for this component
            await supabase
                .from('component_internal_assignments')
                .delete()
                .eq('component_id', componentId)

            if (roleIds.length > 0) {
                // Get default permission type ID
                const { data: permType } = await supabase
                    .from('permission_types')
                    .select('id')
                    .limit(1)
                    .single()

                const permissionTypeId = permType?.id

                if (permissionTypeId) {
                    const assignmentsToInsert = roleIds.map((rid: string) => ({
                        component_id: componentId,
                        internal_profile_id: rid,
                        active: true,
                        permission_type_id: permissionTypeId,
                        priority: 0
                    }))

                    const { error } = await supabase
                        .from('component_internal_assignments')
                        .insert(assignmentsToInsert)

                    if (error) throw error
                }
            }
            return NextResponse.json({ success: true })
        }
        // --- END NEW ---

        if (!roleId) {
            return NextResponse.json({ error: 'ID de rol es requerido' }, { status: 400 })
        }

        // Update role details if provided
        if (name !== undefined || description !== undefined || active !== undefined) {
            const updates: any = {}
            if (name !== undefined) updates.name = name.trim().toUpperCase()
            if (description !== undefined) updates.description = description
            if (active !== undefined) updates.active = active

            const { error: updateError } = await supabase
                .from('internal_profiles')
                .update(updates)
                .eq('id', roleId)

            if (updateError) throw updateError
        }

        // Update component assignments if provided
        const hasAssignmentsUpdate = (assignments !== undefined) || (componentIds !== undefined)

        if (hasAssignmentsUpdate) {
            // Normalize inputs to { id, priority }
            const compsToAssign = assignments || (componentIds ? componentIds.map((id: string) => ({ id, priority: 0 })) : [])

            // --- GLOBAL PRIORITIES UPDATE ---
            // Update individual component priorities
            if (body.globalPriorities && Array.isArray(body.globalPriorities)) {
                for (const item of body.globalPriorities) {
                    if (item.id && item.priority !== undefined) {
                        await supabase
                            .from('service_components')
                            .update({ priority: item.priority })
                            .eq('id', item.id)
                    }
                }
            }

            // Update category priorities (match by name)
            if (body.categoryPriorities && Array.isArray(body.categoryPriorities)) {
                for (const item of body.categoryPriorities) {
                    if (item.name && item.priority !== undefined) {
                        await supabase
                            .from('service_components')
                            .update({ category_priority: item.priority })
                            .eq('category', item.name)
                    }
                }
            }

            // Update subcategory priorities (match by name)
            if (body.subcategoryPriorities && Array.isArray(body.subcategoryPriorities)) {
                for (const item of body.subcategoryPriorities) {
                    if (item.name && item.priority !== undefined) {
                        await supabase
                            .from('service_components')
                            .update({ subcategory_priority: item.priority })
                            .eq('subcategory', item.name)
                    }
                }
            }
            // --- END GLOBAL PRIORITIES UPDATE ---

            // First, deactivate all existing assignments for this role (or delete to reset)
            await supabase
                .from('component_internal_assignments')
                .delete()
                .eq('internal_profile_id', roleId)

            // Then create new assignments
            if (compsToAssign.length > 0) {
                // Get default permission type ID
                const { data: permType } = await supabase
                    .from('permission_types')
                    .select('id')
                    .limit(1)
                    .single()

                const permissionTypeId = permType?.id

                if (permissionTypeId) {
                    const assignmentsToInsert = compsToAssign.map((comp: any) => ({
                        component_id: comp.id,
                        internal_profile_id: roleId,
                        active: true,
                        permission_type_id: permissionTypeId,
                        priority: comp.priority || 0
                    }))

                    const { error: assignError } = await supabase
                        .from('component_internal_assignments')
                        .insert(assignmentsToInsert)

                    if (assignError) {
                        console.error('[RoleComponents] Assignment update error:', assignError)
                    }
                } else {
                    console.error('[RoleComponents] No permission_type_id found for assignments.')
                }
            }
        }

        return NextResponse.json({ success: true })
    } catch (err: any) {
        console.error('[RoleComponents] PUT Error:', err)
        return NextResponse.json({ success: false, error: err.message }, { status: 500 })
    }
}

// DELETE: Delete a role and its assignments
export async function DELETE(request: NextRequest) {
    if (!await checkAdmin(request)) {
        return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    try {
        const { searchParams } = new URL(request.url)
        const roleId = searchParams.get('roleId')

        if (!roleId) {
            return NextResponse.json({ error: 'ID de rol es requerido' }, { status: 400 })
        }

        // Delete assignments first
        await supabase
            .from('component_internal_assignments')
            .delete()
            .eq('internal_profile_id', roleId)

        // Delete the role
        const { error } = await supabase
            .from('internal_profiles')
            .delete()
            .eq('id', roleId)

        if (error) throw error

        return NextResponse.json({ success: true })
    } catch (err: any) {
        console.error('[RoleComponents] DELETE Error:', err)
        return NextResponse.json({ success: false, error: err.message }, { status: 500 })
    }
}
