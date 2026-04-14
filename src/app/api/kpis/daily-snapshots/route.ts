/**
 * KPI Daily Snapshots API
 * POST: Upsert a daily value for a metric (admin only)
 * GET: Return all snapshots for a given metric
 */

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { getUserFromRequest } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(request: NextRequest) {
    try {
        const user = await getUserFromRequest()
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const { searchParams } = new URL(request.url)
        const metricId = searchParams.get('metricId')

        if (!metricId) {
            return NextResponse.json({ error: 'metricId required' }, { status: 400 })
        }

        const { data, error } = await supabase
            .from('kpi_metric_daily_snapshots')
            .select('id, metric_id, snapshot_date, value')
            .eq('metric_id', metricId)
            .order('snapshot_date', { ascending: true })

        if (error) throw error

        return NextResponse.json({ snapshots: data || [] })
    } catch (error) {
        console.error('[DailySnapshots GET] Error:', error)
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
}

export async function POST(request: NextRequest) {
    try {
        const user = await getUserFromRequest()
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        // Verify admin
        const { data: userData } = await supabase
            .from('users')
            .select('user_type')
            .eq('id', user.id)
            .maybeSingle()

        const isAdmin = userData?.user_type === 'admin' || userData?.user_type === 'administrador'
        if (!isAdmin) {
            return NextResponse.json({ error: 'Solo administradores pueden registrar datos' }, { status: 403 })
        }

        const body = await request.json()
        const { metricId, date, value } = body

        if (!metricId || !date || value === undefined || value === null) {
            return NextResponse.json({ error: 'metricId, date y value son requeridos' }, { status: 400 })
        }

        // Validate date format YYYY-MM-DD
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
            return NextResponse.json({ error: 'Formato de fecha inválido. Use YYYY-MM-DD' }, { status: 400 })
        }

        const numericValue = parseFloat(value)
        if (isNaN(numericValue)) {
            return NextResponse.json({ error: 'El valor debe ser un número' }, { status: 400 })
        }

        // Upsert: if a snapshot for this metric+date already exists, update it
        const { data: existing } = await supabase
            .from('kpi_metric_daily_snapshots')
            .select('id')
            .eq('metric_id', metricId)
            .eq('snapshot_date', date)
            .maybeSingle()

        let result
        if (existing) {
            const { data, error } = await supabase
                .from('kpi_metric_daily_snapshots')
                .update({ value: numericValue })
                .eq('id', existing.id)
                .select()
                .single()
            if (error) throw error
            result = data
        } else {
            const { data, error } = await supabase
                .from('kpi_metric_daily_snapshots')
                .insert({
                    metric_id: metricId,
                    snapshot_date: date,
                    value: numericValue
                })
                .select()
                .single()
            if (error) throw error
            result = data
        }

        // Also update the actual_value on the monthly metric to keep it in sync
        // actual_value = latest cumulative value (last snapshot's value)
        const { data: latestSnap } = await supabase
            .from('kpi_metric_daily_snapshots')
            .select('value')
            .eq('metric_id', metricId)
            .order('snapshot_date', { ascending: false })
            .limit(1)
            .maybeSingle()

        if (latestSnap) {
            await supabase
                .from('client_kpi_monthly_metrics')
                .update({ actual_value: latestSnap.value })
                .eq('id', metricId)
        }

        console.log(`[DailySnapshots POST] Upserted snapshot for metric ${metricId} on ${date}: ${numericValue}`)

        return NextResponse.json({ success: true, snapshot: result })
    } catch (error) {
        console.error('[DailySnapshots POST] Error:', error)
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
}
