import { NextResponse } from 'next/server'
import { getUserFromRequest } from '@/lib/supabase/server'
import { pool } from '@/lib/server/db'
import {
  DASHBOARD_MENU_DEFINITIONS,
  DashboardMenuPermissionCode,
  DashboardMenuRoleType,
} from '@/lib/dashboard-menu-config'

async function ensureRoleMenuPermissionsTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS role_menu_permissions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      role_type TEXT NOT NULL CHECK (role_type IN ('internal', 'external')),
      role_id UUID NOT NULL,
      menu_key TEXT NOT NULL,
      permission_code TEXT NOT NULL CHECK (permission_code IN ('VER', 'EDITAR_LIMITADO', 'EDITAR_TOTAL')),
      active BOOLEAN NOT NULL DEFAULT true,
      created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
      UNIQUE (role_type, role_id, menu_key)
    );
  `)

  await pool.query(`
    ALTER TABLE role_menu_permissions
    DROP CONSTRAINT IF EXISTS role_menu_permissions_permission_code_check;
  `)
  await pool.query(`
    ALTER TABLE role_menu_permissions
    ADD CONSTRAINT role_menu_permissions_permission_code_check
    CHECK (permission_code IN ('VER', 'EDITAR_LIMITADO', 'EDITAR_TOTAL'));
  `).catch(() => null)
}

async function checkAdmin() {
  const user = await getUserFromRequest()
  if (!user) return { ok: false as const, status: 401, error: 'Unauthorized' }

  const userCheck = await pool.query('SELECT user_type FROM users WHERE id = $1', [user.id])
  const userType = String(userCheck.rows[0]?.user_type || '').toLowerCase()
  const isAdmin = ['administrador', 'admin', 'super_admin'].includes(userType)
  if (!isAdmin) return { ok: false as const, status: 403, error: 'Forbidden' }

  return { ok: true as const }
}

function normalizeRoleType(value: string | null): DashboardMenuRoleType {
  return value === 'external' ? 'external' : 'internal'
}

function normalizePermissionCode(value: string): DashboardMenuPermissionCode {
  const normalized = String(value || '').toUpperCase()
  if (normalized === 'EDITAR_TOTAL') return 'EDITAR_TOTAL'
  if (normalized === 'EDITAR_LIMITADO') return 'EDITAR_LIMITADO'
  return 'VER'
}

function withRequiredMenuPermissions(
  permissions: Array<{ menuKey: string; permissionCode: DashboardMenuPermissionCode }>
) {
  const next = [...permissions]
  const hasHome = next.some((item) => item.menuKey === 'home')
  if (!hasHome) {
    next.unshift({ menuKey: 'home', permissionCode: 'VER' })
  }
  return next
}

export async function GET(request: Request) {
  try {
    const auth = await checkAdmin()
    if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status })

    await ensureRoleMenuPermissionsTable()

    const { searchParams } = new URL(request.url)
    const roleId = searchParams.get('roleId')
    const roleType = normalizeRoleType(searchParams.get('roleType'))

    let assigned: Array<{ menuKey: string; permissionCode: DashboardMenuPermissionCode }> = []

    if (roleId) {
      const { rows } = await pool.query(
        `SELECT menu_key, permission_code
         FROM role_menu_permissions
         WHERE role_type = $1 AND role_id = $2 AND active = true`,
        [roleType, roleId]
      )

      assigned = rows.map((row) => ({
        menuKey: row.menu_key,
        permissionCode: normalizePermissionCode(row.permission_code),
      }))
    }
    assigned = withRequiredMenuPermissions(assigned)

    const targetRole = roleType === 'external' ? 'cliente' : 'agente'
    const menus = DASHBOARD_MENU_DEFINITIONS.filter((menu) => menu.roleTargets.includes(targetRole))

    return NextResponse.json({
      success: true,
      menus,
      assigned,
    })
  } catch (error) {
    console.error('Error fetching role menu permissions:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function PUT(request: Request) {
  try {
    const auth = await checkAdmin()
    if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status })

    await ensureRoleMenuPermissionsTable()

    const body = await request.json()
    const roleId = body?.roleId as string | undefined
    const roleType = normalizeRoleType(body?.roleType || 'internal')
    const permissions = Array.isArray(body?.permissions) ? body.permissions : []

    if (!roleId) {
      return NextResponse.json({ error: 'roleId is required' }, { status: 400 })
    }

    await pool.query('BEGIN')
    try {
      await pool.query(
        'DELETE FROM role_menu_permissions WHERE role_type = $1 AND role_id = $2',
        [roleType, roleId]
      )

      const normalizedPermissions = withRequiredMenuPermissions(
        (permissions as Array<{ menuKey?: string; permissionCode?: string }>)
          .filter((item) => item?.menuKey)
          .map((item) => ({
            menuKey: String(item.menuKey),
            permissionCode: normalizePermissionCode(String(item.permissionCode || 'VER').toUpperCase()),
          }))
      )

      for (const item of normalizedPermissions) {
        if (!item?.menuKey) continue
        await pool.query(
          `INSERT INTO role_menu_permissions (role_type, role_id, menu_key, permission_code, active)
           VALUES ($1, $2, $3, $4, true)`,
          [roleType, roleId, String(item.menuKey), item.permissionCode]
        )
      }

      await pool.query('COMMIT')
    } catch (e) {
      await pool.query('ROLLBACK')
      throw e
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error saving role menu permissions:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
