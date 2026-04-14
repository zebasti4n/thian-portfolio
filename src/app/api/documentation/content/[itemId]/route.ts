
import { NextRequest, NextResponse } from 'next/server'
import { pool } from '@/lib/server/db'
import { getUserFromRequest } from '@/lib/supabase/server'
import { getCachedSiteAndDriveIds, getItemById, getItemContent } from '@/lib/sharepoint'

function buildContentDisposition(filename: string) {
    const asciiFallback = filename
        .normalize('NFKD')
        .replace(/[^\x20-\x7E]/g, '')
        .replace(/["\\]/g, '_') || 'file'

    const utf8Filename = encodeURIComponent(filename)

    return `inline; filename="${asciiFallback}"; filename*=UTF-8''${utf8Filename}`
}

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

        // Get an admin with Office 365 connected
        const adminUserId = await getAdminWithOffice365()
        if (!adminUserId) {
            return NextResponse.json({ error: 'Documentation service not available' }, { status: 503 })
        }

        // Get site and drive IDs using admin's token
        const { siteId, driveId } = await getCachedSiteAndDriveIds(adminUserId)

        // Get file details to get download URL and mime type
        const item = await getItemById(adminUserId, siteId, driveId, itemId)

        if (!item.downloadUrl) {
            return NextResponse.json({ error: 'File content not available' }, { status: 404 })
        }

        const fileContent = await getItemContent(
            adminUserId,
            siteId,
            driveId,
            itemId,
            item.downloadUrl
        )

        // Create headers for inline display
        const headers = new Headers()
        headers.set('Content-Type', fileContent.contentType || item.mimeType || 'application/octet-stream')
        headers.set('Content-Disposition', buildContentDisposition(item.name))
        headers.set('Cache-Control', 'public, max-age=3600')
        if (fileContent.contentLength) {
            headers.set('Content-Length', fileContent.contentLength)
        }

        // Return the file stream
        return new NextResponse(fileContent.body, {
            status: 200,
            headers,
        })

    } catch (error) {
        console.error('[Documentation Content API] Error:', error)
        return NextResponse.json(
            { error: 'Failed to get file content' },
            { status: 500 }
        )
    }
}
