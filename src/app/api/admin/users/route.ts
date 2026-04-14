export const runtime = 'nodejs'
import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { getUserFromRequest } from '@/lib/supabase/server'
import { authorizeMenuAccess } from '@/lib/server/dashboard-menu-permissions'
import { pool } from '@/lib/server/db'

type RoleNorm = 'admin' | 'agent' | 'client'

type AuthUserCtx = {
  userId: string
  email: string | null
  name: string
  roleRaw: string
  role: RoleNorm
  isAdmin: boolean
  isAgent: boolean
  isClient: boolean
  companyId: string | null
  canSeeAllCompanies: boolean
}

type AuthCheckResult =
  | { authorized: true; user: AuthUserCtx }
  | { authorized: false; error: string }

function normalizeRole(raw?: string): RoleNorm {
  const r = String(raw || '').toLowerCase().trim()
  const adminRoles = ['admin', 'administrador', 'super_admin', 'agency_admin', 'company_admin']
  const agentRoles = ['agente', 'agent']
  const clientRoles = ['cliente', 'client', 'customer', 'usuario', 'user']

  if (adminRoles.includes(r)) return 'admin'
  if (agentRoles.includes(r)) return 'agent'
  if (clientRoles.includes(r)) return 'client'
  return 'client'
}

async function checkUserPermissions(): Promise<AuthCheckResult> {
  const supaUser = await getUserFromRequest()
  if (!supaUser) {
    return { authorized: false, error: 'No autorizado' }
  }

  const meta = (supaUser.user_metadata || {}) as any
  const roleRawFromMeta = String(
    meta.role ||
    meta.user_type ||
    meta.userType ||
    meta.rol ||
    ''
  ).toLowerCase()

  const { data: dbUser, error: dbErr } = await supabaseAdmin
    .from('users')
    .select('id, email, name, user_type, company_id, is_active')
    .eq('id', supaUser.id)
    .single()

  if (dbErr || !dbUser) {
    return { authorized: false, error: 'Usuario no encontrado en base de datos' }
  }

  if (!dbUser.is_active) {
    return { authorized: false, error: 'Usuario inactivo' }
  }

  if (!dbUser.company_id) {
    return { authorized: false, error: 'Usuario sin empresa asignada' }
  }

  let role = normalizeRole(dbUser.user_type)

  if (role === 'client') {
    const metaRole = normalizeRole(roleRawFromMeta)
    if (metaRole === 'admin') {
      role = 'admin'
    }
  }

  const isAdmin = role === 'admin'
  const isAgent = role === 'agent'
  const isClient = role === 'client'

  if (!isAdmin && !isAgent && !isClient) {
    return { authorized: false, error: 'Rol no autorizado' }
  }

  const canSeeAllCompanies =
    isAdmin && dbUser.company_id === 'company_mt_agencia'

  const user: AuthUserCtx = {
    userId: dbUser.id,
    email: dbUser.email,
    name:
      String(dbUser.name || '').trim() ||
      (dbUser.email ? dbUser.email.split('@')[0] : 'Usuario'),
    roleRaw: dbUser.user_type,
    role,
    isAdmin,
    isAgent,
    isClient,
    companyId: dbUser.company_id,
    canSeeAllCompanies,
  }

  return { authorized: true, user }
}

function generateTempPassword(length = 10) {
  const chars =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%&*'
  return Array.from({ length }, () =>
    chars.charAt(Math.floor(Math.random() * chars.length))
  ).join('')
}

export async function GET(_request: NextRequest) {
  const auth = await checkUserPermissions()
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: 401 })
  }

  if (!auth.user.isAdmin && !auth.user.isClient) {
    const menuAuth = await authorizeMenuAccess({
      menuKeys: ['user_mgmt', 'module_admin'],
      required: 'VER',
    })
    if (!menuAuth.authorized) {
      return NextResponse.json({ error: menuAuth.error }, { status: menuAuth.status })
    }
  }

  const user = auth.user

  try {
    if (user.isClient && !user.isAdmin) {
      const { data, error } = await supabaseAdmin
        .from('users')
        .select('id, name, email, user_type, is_active, created_at, company_id')
        .eq('id', user.userId)
        .single()

      if (error || !data) {
        return NextResponse.json({ error: 'Usuario no encontrado' }, { status: 404 })
      }

      return NextResponse.json({ profile: data }, { status: 200 })
    }

    const { data, error } = await supabaseAdmin
      .from('users')
      .select(
        `
        id,
        name,
        email,
        phone,
        user_type,
        is_active,
        created_at,
        company_id,
        avatar_url,
        companies(name),
        user_internal_profiles(internal_profiles(id, name))
      `
      )
      .order('name', { ascending: true })

    if (error) throw error

    const userIds = (data || []).map((u: any) => u.id).filter(Boolean)
    const authLoginMap = new Map<string, string | null>()

    if (userIds.length > 0) {
      const { rows: authRows } = await pool.query(
        `
        SELECT id::text, last_sign_in_at
        FROM auth.users
        WHERE id = ANY($1::uuid[])
        `,
        [userIds]
      )

      for (const authUser of authRows) {
        authLoginMap.set(authUser.id, authUser.last_sign_in_at || null)
      }
    }

    const users = (data || []).map((u: any) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone || '—',
      role: u.user_type,
      company: u.companies?.name || '—',
      status: u.is_active ? 'activo' : 'inactivo',
      lastLogin: authLoginMap.get(u.id) || null,
      hasEntered: !!authLoginMap.get(u.id),
      createdAt: u.created_at,
      companyId: u.company_id,
      avatarUrl: u.avatar_url,
      roles: [
        ...(u.user_internal_profiles || [])
          .filter((uip: any) => uip.internal_profiles) // Ensure it's not null
          .map((uip: any) => ({ ...uip.internal_profiles, type: 'internal' }))
      ]
    }))

    return NextResponse.json({ users }, { status: 200 })
  } catch (err: any) {
    console.error('💥 Error en GET /users:', err)
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 })
  }
}

export async function POST(_request: NextRequest) {
  const auth = await checkUserPermissions()
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: 401 })
  }

  if (!auth.user.isAdmin) {
    const menuAuth = await authorizeMenuAccess({
      menuKeys: ['user_mgmt', 'module_admin'],
      required: 'EDITAR',
    })
    if (!menuAuth.authorized) {
      return NextResponse.json({ error: menuAuth.error }, { status: menuAuth.status })
    }
  }

  try {
    const body = await _request.json()
    let { name, email, role, company, password, phone } = body || {}

    name = String(name || '').trim()
    email = String(email || '').trim().toLowerCase()
    role = String(role || '').trim()
    company = String(company || '').trim()
    password = String(password || '').trim()

    if (!name || !email || !role) {
      return NextResponse.json(
        { error: 'Nombre, correo y rol son obligatorios.' },
        { status: 400 }
      )
    }

    if (!password) password = generateTempPassword()

    const { data: existingUser, error: existsErr } = await supabaseAdmin
      .from('users')
      .select('id')
      .eq('email', email)
      .maybeSingle()

    if (existsErr) throw existsErr
    if (existingUser) {
      return NextResponse.json(
        { error: 'Ya existe un usuario con ese correo.' },
        { status: 400 }
      )
    }

    let companyId: string | null = null
    if (company) {
      const { data: existingCompany, error: compErr } = await supabaseAdmin
        .from('companies')
        .select('id')
        .ilike('name', company)
        .maybeSingle()

      if (compErr) throw compErr

      if (existingCompany?.id) {
        companyId = existingCompany.id
      } else {
        const newId = `company_${company.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`.slice(0, 60)

        const { data: newCompany, error: insCompErr } = await supabaseAdmin
          .from('companies')
          .insert([{ id: newId, name: company }])
          .select('id')
          .single()

        if (insCompErr) throw insCompErr
        companyId = newCompany.id
      }
    }

    const { data: created, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { name, role, company_id: companyId },
    })

    if (authError) throw authError
    const authUserId = created.user?.id
    if (!authUserId) throw new Error('No se pudo crear el usuario en Auth.')

    const { data: userRecord, error: insertError } = await supabaseAdmin
      .from('users')
      .insert([
        {
          id: authUserId,
          name,
          email,
          phone,
          user_type: role,
          company_id: companyId,
          is_active: true,
          created_at: new Date().toISOString(),
        },
      ])
      .select()
      .single()

    if (insertError) throw insertError

    // Insert Roles if any
    const roles = body?.roles || []
    if (roles.length > 0) {
      const internalProfileInserts: any[] = []

      for (const r of roles) {
        const roleId = typeof r === 'string' ? r : r.id
        internalProfileInserts.push({ user_id: authUserId, internal_profile_id: roleId, active: true })
      }

      if (internalProfileInserts.length > 0) {
        const { error: iErr } = await supabaseAdmin.from('user_internal_profiles').insert(internalProfileInserts)
        if (iErr) console.error('⚠️ Error inserting user internal profiles:', iErr)
      }
    }

    try {
      await fetch('https://n8n.mt-agencia.com/webhook/usuario-creado', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          email,
          temporaryPassword: password,
          role,
        }),
      })
      console.log(`📩 Webhook enviado a n8n para ${email}`)
    } catch (err) {
      console.warn('⚠️ Error notificando a n8n:', err)
    }

    return NextResponse.json(
      {
        message: 'Usuario creado con éxito',
        user: {
          id: userRecord.id,
          name: userRecord.name,
          email: userRecord.email,
          role: userRecord.user_type,
          companyId,
        },
      },
      { status: 201 }
    )
  } catch (err: any) {
    console.error('💥 Error en POST /users:', err)
    return NextResponse.json({ error: 'Error interno del servidor.' }, { status: 500 })
  }
}
