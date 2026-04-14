/**
 * API Route: Get file details or download URL
 * GET /api/documentation/[itemId] - Get file details with download URL
 */

import { NextRequest, NextResponse } from 'next/server'
import { pool } from '@/lib/server/db'
import { getUserFromRequest } from '@/lib/supabase/server'
import { getCachedSiteAndDriveIds, getItemById, getFileThumbnail, getFilePreviewUrl } from '@/lib/sharepoint'

/**
 * Get an admin user ID with Office 365 connected
 */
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

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ itemId: string }> }
) {
    try {
        const { itemId } = await params

        // Get authenticated user
        const user = await getUserFromRequest()
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        // Get user's company
        const companyResult = await pool.query(
            `SELECT company_id FROM users WHERE id = $1`,
            [user.id]
        )

        if (companyResult.rows.length === 0 || !companyResult.rows[0].company_id) {
            return NextResponse.json({ error: 'User has no company assigned' }, { status: 400 })
        }

        const companyId = companyResult.rows[0].company_id

        // Verify company has SharePoint configured
        const configResult = await pool.query(
            `SELECT folder_id FROM company_sharepoint_config WHERE company_id = $1`,
            [companyId]
        )

        if (configResult.rows.length === 0) {
            return NextResponse.json({ error: 'Documentation not configured' }, { status: 404 })
        }

        // Get an admin with Office 365 connected
        const adminUserId = await getAdminWithOffice365()
        if (!adminUserId) {
            return NextResponse.json({ error: 'Documentation service not available' }, { status: 503 })
        }

        // Get site and drive IDs using admin's token
        const { siteId, driveId } = await getCachedSiteAndDriveIds(adminUserId)

        // Get file details
        const item = await getItemById(adminUserId, siteId, driveId, itemId)

        // Try to get thumbnail for preview
        let thumbnailUrl: string | null = null
        let previewUrl: string | null = null
        if (!item.isFolder) {
            thumbnailUrl = await getFileThumbnail(adminUserId, siteId, driveId, itemId, 'large')
            previewUrl = await getFilePreviewUrl(adminUserId, siteId, driveId, itemId)
        }

        return NextResponse.json({
            success: true,
            item: {
                ...item,
                thumbnailUrl,
                previewUrl
            }
        })

    } catch (error) {
        console.error('[Documentation API] Error getting item:', error)
        return NextResponse.json(
            { error: 'Failed to get file details', details: (error as Error).message },
            { status: 500 }
        )
    }
}
