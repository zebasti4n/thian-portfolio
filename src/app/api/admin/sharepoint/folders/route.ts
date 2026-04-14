/**
 * API Route: List available SharePoint folders for admin
 * GET /api/admin/sharepoint/folders - List client folders from SharePoint
 */

import { NextRequest, NextResponse } from 'next/server'
import { pool } from '@/lib/server/db'
import { getUserFromRequest } from '@/lib/supabase/server'
import { listClientFolders } from '@/lib/sharepoint'

export async function GET(request: NextRequest) {
    try {
        // Get authenticated user
        const user = await getUserFromRequest()
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        // Check if user is admin
        const userResult = await pool.query(
            `SELECT user_type FROM users WHERE id = $1`,
            [user.id]
        )

        if (userResult.rows.length === 0) {
            return NextResponse.json({ error: 'User not found' }, { status: 404 })
        }

        const userType = userResult.rows[0].user_type
        if (userType !== 'admin' && userType !== 'administrador') {
            return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
        }

        // Get folders from SharePoint
        const folders = await listClientFolders(user.id)

        // Get existing folder assignments
        const assignmentsResult = await pool.query(
            `SELECT csc.folder_id, csc.folder_name, c.id as company_id, c.name as company_name
             FROM company_sharepoint_config csc
             JOIN companies c ON c.id = csc.company_id`
        )

        // Create a map of folder_id -> company assignment
        const assignments = new Map<string, { companyId: string; companyName: string }>()
        for (const row of assignmentsResult.rows) {
            assignments.set(row.folder_id, {
                companyId: row.company_id,
                companyName: row.company_name
            })
        }

        // Add assignment info to folders
        const foldersWithAssignments = folders.map(folder => ({
            ...folder,
            assignedTo: assignments.get(folder.id) || null
        }))

        return NextResponse.json({
            success: true,
            folders: foldersWithAssignments
        })

    } catch (error) {
        console.error('[Admin SharePoint API] Error:', error)
        return NextResponse.json(
            { error: 'Failed to list folders', details: (error as Error).message },
            { status: 500 }
        )
    }
}
