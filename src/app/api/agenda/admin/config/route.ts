/**
 * Admin Calendar Configuration API
 * GET: Retrieve admin's calendar configuration
 * PUT: Update admin's availability settings
 */

import { NextRequest, NextResponse } from 'next/server'
import { getUserFromRequest } from '@/lib/supabase/server'
import { pool } from '@/lib/server/db'

export async function GET(request: NextRequest) {
    try {
        const user = await getUserFromRequest()

        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const result = await pool.query(
            `SELECT 
                id,
                is_enabled,
                available_days,
                available_hours,
                weekly_schedule,
                timezone,
                office365_token_expires_at,
                CASE 
                    WHEN office365_access_token IS NOT NULL THEN true 
                    ELSE false 
                END as is_connected
             FROM admin_calendar_config
             WHERE user_id = $1`,
            [user.id]
        )

        if (result.rows.length === 0) {
            return NextResponse.json({
                is_connected: false,
                is_enabled: false,
                available_days: [],
                available_hours: { start: '09:00', end: '18:00' },
                weekly_schedule: {},
                timezone: 'America/Bogota',
            })
        }

        return NextResponse.json(result.rows[0])
    } catch (error) {
        console.error('Get config error:', error)
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
}

export async function PUT(request: NextRequest) {
    try {
        const user = await getUserFromRequest()

        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const body = await request.json()
        const { is_enabled, available_days, available_hours, weekly_schedule, timezone } = body

        await pool.query(
            `INSERT INTO admin_calendar_config (
                user_id,
                is_enabled,
                available_days,
                available_hours,
                weekly_schedule,
                timezone,
                updated_at
            )
            VALUES ($1, $2, $3, $4, $5, $6, NOW())
            ON CONFLICT (user_id)
            DO UPDATE SET
                is_enabled = EXCLUDED.is_enabled,
                available_days = EXCLUDED.available_days,
                available_hours = EXCLUDED.available_hours,
                weekly_schedule = EXCLUDED.weekly_schedule,
                timezone = EXCLUDED.timezone,
                updated_at = NOW()`,
            [
                user.id,
                is_enabled ?? false,
                JSON.stringify(available_days ?? []),
                JSON.stringify(available_hours ?? { start: '09:00', end: '18:00' }),
                JSON.stringify(weekly_schedule ?? {}),
                timezone ?? 'America/Bogota',
            ]
        )

        return NextResponse.json({ success: true })
    } catch (error) {
        console.error('Update config error:', error)
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
}

export async function DELETE(request: NextRequest) {
    try {
        const user = await getUserFromRequest()

        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        // Disconnect Office 365 by removing tokens
        await pool.query(
            `UPDATE admin_calendar_config
             SET office365_access_token = NULL,
                 office365_refresh_token = NULL,
                 office365_token_expires_at = NULL,
                 is_enabled = false,
                 updated_at = NOW()
             WHERE user_id = $1`,
            [user.id]
        )

        return NextResponse.json({ success: true })
    } catch (error) {
        console.error('Disconnect error:', error)
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
}
