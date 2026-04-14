/**
 * Service Components API - Meeting Types
 * GET: Returns CONSULTORIA -> SEGUIMIENTO meeting types for the authenticated client
 * Gets clientId using same strategy as contracted-services
 */

import { NextRequest, NextResponse } from 'next/server'
import { getUserFromRequest } from '@/lib/supabase/server'
import { pool } from '@/lib/server/db'
import { filterClientVisibleComponents } from '@/lib/server/internal-components'

// Helper to check if a string is a valid UUID
function isValidUUID(str: string): boolean {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    return uuidRegex.test(str)
}

export async function GET(request: NextRequest) {
    try {
        const user = await getUserFromRequest()

        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        console.log('[ServiceComponents] Authenticated user:', user.id)

        // Check if a clientId was explicitly provided (admin booking on behalf of client)
        const { searchParams } = new URL(request.url)
        const explicitClientId = searchParams.get('clientId')

        // Check if user is admin
        const userResult = await pool.query(
            `SELECT client_id, company_id, user_type FROM users WHERE id = $1`,
            [user.id]
        )

        if (userResult.rows.length === 0) {
            console.log('[ServiceComponents] User not found in database')
            return NextResponse.json({
                components: [],
                error: 'User not found'
            })
        }

        const userData = userResult.rows[0]
        const isAdmin = userData.user_type === 'admin' || userData.user_type === 'administrador'
        let clientId: string | null = null

        // If admin provided an explicit clientId, use it directly
        if (isAdmin && explicitClientId && isValidUUID(explicitClientId)) {
            clientId = explicitClientId
            console.log('[ServiceComponents] Admin using explicit clientId:', clientId)
        }

        // Strategy 1: Direct client_id from user record
        if (!clientId && userData.client_id && isValidUUID(userData.client_id)) {
            clientId = userData.client_id
            console.log('[ServiceComponents] Found clientId directly:', clientId)
        }

        // Strategy 2: Find client via company_id (same as contracted-services)
        if (!clientId && userData.company_id) {
            console.log('[ServiceComponents] Trying to find client via company_id:', userData.company_id)

            // Check other users with same company_id that have a client_id
            const userWithClientResult = await pool.query(
                `SELECT client_id FROM users 
                 WHERE company_id = $1 AND client_id IS NOT NULL 
                 LIMIT 1`,
                [userData.company_id]
            )

            if (userWithClientResult.rows.length > 0 && isValidUUID(userWithClientResult.rows[0].client_id)) {
                clientId = userWithClientResult.rows[0].client_id
                console.log('[ServiceComponents] Found clientId via company_id user lookup:', clientId)
            }

            // Also try clients table with company_id
            if (!clientId) {
                const clientResult = await pool.query(
                    `SELECT id FROM clients WHERE company_id = $1 LIMIT 1`,
                    [userData.company_id]
                )

                if (clientResult.rows.length > 0) {
                    clientId = clientResult.rows[0].id
                    console.log('[ServiceComponents] Found clientId via clients.company_id:', clientId)
                }
            }
        }

        if (!clientId) {
            console.log('[ServiceComponents] No clientId found for user')
            return NextResponse.json({
                components: [],
                error: 'No client associated with this user'
            })
        }

        console.log('[ServiceComponents] Using clientId:', clientId)

        // Get CONSULTORIA -> SEGUIMIENTO components contracted by this client
        const result = await pool.query(
            `SELECT 
                sc.id,
                sc.name,
                sc.category,
                sc.subcategory,
                sc.function_area,
                COALESCE(ml.max_meetings_per_month, 1) as max_meetings_per_month
            FROM client_contracted_services ccs
            JOIN service_components sc ON ccs.component_id = sc.id
            LEFT JOIN meeting_limits ml ON ml.service_component_id = sc.id
            WHERE ccs.client_id = $1
              AND sc.function_area = 'CONSULTORIA'
              AND sc.subcategory = 'SEGUIMIENTO'
              AND sc.active = true
            ORDER BY sc.name`,
            [clientId]
        )

        const visibleComponents = filterClientVisibleComponents(result.rows)

        console.log('[ServiceComponents] Found', visibleComponents.length, 'client-visible SEGUIMIENTO components:', visibleComponents.map(r => r.name))

        return NextResponse.json({
            components: visibleComponents,
            clientId: clientId
        })
    } catch (error) {
        console.error('Get service components error:', error)
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
}
