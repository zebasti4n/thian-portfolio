/**
 * API Route: List documentation files for current client or selected client
 * GET /api/documentation - List files in current user's company folder
 * GET /api/documentation?client_id=xxx - List files in selected client's folder (admin/agent)
 * GET /api/documentation?folderId=xxx&client_id=xxx - List files in a subfolder
 */

import { NextRequest, NextResponse } from 'next/server'
import { pool } from '@/lib/server/db'
import { getUserFromRequest } from '@/lib/supabase/server'
import {
  getCachedSiteAndDriveIds,
  listFolderById,
} from '@/lib/sharepoint'

async function getAdminWithOffice365(): Promise<string | null> {
  const result = await pool.query(
    `SELECT acc.user_id
     FROM admin_calendar_config acc
     JOIN users u ON u.id = acc.user_id
     WHERE acc.is_enabled = true
       AND acc.office365_access_token IS NOT NULL
       AND u.user_type IN ('admin', 'administrador')
     LIMIT 1`
  )

  return result.rows.length > 0 ? result.rows[0].user_id : null
}

async function resolveCompanyIdForDocumentation(user: {
  company_id?: string | null
  client_id?: string | null
}) {
  if (user.company_id) {
    return String(user.company_id)
  }

  if (!user.client_id) {
    return ''
  }

  const { rows } = await pool.query(
    `
      SELECT company_id
      FROM clients
      WHERE id = $1
      LIMIT 1
    `,
    [user.client_id]
  )

  return String(rows[0]?.company_id || '')
}

export async function GET(request: NextRequest) {
  try {
    const user = await getUserFromRequest()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const subFolderId = searchParams.get('folderId')
    const requestedClientId = searchParams.get('client_id')

    const { rows: userRows } = await pool.query(
      `
        SELECT id, company_id, client_id, LOWER(COALESCE(user_type, 'cliente')) AS user_type
        FROM users
        WHERE id = $1
        LIMIT 1
      `,
      [user.id]
    )

    if (userRows.length === 0) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    const currentUser = userRows[0]
    const userType = String(currentUser.user_type || '').toLowerCase()
    const isClientUser = ['cliente', 'client', 'customer', 'usuario', 'user'].includes(userType)

    let targetCompanyId = await resolveCompanyIdForDocumentation(currentUser)
    let targetFolderLabel = ''

    if (!isClientUser && requestedClientId) {
      const { rows: clientRows } = await pool.query(
        `
          SELECT id, name, company_id
          FROM clients
          WHERE id = $1
          LIMIT 1
        `,
        [requestedClientId]
      )

      if (clientRows.length === 0) {
        return NextResponse.json({ error: 'Client not found' }, { status: 404 })
      }

      targetCompanyId = String(clientRows[0].company_id || '')
      targetFolderLabel = String(clientRows[0].name || '')
    }

    if (!targetCompanyId) {
      return NextResponse.json({ error: 'User has no company assigned for documentation' }, { status: 400 })
    }

    const configResult = await pool.query(
      `SELECT folder_id, folder_name, folder_path
       FROM company_sharepoint_config
       WHERE company_id = $1`,
      [targetCompanyId]
    )

    if (configResult.rows.length === 0) {
      return NextResponse.json(
        {
          error: 'No documentation folder configured for the selected company',
          configured: false,
        },
        { status: 404 }
      )
    }

    const config = configResult.rows[0]
    const adminUserId = await getAdminWithOffice365()

    if (!adminUserId) {
      return NextResponse.json(
        {
          error: 'Documentation service not configured. Please contact your administrator.',
          configured: false,
        },
        { status: 503 }
      )
    }

    const { siteId, driveId } = await getCachedSiteAndDriveIds(adminUserId)
    const targetFolderId = subFolderId || config.folder_id
    const items = await listFolderById(adminUserId, siteId, driveId, targetFolderId)

    const folders = items.filter((item) => item.isFolder)
    const files = items.filter((item) => !item.isFolder)

    return NextResponse.json({
      success: true,
      folderName: config.folder_name,
      folderPath: config.folder_path,
      targetCompanyId,
      targetLabel: targetFolderLabel || config.folder_name,
      currentFolderId: targetFolderId,
      rootFolderId: config.folder_id,
      isRoot: !subFolderId || subFolderId === config.folder_id,
      items: [...folders, ...files],
      counts: {
        folders: folders.length,
        files: files.length,
        total: items.length,
      },
    })
  } catch (error) {
    console.error('[Documentation API] Error:', error)
    return NextResponse.json(
      { error: 'Failed to load documentation', details: (error as Error).message },
      { status: 500 }
    )
  }
}
