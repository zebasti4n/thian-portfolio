import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { logKpiAudit } from '@/lib/kpi/audit'
import { sendKpiNotificationEvent } from '@/lib/server/kpi-notifications'

export const dynamic = 'force-dynamic'

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

/**
 * GET /api/admin/kpis/client-config?client_id=X&year=2026&quarter=1
 * Returns:
 *  - available_kpis: KPIs from contracted components
 *  - quarter: quarter config with status/approval
 *  - monthly_metrics: configured metrics with targets and actuals
 *  - budget: client's total_budget and ads_budget_breakdown
 */
export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url)
        const clientId = searchParams.get('client_id')
        const year = searchParams.get('year')
        const quarter = searchParams.get('quarter')

        if (!clientId) {
            return NextResponse.json({ error: 'client_id is required' }, { status: 400 })
        }

        // 1. Get available KPIs from contracted components
        const { data: contractedServices } = await supabase
            .from('client_contracted_services')
            .select('component_id')
            .eq('client_id', clientId)

        const componentIds = (contractedServices || []).map((s: any) => s.component_id)

        let availableKpis: any[] = []
        if (componentIds.length > 0) {
            const { data: kpis } = await supabase
                .from('service_component_kpis')
                .select('*, service_components!inner(id, name)')
                .in('component_id', componentIds)

            availableKpis = kpis || []
        }

        // 2. Get client budget info
        const { data: clientData } = await supabase
            .from('clients')
            .select('total_budget, remaining_budget, currency, metadata')
            .eq('id', clientId)
            .maybeSingle()

        // 3. If year & quarter specified, get quarter config and metrics
        let quarterData = null
        let monthlyMetrics: any[] = []

        if (year && quarter) {
            const { data: qData } = await supabase
                .from('client_kpi_quarters')
                .select('*')
                .eq('client_id', clientId)
                .eq('year', parseInt(year))
                .eq('quarter', parseInt(quarter))
                .maybeSingle()

            quarterData = qData

            if (qData) {
                const { data: metrics } = await supabase
                    .from('client_kpi_monthly_metrics')
                    .select('*, service_component_kpis(metric, kpi_class, data_type, impact, source)')
                    .eq('quarter_id', qData.id)
                    .order('month', { ascending: true })

                monthlyMetrics = metrics || []
            }
        }

        // 4. Get all quarters for this client (for tab navigation)
        const { data: allQuarters } = await supabase
            .from('client_kpi_quarters')
            .select('id, year, quarter, status, approved_by_client, approved_by_agency')
            .eq('client_id', clientId)
            .order('year', { ascending: true })
            .order('quarter', { ascending: true })

        return NextResponse.json({
            success: true,
            available_kpis: availableKpis,
            quarter: quarterData,
            monthly_metrics: monthlyMetrics,
            all_quarters: allQuarters || [],
            budget: {
                total_budget: clientData?.total_budget || 0,
                remaining_budget: clientData?.remaining_budget || 0,
                currency: clientData?.currency,
                ads_budget_breakdown: clientData?.metadata?.ads_budget_breakdown || []
            }
        })
    } catch (err: any) {
        console.error('[KPI Client Config GET]', err)
        return NextResponse.json({ error: err.message }, { status: 500 })
    }
}

/**
 * POST /api/admin/kpis/client-config
 * Create a new quarter with monthly metrics
 * Body: {
 *   client_id, year, quarter, proposed_by,
 *   months: [{ month, metrics: [{ component_kpi_id, coeficient, target_value, is_automated?, automation_source? }] }]
 * }
 */
export async function POST(request: NextRequest) {
    try {
        const body = await request.json()
        const { client_id, year, quarter, proposed_by, months } = body

        if (!client_id || !year || !quarter) {
            return NextResponse.json({ error: 'client_id, year, and quarter are required' }, { status: 400 })
        }

        const parsedYear = parseInt(year)
        const parsedQuarter = parseInt(quarter)

        const { data: existingQuarter } = await supabase
            .from('client_kpi_quarters')
            .select('id, status, approved_by_client, approved_by_agency, year, quarter')
            .eq('client_id', client_id)
            .eq('year', parsedYear)
            .eq('quarter', parsedQuarter)
            .maybeSingle()

        const isExistingQuarter = !!existingQuarter?.id
        const shouldTreatAsModification =
            isExistingQuarter &&
            (existingQuarter.status === 'approved' || existingQuarter.approved_by_client === true || existingQuarter.approved_by_agency === true)

        const quarterPayload: any = {
            client_id,
            year: parsedYear,
            quarter: parsedQuarter,
            proposed_by,
        }

        if (!shouldTreatAsModification) {
            quarterPayload.status = 'draft'
        }

        const { data: quarterData, error: quarterError } = await supabase
            .from('client_kpi_quarters')
            .upsert(quarterPayload, { onConflict: 'client_id,year,quarter' })
            .select()
            .single()

        if (quarterError) {
            console.error('[KPI Client Config POST] Quarter error:', quarterError)
            return NextResponse.json({ error: quarterError.message }, { status: 500 })
        }

        if (months && Array.isArray(months)) {
            const { data: existingMetrics } = await supabase
                .from('client_kpi_monthly_metrics')
                .select('component_kpi_id, month, actual_value')
                .eq('quarter_id', quarterData.id)

            const existingActuals: Record<string, number | null> = {}
            ;(existingMetrics || []).forEach((m: any) => {
                existingActuals[`${m.component_kpi_id}|${m.month}`] = m.actual_value
            })

            await supabase
                .from('client_kpi_monthly_metrics')
                .delete()
                .eq('quarter_id', quarterData.id)

            const metricsToInsert: any[] = []
            for (const monthBlock of months) {
                for (const metric of (monthBlock.metrics || [])) {
                    const key = `${metric.component_kpi_id}|${monthBlock.month}`
                    metricsToInsert.push({
                        quarter_id: quarterData.id,
                        component_kpi_id: metric.component_kpi_id,
                        month: monthBlock.month,
                        coeficient: metric.coeficient || 0,
                        target_value: metric.target_value,
                        actual_value: existingActuals[key] ?? null,
                        is_automated: metric.is_automated || false,
                        automation_source: metric.automation_source || null
                    })
                }
            }

            if (metricsToInsert.length > 0) {
                const { error: metricsError } = await supabase
                    .from('client_kpi_monthly_metrics')
                    .insert(metricsToInsert)

                if (metricsError) {
                    console.error('[KPI Client Config POST] Metrics error:', metricsError)
                    return NextResponse.json({ error: metricsError.message }, { status: 500 })
                }
            }
        }

        await logKpiAudit(
            quarterData.id,
            shouldTreatAsModification ? 'targets_modified' : 'quarter_created',
            proposed_by,
            body.user_email || null,
            {
                year: parsedYear,
                quarter: parsedQuarter,
                metrics_count: months?.reduce((acc: number, m: any) => acc + (m.metrics?.length || 0), 0) || 0,
                mode: shouldTreatAsModification ? 'modification' : 'creation'
            }
        )

        const notificationResult = await sendKpiNotificationEvent({
            quarterId: quarterData.id,
            clientId: client_id,
            triggeredBy: proposed_by || null,
            event: shouldTreatAsModification ? 'kpi_modification' : 'kpi_creation',
            year: parsedYear,
            quarter: parsedQuarter,
        })

        console.info('[KPI Client Config POST] notification result', notificationResult)

        return NextResponse.json({
            success: true,
            quarter: quarterData,
            message: shouldTreatAsModification ? 'Quarter updated with metrics' : 'Quarter created with metrics',
            notification_result: notificationResult
        })
    } catch (err: any) {
        console.error('[KPI Client Config POST]', err)
        return NextResponse.json({ error: err.message }, { status: 500 })
    }
}
/**
 * PUT /api/admin/kpis/client-config
 * Update quarter config or specific metrics
 * Body: { quarter_id, ...fields } OR { metrics: [{ id, coeficient?, target_value? }] }
 */
export async function PUT(request: NextRequest) {
    try {
        const body = await request.json()

        // Update quarter-level fields
        if (body.quarter_id && !body.metrics) {
            const updateFields: any = {}
            if (body.status !== undefined) updateFields.status = body.status
            if (body.approved_by_client !== undefined) updateFields.approved_by_client = body.approved_by_client
            if (body.approved_by_agency !== undefined) updateFields.approved_by_agency = body.approved_by_agency
            if (body.rejection_comment !== undefined) updateFields.rejection_comment = body.rejection_comment
            if (body.approved_client_at !== undefined) updateFields.approved_client_at = body.approved_client_at
            if (body.approved_agency_at !== undefined) updateFields.approved_agency_at = body.approved_agency_at

            const { data, error } = await supabase
                .from('client_kpi_quarters')
                .update(updateFields)
                .eq('id', body.quarter_id)
                .select()
                .single()

            if (error) throw error
            return NextResponse.json({ success: true, quarter: data })
        }

        // Update individual metrics
        if (body.metrics && Array.isArray(body.metrics)) {
            const changedMetrics = body.metrics.map((m: any) => ({
                id: m.id,
                coeficient: m.coeficient,
                target_value: m.target_value
            }))

            for (const metric of body.metrics) {
                const updateFields: any = {}
                if (metric.coeficient !== undefined) updateFields.coeficient = metric.coeficient
                if (metric.target_value !== undefined) updateFields.target_value = metric.target_value
                if (metric.actual_value !== undefined) updateFields.actual_value = metric.actual_value
                if (metric.is_automated !== undefined) updateFields.is_automated = metric.is_automated
                if (metric.automation_source !== undefined) updateFields.automation_source = metric.automation_source

                await supabase
                    .from('client_kpi_monthly_metrics')
                    .update(updateFields)
                    .eq('id', metric.id)
            }

            // Log audit for target modifications
            if (body.quarter_id) {
                await logKpiAudit(
                    body.quarter_id,
                    'targets_modified',
                    body.user_id || null,
                    body.user_email || null,
                    { metrics_changed: changedMetrics }
                )

                const { data: qData } = await supabase
                    .from('client_kpi_quarters')
                    .select('id, client_id, year, quarter')
                    .eq('id', body.quarter_id)
                    .maybeSingle()

                if (qData?.client_id) {
                    const notificationResult = await sendKpiNotificationEvent({
                        quarterId: qData.id,
                        clientId: qData.client_id,
                        triggeredBy: body.user_id || null,
                        event: 'kpi_modification',
                        year: qData.year,
                        quarter: qData.quarter,
                    })
                }
            }

            return NextResponse.json({ success: true, message: 'Metrics updated' })
        }

        return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
    } catch (err: any) {
        console.error('[KPI Client Config PUT]', err)
        return NextResponse.json({ error: err.message }, { status: 500 })
    }
}

/**
 * DELETE /api/admin/kpis/client-config
 * Delete a quarter and all its metrics
 * Body: { quarter_id }
 */
export async function DELETE(request: NextRequest) {
    try {
        const body = await request.json()
        const { quarter_id } = body

        if (!quarter_id) {
            return NextResponse.json({ error: 'quarter_id is required' }, { status: 400 })
        }

        // Cascade delete will handle monthly_metrics
        const { error } = await supabase
            .from('client_kpi_quarters')
            .delete()
            .eq('id', quarter_id)

        if (error) throw error

        return NextResponse.json({ success: true, message: 'Quarter deleted' })
    } catch (err: any) {
        console.error('[KPI Client Config DELETE]', err)
        return NextResponse.json({ error: err.message }, { status: 500 })
    }
}



