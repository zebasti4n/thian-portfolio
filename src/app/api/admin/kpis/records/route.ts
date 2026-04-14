import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { logKpiAudit } from '@/lib/kpi/audit'

export const dynamic = 'force-dynamic'

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

/**
 * POST /api/admin/kpis/records
 * Register/update actual values for monthly metrics
 * Body: { records: [{ metric_id, actual_value }] }
 */
export async function POST(request: NextRequest) {
    try {
        const body = await request.json()
        const { records } = body

        if (!records || !Array.isArray(records) || records.length === 0) {
            return NextResponse.json({ error: 'records array is required' }, { status: 400 })
        }

        const results: any[] = []

        for (const record of records) {
            if (!record.metric_id) continue

            const { data, error } = await supabase
                .from('client_kpi_monthly_metrics')
                .update({ actual_value: record.actual_value })
                .eq('id', record.metric_id)
                .select()
                .single()

            if (error) {
                console.error(`[KPI Records] Error updating metric ${record.metric_id}:`, error)
                results.push({ metric_id: record.metric_id, error: error.message })
            } else {
                results.push({ metric_id: record.metric_id, success: true, data })
            }
        }

        // Log audit event — resolve quarter_id from the first successful result
        const firstSuccess = results.find(r => r.success && r.data)
        if (firstSuccess?.data?.quarter_id) {
            await logKpiAudit(
                firstSuccess.data.quarter_id,
                'actuals_updated',
                body.user_id || null,
                body.user_email || null,
                {
                    records_updated: records.map((r: any) => ({
                        metric_id: r.metric_id,
                        actual_value: r.actual_value
                    }))
                }
            )
        }

        return NextResponse.json({ success: true, results })
    } catch (err: any) {
        console.error('[KPI Records POST]', err)
        return NextResponse.json({ error: err.message }, { status: 500 })
    }
}

/**
 * GET /api/admin/kpis/records?quarter_id=X
 * Get all records for a quarter
 */
export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url)
        const quarterId = searchParams.get('quarter_id')

        if (!quarterId) {
            return NextResponse.json({ error: 'quarter_id is required' }, { status: 400 })
        }

        const { data, error } = await supabase
            .from('client_kpi_monthly_metrics')
            .select('*, service_component_kpis(metric, kpi_class, data_type, impact, source)')
            .eq('quarter_id', quarterId)
            .order('month', { ascending: true })

        if (error) throw error

        return NextResponse.json({ success: true, records: data || [] })
    } catch (err: any) {
        console.error('[KPI Records GET]', err)
        return NextResponse.json({ error: err.message }, { status: 500 })
    }
}
