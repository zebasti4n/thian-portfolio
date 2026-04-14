import { pool } from '@/lib/server/db'
import { getUserFromRequest } from '@/lib/supabase/server'

export type MenuPermissionCode = 'VER' | 'EDITAR_LIMITADO' | 'EDITAR_TOTAL'

type AuthzResult =
  | {
      authorized: true
      permission: MenuPermissionCode
      isAdmin: boolean
      userId: string
      roleRaw: string
    }
  | {
      authorized: false
      status: number
      error: string
    }

function normalizeRole(raw?: string) {
  return String(raw || '').toLowerCase().trim()
}

function isAdminRole(roleRaw: string) {
  return ['administrador', 'admin', 'super_admin', 'agency_admin', 'company_admin'].includes(roleRaw)
}

function permissionRank(code: string | null | undefined) {
  const normalized = String(code || '').toUpperCase()
  if (normalized === 'EDITAR_TOTAL') return 3
  if (normalized === 'EDITAR_LIMITADO') return 2
  if (normalized === 'VER') return 1
  return 0
}

async function roleMenuPermissionsTableExists() {
  const { rows } = await pool.query(`SELECT to_regclass('public.role_menu_permissions') AS table_name`)
  return !!rows[0]?.table_name
}

export async function authorizeMenuAccess(options: {
  menuKeys: string[]
  required: MenuPermissionCode | 'EDITAR'
}): Promise<AuthzResult> {
  const supaUser = await getUserFromRequest()
  if (!supaUser) {
    return { authorized: false, status: 401, error: 'No autorizado' }
  }

  const { rows } = await pool.query(
    `SELECT id, user_type, is_active, client_id
     FROM users
     WHERE id = $1
     LIMIT 1`,
    [supaUser.id]
  )

  const dbUser = rows[0]
  if (!dbUser) {
    return { authorized: false, status: 401, error: 'Usuario no encontrado' }
  }
  if (dbUser.is_active === false) {
    return { authorized: false, status: 403, error: 'Usuario inactivo' }
  }

  const roleRaw = normalizeRole(dbUser.user_type)
  const isAdmin = isAdminRole(roleRaw)
  if (isAdmin) {
    return {
      authorized: true,
      permission: 'EDITAR_TOTAL',
      isAdmin: true,
      userId: dbUser.id,
      roleRaw,
    }
  }

  if (!(await roleMenuPermissionsTableExists())) {
    return { authorized: false, status: 403, error: 'Sin permisos de menú configurados' }
  }

  const menuKeys = Array.from(new Set(options.menuKeys.filter(Boolean)))
  if (menuKeys.length === 0) {
    return { authorized: false, status: 400, error: 'No menu keys provided' }
  }

  const { rows: internalRows } = await pool.query(
    `SELECT rmp.menu_key, rmp.permission_code
     FROM role_menu_permissions rmp
     JOIN user_internal_profiles uip
       ON uip.internal_profile_id = rmp.role_id
      AND uip.user_id = $1
      AND uip.active = true
     WHERE rmp.role_type = 'internal'
       AND rmp.active = true
       AND rmp.menu_key = ANY($2)`,
    [dbUser.id, menuKeys]
  )

  let externalRows: Array<{ menu_key: string; permission_code: string }> = []
  if (dbUser.client_id) {
    const result = await pool.query(
      `SELECT rmp.menu_key, rmp.permission_code
       FROM role_menu_permissions rmp
       JOIN user_external_profiles uep
         ON uep.external_profile_id = rmp.role_id
        AND uep.user_id = $1
        AND uep.client_id = $2
        AND uep.active = true
       WHERE rmp.role_type = 'external'
         AND rmp.active = true
         AND rmp.menu_key = ANY($3)`,
      [dbUser.id, dbUser.client_id, menuKeys]
    )
    externalRows = result.rows || []
  }

  let bestPermission: MenuPermissionCode | null = null
  for (const row of [...internalRows, ...externalRows]) {
    const raw = String(row.permission_code || '').toUpperCase()
    const code: MenuPermissionCode =
      raw === 'EDITAR_TOTAL' ? 'EDITAR_TOTAL' :
      raw === 'EDITAR_LIMITADO' ? 'EDITAR_LIMITADO' :
      'VER'
    if (!bestPermission || permissionRank(code) > permissionRank(bestPermission)) {
      bestPermission = code
    }
  }

  if (!bestPermission) {
    return { authorized: false, status: 403, error: 'Permisos insuficientes' }
  }

  if (options.required === 'EDITAR' && permissionRank(bestPermission) < permissionRank('EDITAR_LIMITADO')) {
    return { authorized: false, status: 403, error: 'Permiso de edición requerido' }
  }

  if (options.required === 'EDITAR_LIMITADO' && permissionRank(bestPermission) < permissionRank('EDITAR_LIMITADO')) {
    return { authorized: false, status: 403, error: 'Permiso de edición limitada requerido' }
  }

  if (options.required === 'EDITAR_TOTAL' && permissionRank(bestPermission) < permissionRank('EDITAR_TOTAL')) {
    return { authorized: false, status: 403, error: 'Permiso de edición requerido' }
  }

  return {
    authorized: true,
    permission: bestPermission,
    isAdmin: false,
    userId: dbUser.id,
    roleRaw,
  }
}
