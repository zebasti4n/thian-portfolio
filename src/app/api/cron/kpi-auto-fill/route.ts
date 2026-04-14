/**
 * CRON: GET /api/cron/kpi-auto-fill
 * 
 * Scheduled to run on the 3rd day of each month.
 * Automatically fills actual values for all active KPI quarters using integration data.
 * 
 * For Vercel Cron: add to vercel.json:
 * {
 *   "crons": [
 *     {
 *       "path": "/api/cron/kpi-auto-fill",
 *       "schedule": "0 8 3 * *"
 *     }
 *   ]
 * }
 * 
 * Protected by CRON_SECRET header check.
 */

import { NextRequest, NextResponse } from 'next/server'
import { autoFillAllClients } from '@/lib/kpi/auto-fill'

export const dynamic = 'force-dynamic'
export const maxDuration = 300 // Up to 5 minutes for processing all clients

export async function GET(request: NextRequest) {
    try {
        // Verify cron secret (optional security layer)
        const authHeader = request.headers.get('authorization')
        const cronSecret = process.env.CRON_SECRET

        // If CRON_SECRET is set, enforce it
        if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        console.log('[KPI AutoFill Cron] Starting daily auto-fill...')

        const allResults = await autoFillAllClients()

        // Summary stats
        let totalFilled = 0
        let totalManual = 0
        let totalErrors = 0

        for (const clientResult of allResults) {
            totalFilled += clientResult.results.filter(r => r.status === 'filled').length
            totalManual += clientResult.results.filter(r => r.status === 'manual').length
            totalErrors += clientResult.results.filter(r => r.status === 'error').length
        }

        console.log(`[KPI AutoFill Cron] Complete: ${allResults.length} clients, ${totalFilled} filled, ${totalManual} manual, ${totalErrors} errors`)

        return NextResponse.json({
            success: true,
            clients_processed: allResults.length,
            summary: {
                total_filled: totalFilled,
                total_manual: totalManual,
                total_errors: totalErrors
            },
            details: allResults
        })
    } catch (err: any) {
        console.error('[KPI AutoFill Cron] Error:', err)
        return NextResponse.json({ error: err.message }, { status: 500 })
    }
}
