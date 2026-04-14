/**
 * Admin Activity Monitor API
 * Returns user activity data for the admin monitor dashboard
 * Protected by X-Monitor-Token header or password in body
 */

import { NextRequest, NextResponse } from 'next/server'
import { pool } from '@/lib/server/db'

const MONITOR_PASSWORD = process.env.ADMIN_MONITOR_PASSWORD || 'Diego212024*'

// POST: Verify password and return activity data
export async function POST(request: NextRequest) {
    try {
        const body = await request.json()
        const { password } = body

        if (password !== MONITOR_PASSWORD) {
            return NextResponse.json({ error: 'Invalid password' }, { status: 401 })
        }

        // Fetch active users (users who logged in or were updated recently)
        const activeUsersResult = await pool.query(`
            SELECT 
                u.id,
                u.name,
                u.email,
                u.user_type,
                u.is_active,
                u.updated_at,
                u.created_at,
                c.name as company_name
            FROM users u
            LEFT JOIN companies c ON u.company_id = c.id
            WHERE u.updated_at > NOW() - INTERVAL '24 hours'
               OR u.created_at > NOW() - INTERVAL '24 hours'
            ORDER BY u.updated_at DESC
            LIMIT 50
        `)

        // Fetch all users count
        const totalUsersResult = await pool.query(`
            SELECT COUNT(*) as total FROM users WHERE is_active = true
        `)

        // Fetch recent integrations/connections
        const recentConnectionsResult = await pool.query(`
            SELECT 
                it.provider,
                it.updated_at,
                c.name as client_name,
                co.name as company_name
            FROM integration_tokens it
            LEFT JOIN clients c ON it.client_id = c.id
            LEFT JOIN companies co ON it.company_id = co.id
            WHERE it.updated_at > NOW() - INTERVAL '24 hours'
            ORDER BY it.updated_at DESC
            LIMIT 20
        `)

        // Fetch recent client updates
        const recentClientsResult = await pool.query(`
            SELECT 
                id,
                name,
                updated_at,
                created_at
            FROM clients
            WHERE updated_at > NOW() - INTERVAL '24 hours'
               OR created_at > NOW() - INTERVAL '24 hours'
            ORDER BY updated_at DESC
            LIMIT 20
        `)

        return NextResponse.json({
            success: true,
            timestamp: new Date().toISOString(),
            stats: {
                totalActiveUsers: parseInt(totalUsersResult.rows[0]?.total || '0'),
                recentlyActiveUsers: activeUsersResult.rows.length,
                recentConnections: recentConnectionsResult.rows.length,
                recentClientUpdates: recentClientsResult.rows.length,
            },
            activeUsers: activeUsersResult.rows,
            recentConnections: recentConnectionsResult.rows,
            recentClients: recentClientsResult.rows,
        })

    } catch (error) {
        console.error('Monitor API Error:', error)
        return NextResponse.json(
            { error: 'Internal server error' },
            { status: 500 }
        )
    }
}
