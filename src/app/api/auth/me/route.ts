// src/app/api/auth/me/route.ts
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const revalidate = 0

import { NextRequest, NextResponse } from 'next/server'
import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { pool } from '@/lib/server/db'

type CookieToSet = {
  name: string
  value: string
  options: CookieOptions
}

function normalizarRol(raw?: string) {
  const r = (raw || '').toLowerCase().trim()
  const adminRoles = ['admin', 'administrador', 'super_admin', 'agency_admin', 'company_admin']
  if (adminRoles.includes(r)) return 'administrador'
  if (['agente', 'agent'].includes(r)) return 'agente'
  return 'cliente'
}

/**
 * Debug SOLO cuando tú lo pides:
 * - /api/auth/me?debug=1
 * - header: x-auth-debug: 1
 */
function isDebug(req: NextRequest) {
  return (
    req.nextUrl.searchParams.get('debug') === '1' ||
    req.headers.get('x-auth-debug') === '1'
  )
}

/**
 * ✅ En producción cross-site SIEMPRE:
 * SameSite=None + Secure=true
 */
function cookieSecurity(req: NextRequest) {
  const isProd = process.env.NODE_ENV === 'production'
  const xfProto = (req.headers.get('x-forwarded-proto') || '').toLowerCase()

  const secure = isProd ? true : xfProto === 'https'
  const sameSite = (isProd ? 'none' : 'lax') as 'none' | 'lax'

  return { secure, sameSite }
}

function applyCors(req: NextRequest, res: NextResponse) {
  const origin = req.headers.get('origin')
  if (!origin) return

  res.headers.set('Access-Control-Allow-Origin', origin)
  res.headers.set('Access-Control-Allow-Credentials', 'true')
  res.headers.set(
    'Access-Control-Allow-Headers',
    'content-type, authorization, x-auth-debug'
  )
  res.headers.set('Access-Control-Allow-Methods', 'GET,OPTIONS')
  res.headers.set('Vary', 'Origin')
}

function applyNoStore(res: NextResponse) {
  res.headers.set(
    'Cache-Control',
    'no-store, no-cache, must-revalidate, proxy-revalidate'
  )
  res.headers.set('Pragma', 'no-cache')
  res.headers.set('Expires', '0')
}

function expireCookie(
  res: NextResponse,
  name: string,
  secure: boolean,
  sameSite: 'none' | 'lax',
  domain?: string
) {
  res.cookies.set({
    name,
    value: '',
    path: '/',
    secure,
    sameSite,
    expires: new Date(0),
    maxAge: 0,
    ...(domain ? { domain } : {}),
  })
}

const SUPABASE_PROJECT_ID =
  process.env.NEXT_PUBLIC_SUPABASE_URL!
    .replace('https://', '')
    .split('.')[0]

function isCurrentProjectSbCookie(name: string) {
  return name.startsWith(`sb-${SUPABASE_PROJECT_ID}-`)
}

export async function OPTIONS(req: NextRequest) {
  const res = new NextResponse(null, { status: 204 })
  applyCors(req, res)
  applyNoStore(res)
  return res
}

export async function GET(req: NextRequest) {
  const pendingCookies: CookieToSet[] = []
  const { secure, sameSite } = cookieSecurity(req)
  const debug = isDebug(req)
  const ROOT_DOMAIN = process.env.NEXT_PUBLIC_COOKIE_DOMAIN || ''

  // ✅ detecta cookies sb-* ajenas (otros ambientes/proyectos)
  const sbInAll = req.cookies.getAll().filter(c => c.name.startsWith('sb-'))
  const sbForeign = sbInAll.filter(c => !isCurrentProjectSbCookie(c.name))

  try {
    if (debug) {
      const sbIn = sbInAll.map(c => ({ name: c.name, len: c.value?.length ?? 0 }))

      console.log('[ME DEBUG] host:', req.headers.get('host'))
      console.log('[ME DEBUG] x-forwarded-proto:', req.headers.get('x-forwarded-proto'))
      console.log('[ME DEBUG] origin:', req.headers.get('origin'))
      console.log('[ME DEBUG] cookie header len:', (req.headers.get('cookie') || '').length)
      console.log('[ME DEBUG] sb cookies IN:', sbIn)
      console.log('[ME DEBUG] cookie policy:', { secure, sameSite })
      console.log('[ME DEBUG] foreign sb cookies:', sbForeign.map(c => c.name))
    }

    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookieEncoding: 'raw',
        cookies: {
          // ✅ solo cookies del proyecto actual al adapter
          getAll() {
            return req.cookies.getAll().filter(c => isCurrentProjectSbCookie(c.name))
          },
          setAll(cookies) {
            for (const c of cookies) pendingCookies.push(c)
          },
        },
      }
    )

    /**
     * 🔥 CLAVE:
     * getUser() valida el token con el servidor de Supabase (más seguro).
     * También gatilla refresh si el access token expiró.
     */
    const { data: userData, error: userError } =
      await supabase.auth.getUser()

    if (debug) {
      const sbOut = pendingCookies
        .filter(c => c.name.startsWith('sb-'))
        .map(c => ({ name: c.name, len: c.value?.length ?? 0 }))

      console.log('[ME DEBUG] getUser error:', userError?.message || null)
      console.log('[ME DEBUG] user id:', userData?.user?.id || null)
      console.log('[ME DEBUG] sb cookies OUT:', sbOut)
    }

    // helper para crear respuesta + aplicar cookies siempre
    const finalize = (res: NextResponse) => {
      applyCors(req, res)
      applyNoStore(res)

      // ✅ AUTO-CLEAN: borra cookies sb-* ajenas
      for (const c of sbForeign) {
        expireCookie(res, c.name, secure, sameSite)
        if (ROOT_DOMAIN) expireCookie(res, c.name, secure, sameSite, ROOT_DOMAIN)
      }

      // ✅ aplica cookies que Supabase rotó/refrescó
      for (const c of pendingCookies) {
        res.cookies.set({
          name: c.name,
          value: c.value,
          ...c.options,
          path: '/',
          secure,
          sameSite,
        })
      }
      return res
    }

    const user = userData?.user

    if (userError || !user) {
      return finalize(
        NextResponse.json(
          { success: false, error: 'Unauthorized' },
          { status: 401 }
        )
      )
    }

    // ✅ lookup DB
    // Ensure is_active exists in clients table (one-time fix for missing column)
    try {
      await pool.query('ALTER TABLE clients ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true;');
    } catch (e) {
      console.warn('⚠️ Could not add is_active to clients:', e);
    }

    const { rows } = await pool.query(
      `
      SELECT 
        u.id,
        u.email,
        COALESCE(NULLIF(u.name, ''), u.email) AS name,
        LOWER(COALESCE(NULLIF(u.user_type, ''), 'cliente')) AS role_db,
        u.company_id,
        u.client_id,
        c.name AS company_name,
        u.avatar_url,
        COALESCE(u.is_active, true) AS is_active,
        COALESCE(cl.is_active, true) AS client_active
      FROM users u
      LEFT JOIN companies c ON c.id = u.company_id
      LEFT JOIN clients cl ON cl.id = u.client_id
      WHERE u.id = $1 OR u.email = $2
      LIMIT 1;
      `,
      [user.id, user.email]
    )

    if (rows.length > 0) {
      const u = rows[0]

      // Fetch internal roles (PLANNER, TRAFFICKER, etc.)
      let internalRoles: string[] = []
      let externalRoles: string[] = []
      const dashboardMenuPermissions: Record<string, 'VER' | 'EDITAR_LIMITADO' | 'EDITAR_TOTAL'> = {}
      try {
        const { rows: roleRows } = await pool.query(
          `SELECT ip.name FROM user_internal_profiles uip
           JOIN internal_profiles ip ON ip.id = uip.internal_profile_id
           WHERE uip.user_id = $1 AND uip.active = true`,
          [u.id]
        )
        internalRoles = roleRows.map((r: any) => (r.name || '').toUpperCase())
      } catch (e) {
        console.warn('⚠️ Could not fetch internal roles:', e)
      }

      try {
        if (u.client_id) {
          const { rows: extRows } = await pool.query(
            `SELECT ep.name
             FROM user_external_profiles uep
             JOIN external_profiles ep ON ep.id = uep.external_profile_id
             WHERE uep.user_id = $1 AND uep.client_id = $2 AND uep.active = true`,
            [u.id, u.client_id]
          )
          externalRoles = extRows.map((r: any) => (r.name || '').toUpperCase())
        }
      } catch (e) {
        console.warn('Could not fetch external roles:', e)
      }

      try {
        const { rows: regRows } = await pool.query(
          `SELECT to_regclass('public.role_menu_permissions') AS table_name`
        )
        const hasRoleMenuPermissionsTable = !!regRows[0]?.table_name

        if (hasRoleMenuPermissionsTable) {
          const permissionRank = (code: string) =>
            code === 'EDITAR_TOTAL' ? 3 : code === 'EDITAR_LIMITADO' ? 2 : code === 'VER' ? 1 : 0

          const normalizePermission = (permissionCode: string) => {
            const code = String(permissionCode || '').toUpperCase()
            if (code === 'EDITAR_TOTAL') return 'EDITAR_TOTAL' as const
            if (code === 'EDITAR_LIMITADO') return 'EDITAR_LIMITADO' as const
            return 'VER' as const
          }

          const applyPermission = (menuKey: string, permissionCode: string) => {
            const normalizedCode = normalizePermission(permissionCode)
            const current = dashboardMenuPermissions[menuKey]
            if (!current || permissionRank(normalizedCode) > permissionRank(current)) {
              dashboardMenuPermissions[menuKey] = normalizedCode
            }
          }

          const { rows: internalMenuRows } = await pool.query(
            `SELECT rmp.menu_key, rmp.permission_code
             FROM role_menu_permissions rmp
             JOIN user_internal_profiles uip
               ON uip.internal_profile_id = rmp.role_id
              AND uip.user_id = $1
              AND uip.active = true
             WHERE rmp.role_type = 'internal'
               AND rmp.active = true`,
            [u.id]
          )

          internalMenuRows.forEach((row: any) => {
            if (row.menu_key) applyPermission(row.menu_key, row.permission_code)
          })

          if (u.client_id) {
            const { rows: externalMenuRows } = await pool.query(
              `SELECT rmp.menu_key, rmp.permission_code
               FROM role_menu_permissions rmp
               JOIN user_external_profiles uep
                 ON uep.external_profile_id = rmp.role_id
                AND uep.user_id = $1
                AND uep.client_id = $2
                AND uep.active = true
               WHERE rmp.role_type = 'external'
                 AND rmp.active = true`,
              [u.id, u.client_id]
            )

            externalMenuRows.forEach((row: any) => {
              if (row.menu_key) applyPermission(row.menu_key, row.permission_code)
            })
          }
        }
      } catch (e) {
        console.warn('Could not fetch dashboard menu permissions:', e)
      }

      if ((internalRoles.length > 0 || externalRoles.length > 0) && !dashboardMenuPermissions.home) {
        dashboardMenuPermissions.home = 'VER'
      }
      return finalize(
        NextResponse.json(
          {
            success: true,
            user: {
              id: u.id,
              email: u.email,
              name: u.name,
              role: normalizarRol(u.role_db),
              companyId: u.company_id,
              client_id: u.client_id,
              companyName: u.company_name ?? null,
              avatarUrl: u.avatar_url ?? null,
              status: u.is_active,
              client_active: u.client_active,
              internalRoles,
              externalRoles,
              dashboardMenuPermissions,
            },
          },
          { status: 200 }
        )
      )
    }

    return finalize(
      NextResponse.json(
        {
          success: true,
          user: {
            id: user.id,
            email: user.email,
            name: user.email,
            role: 'cliente',
            companyId: null,
            client_id: null,
            companyName: null,
            avatarUrl: null,
            internalRoles: [],
            externalRoles: [],
            dashboardMenuPermissions: {},
          },
        },
        { status: 200 }
      )
    )
  } catch (e: any) {
    console.error('❌ /api/auth/me error:', e?.message || e)
    const res = NextResponse.json(
      { success: false, error: 'Internal error' },
      { status: 500 }
    )
    applyCors(req, res)
    applyNoStore(res)
    return res
  }
}

