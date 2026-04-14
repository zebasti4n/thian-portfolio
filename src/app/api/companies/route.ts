/**
 * API Route: List companies
 * GET /api/companies - List companies for internal support/admin users, or own company for clients
 */

import { NextResponse } from 'next/server'
import { pool } from '@/lib/server/db'
import { getUserFromRequest } from '@/lib/supabase/server'
import { authorizeMenuAccess } from '@/lib/server/dashboard-menu-permissions'

export async function GET() {
    try {
        // Get authenticated user
        const user = await getUserFromRequest()
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        // Check if user is admin
        const userResult = await pool.query(
            `SELECT user_type, company_id FROM users WHERE id = $1`,
            [user.id]
        )

        if (userResult.rows.length === 0) {
            return NextResponse.json({ error: 'User not found' }, { status: 404 })
        }

        const userType = userResult.rows[0].user_type
        const companyId = userResult.rows[0].company_id || null
        const normalizedRole = String(userType || '').trim().toLowerCase()
        const isAdmin = ['admin', 'administrador', 'super_admin', 'agency_admin', 'company_admin'].includes(normalizedRole)

        if (isAdmin) {
            const result = await pool.query(
                `SELECT id, name, created_at 
                 FROM companies 
                 ORDER BY name`
            )

            return NextResponse.json({
                success: true,
                companies: result.rows
            })
        }

        const supportAuth = await authorizeMenuAccess({
            menuKeys: ['support'],
            required: 'VER',
        })

        if (supportAuth.authorized) {
            const result = await pool.query(
                `SELECT id, name, created_at 
                 FROM companies 
                 ORDER BY name`
            )

            return NextResponse.json({
                success: true,
                companies: result.rows
            })
        }

        if (companyId) {
            const result = await pool.query(
                `SELECT id, name, created_at
                 FROM companies
                 WHERE id = $1
                 LIMIT 1`,
                [companyId]
            )

            return NextResponse.json({
                success: true,
                companies: result.rows
            })
        }

        return NextResponse.json({ error: 'Access denied' }, { status: 403 })

    } catch (error) {
        console.error('[Companies API] Error:', error)
        return NextResponse.json(
            { error: 'Failed to list companies', details: (error as Error).message },
            { status: 500 }
        )
    }
}
