/**
 * API Route: Manage company SharePoint folder assignments
 * GET /api/admin/sharepoint/config - List all company configurations
 * POST /api/admin/sharepoint/config - Assign folder to company
 * DELETE /api/admin/sharepoint/config - Remove folder assignment
 */

import { NextRequest, NextResponse } from 'next/server'
import { pool } from '@/lib/server/db'
import { getUserFromRequest } from '@/lib/supabase/server'
import { getBaseFolderPath } from '@/lib/sharepoint'

async function checkAdminAccess(request: NextRequest): Promise<{ userId: string } | null> {
    const user = await getUserFromRequest()
    if (!user) return null

    const result = await pool.query(
        `SELECT user_type FROM users WHERE id = $1`,
        [user.id]
    )

    if (result.rows.length === 0) return null

    const userType = result.rows[0].user_type
    if (userType !== 'admin' && userType !== 'administrador') return null

    return { userId: user.id }
}

// GET - List all company folder configurations
export async function GET(request: NextRequest) {
    try {
        const admin = await checkAdminAccess(request)
        if (!admin) {
            return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
        }

        const result = await pool.query(
            `SELECT csc.id, csc.company_id, csc.folder_id, csc.folder_name, csc.folder_path, csc.created_at,
                    c.name as company_name
             FROM company_sharepoint_config csc
             JOIN companies c ON c.id = csc.company_id
             ORDER BY c.name`
        )

        return NextResponse.json({
            success: true,
            configurations: result.rows
        })

    } catch (error) {
        console.error('[Admin SharePoint Config] GET Error:', error)
        return NextResponse.json({ error: 'Failed to get configurations' }, { status: 500 })
    }
}

// POST - Assign folder to company
export async function POST(request: NextRequest) {
    try {
        const admin = await checkAdminAccess(request)
        if (!admin) {
            return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
        }

        const body = await request.json()
        const { companyId, folderId, folderName } = body

        if (!companyId || !folderId || !folderName) {
            return NextResponse.json(
                { error: 'Missing required fields: companyId, folderId, folderName' },
                { status: 400 }
            )
        }

        // Build folder path
        const basePath = getBaseFolderPath()
        const folderPath = `${basePath}/${folderName}`

        // Upsert the configuration (update if exists, insert if not)
        const result = await pool.query(
            `INSERT INTO company_sharepoint_config (company_id, folder_id, folder_name, folder_path)
             VALUES ($1, $2, $3, $4)
             ON CONFLICT (company_id) 
             DO UPDATE SET folder_id = $2, folder_name = $3, folder_path = $4, updated_at = NOW()
             RETURNING *`,
            [companyId, folderId, folderName, folderPath]
        )

        console.log(`[Admin SharePoint] Assigned folder "${folderName}" to company ${companyId}`)

        return NextResponse.json({
            success: true,
            configuration: result.rows[0]
        })

    } catch (error) {
        console.error('[Admin SharePoint Config] POST Error:', error)
        return NextResponse.json(
            { error: 'Failed to save configuration', details: (error as Error).message },
            { status: 500 }
        )
    }
}

// DELETE - Remove folder assignment
export async function DELETE(request: NextRequest) {
    try {
        const admin = await checkAdminAccess(request)
        if (!admin) {
            return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
        }

        const { searchParams } = new URL(request.url)
        const companyId = searchParams.get('companyId')

        if (!companyId) {
            return NextResponse.json({ error: 'Missing companyId parameter' }, { status: 400 })
        }

        await pool.query(
            `DELETE FROM company_sharepoint_config WHERE company_id = $1`,
            [companyId]
        )

        console.log(`[Admin SharePoint] Removed folder assignment for company ${companyId}`)

        return NextResponse.json({ success: true })

    } catch (error) {
        console.error('[Admin SharePoint Config] DELETE Error:', error)
        return NextResponse.json({ error: 'Failed to delete configuration' }, { status: 500 })
    }
}
