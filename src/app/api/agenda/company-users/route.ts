import { NextRequest, NextResponse } from 'next/server'
import { pool } from '@/lib/server/db'
import { getUserFromRequest } from '@/lib/supabase/server'

export async function GET(request: NextRequest) {
    try {
        const user = await getUserFromRequest()

        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        // Get user's company_id
        const userResult = await pool.query(
            'SELECT company_id, client_id FROM users WHERE id = $1',
            [user.id]
        )

        const userData = userResult.rows[0]
        let companyId = userData?.company_id

        // If no company_id, try to find it via client_id
        if (!companyId && userData?.client_id) {
            const clientResult = await pool.query(
                'SELECT company_id FROM users WHERE client_id = $1 AND company_id IS NOT NULL LIMIT 1',
                [userData.client_id]
            )
            companyId = clientResult.rows[0]?.company_id
        }

        if (!companyId) {
            return NextResponse.json({ users: [] })
        }

        // Get all users from the same company
        const usersResult = await pool.query(
            `SELECT id, name, email, avatar_url 
             FROM users 
             WHERE company_id = $1 AND email IS NOT NULL
             ORDER BY name`,
            [companyId]
        )

        return NextResponse.json({ users: usersResult.rows })
    } catch (error) {
        console.error('Get company users error:', error)
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
}
