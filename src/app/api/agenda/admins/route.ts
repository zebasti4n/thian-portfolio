/**
 * Available Admins API
 * GET: Returns list of admins with Office 365 connected and calendar enabled
 */

import { NextRequest, NextResponse } from 'next/server'
import { pool } from '@/lib/server/db'

export async function GET(request: NextRequest) {
    try {
        const result = await pool.query(
            `SELECT 
                u.id,
                u.name,
                u.email,
                u.avatar_url,
                acc.timezone,
                acc.available_days,
                acc.available_hours
            FROM users u
            JOIN admin_calendar_config acc ON acc.user_id = u.id
            WHERE u.user_type IN ('admin', 'administrador')
              AND acc.is_enabled = true
              AND acc.office365_access_token IS NOT NULL
            ORDER BY u.name`
        )

        return NextResponse.json({ admins: result.rows })
    } catch (error) {
        console.error('Get available admins error:', error)
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
}
