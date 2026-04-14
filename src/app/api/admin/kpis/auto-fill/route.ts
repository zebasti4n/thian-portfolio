/**
 * API: POST /api/admin/kpis/auto-fill
 * 
 * Manually trigger auto-fill for a specific client, quarter, and month.
 * Called by admin from the KPI Config UI.
 * 
 * Body: { client_id, quarter_id, month, year }
 */

import { NextRequest, NextResponse } from 'next/server'
import { autoFillMonth } from '@/lib/kpi/auto-fill'

export const dynamic = 'force-dynamic'
export const maxDuration = 60 // Allow up to 60s for multiple API calls + AI

export async function POST(request: NextRequest) {
    try {
        const body = await request.json()
        const { client_id, quarter_id, month, year } = body

        if (!client_id || !quarter_id || !month || !year) {
            return NextResponse.json(
                { error: 'client_id, quarter_id, month, and year are required' },
                { status: 400 }
            )
        }

        console.log(`[KPI AutoFill API] Manual trigger: client=${client_id}, Q${Math.ceil(month / 3)} ${year}, month=${month}`)

        const results = await autoFillMonth(client_id, quarter_id, month, year)

        const filled = results.filter(r => r.status === 'filled').length
        const manual = results.filter(r => r.status === 'manual').length
        const noIntegration = results.filter(r => r.status === 'no_integration').length
        const errors = results.filter(r => r.status === 'error').length

        return NextResponse.json({
            success: true,
            summary: {
                total: results.length,
                filled,
                manual,
                no_integration: noIntegration,
                errors
            },
            results
        })
    } catch (err: any) {
        console.error('[KPI AutoFill API] Error:', err)
        return NextResponse.json({ error: err.message }, { status: 500 })
    }
}
