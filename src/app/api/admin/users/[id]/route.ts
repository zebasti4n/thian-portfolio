export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { authorizeMenuAccess } from '@/lib/server/dashboard-menu-permissions'

export async function PUT(
  request: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  const params = await props.params
  const auth = await authorizeMenuAccess({
    menuKeys: ['user_mgmt', 'module_admin'],
    required: 'EDITAR',
  })
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status })
  }

  const id = params.id
  if (!id) {
    return NextResponse.json({ error: 'ID requerido' }, { status: 400 })
  }

  try {
    const body = await request.json()

    const name = String(body?.name || '').trim()
    const email = String(body?.email || '').trim().toLowerCase()
    const role = String(body?.role || '').trim()
    const status = String(body?.status || '').trim().toLowerCase()
    const companyName = String(body?.company || '').trim()
    const phone = String(body?.phone || '').trim()

    if (!name || !email || !role || !companyName) {
      return NextResponse.json(
        { error: 'Nombre, correo, rol y empresa son obligatorios.' },
        { status: 400 }
      )
    }

    const { data: company } = await supabaseAdmin
      .from('companies')
      .select('id')
      .ilike('name', companyName)
      .maybeSingle()

    if (!company?.id) {
      return NextResponse.json(
        { error: 'Empresa no encontrada' },
        { status: 400 }
      )
    }

    const { data: updatedUser, error } = await supabaseAdmin
      .from('users')
      .update({
        name,
        email,
        phone,
        user_type: role,
        company_id: company.id,
        is_active: status === 'activo',
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single()

    if (error || !updatedUser) {
      return NextResponse.json(
        { error: 'Error actualizando usuario' },
        { status: 500 }
      )
    }

    // Update Roles
    const roles = body?.roles || []
    // 1. Delete existing roles (only internal)
    await supabaseAdmin.from('user_internal_profiles').delete().eq('user_id', id)

    // 2. Insert new roles if any
    if (roles.length > 0) {
      const internalProfileInserts: any[] = []

      for (const r of roles) {
        const roleId = typeof r === 'string' ? r : (r.id || null)
        internalProfileInserts.push({ user_id: id, internal_profile_id: roleId, active: true })
      }

      if (internalProfileInserts.length > 0) {
        await supabaseAdmin.from('user_internal_profiles').insert(internalProfileInserts)
      }
    }

    try {
      const { data: authUser } =
        await supabaseAdmin.auth.admin.getUserById(id)

      const currentMeta = authUser?.user?.user_metadata || {}

      await supabaseAdmin.auth.admin.updateUserById(id, {
        email,
        user_metadata: {
          ...currentMeta,
          role,
          company_id: company.id,
        },
      })

      await supabaseAdmin.auth.admin.signOut(id)
    } catch (e) {
      console.warn('⚠️ Auth sync warning:', e)
    }

    return NextResponse.json({
      message: 'Usuario actualizado correctamente.',
      forceLogout: true,
    })
  } catch (err) {
    console.error('💥 PUT error:', err)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  _request: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  const params = await props.params
  const auth = await authorizeMenuAccess({
    menuKeys: ['user_mgmt', 'module_admin'],
    required: 'EDITAR',
  })
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status })
  }

  const id = params.id
  if (!id) {
    return NextResponse.json({ error: 'ID requerido' }, { status: 400 })
  }

  try {
    const { error: authErr } =
      await supabaseAdmin.auth.admin.deleteUser(id)

    if (authErr && authErr.code !== 'user_not_found') {
      return NextResponse.json(
        { error: 'Error eliminando usuario (auth)' },
        { status: 500 }
      )
    }

    const { error: dbErr } = await supabaseAdmin
      .from('users')
      .delete()
      .eq('id', id)

    if (dbErr) {
      return NextResponse.json(
        { error: 'Error eliminando usuario (db)' },
        { status: 500 }
      )
    }

    return NextResponse.json({ message: 'Usuario eliminado correctamente.' })
  } catch (err) {
    console.error('💥 DELETE error:', err)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}
