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
 * PUT /api/admin/kpis/quarter
 * Update quarter status (propose, approve, reject)
 * Body: { quarter_id, action: 'propose'|'approve_client'|'approve_agency'|'reject', comment?, user_id? }
 */
export async function PUT(request: NextRequest) {
    try {
        const body = await request.json()
        const { quarter_id, action, comment, user_id } = body

        if (!quarter_id || !action) {
            return NextResponse.json({ error: 'quarter_id and action are required' }, { status: 400 })
        }

        const updateFields: any = {}

        switch (action) {
            case 'propose':
                updateFields.status = 'proposed'
                updateFields.proposed_by = user_id
                break

            case 'approve_client':
                updateFields.approved_by_client = true
                updateFields.approved_client_at = new Date().toISOString()
                // If agency also approved, mark as fully approved
                const { data: currentQ } = await supabase
                    .from('client_kpi_quarters')
                    .select('approved_by_agency')
                    .eq('id', quarter_id)
                    .single()
                if (currentQ?.approved_by_agency) {
                    updateFields.status = 'approved'
                }
                break

            case 'approve_agency':
                updateFields.approved_by_agency = true
                updateFields.approved_agency_at = new Date().toISOString()
                // If client also approved, mark as fully approved
                const { data: currentQ2 } = await supabase
                    .from('client_kpi_quarters')
                    .select('approved_by_client')
                    .eq('id', quarter_id)
                    .single()
                if (currentQ2?.approved_by_client) {
                    updateFields.status = 'approved'
                }
                break

            case 'reject':
                updateFields.status = 'rejected'
                updateFields.approved_by_client = false
                updateFields.rejection_comment = comment || null
                break

            default:
                return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
        }

        const { data, error } = await supabase
            .from('client_kpi_quarters')
            .update(updateFields)
            .eq('id', quarter_id)
            .select()
            .single()

        if (error) throw error

        // Log audit event
        const actionMap: Record<string, string> = {
            propose: 'quarter_proposed',
            approve_client: 'client_approved',
            approve_agency: 'agency_approved',
            reject: 'quarter_rejected'
        }
        await logKpiAudit(
            quarter_id,
            actionMap[action] as any,
            user_id,
            body.user_email || null,
            { action, comment: comment || null }
        )

        // Dispatch KPI notifications for N8N queue + in-app alerts
        if (data?.client_id) {
            if (action === 'propose') {
                await sendKpiNotificationEvent({
                    quarterId: quarter_id,
                    clientId: data.client_id,
                    triggeredBy: user_id || null,
                    event: 'kpi_approval_request',
                    comment: comment || null,
                    year: data.year,
                    quarter: data.quarter,
                })
            }

            if ((action === 'approve_client' || action === 'approve_agency') && data.status === 'approved') {
                await sendKpiNotificationEvent({
                    quarterId: quarter_id,
                    clientId: data.client_id,
                    triggeredBy: user_id || null,
                    event: 'kpi_closure',
                    year: data.year,
                    quarter: data.quarter,
                })
            }

            if (action === 'reject') {
                await sendKpiNotificationEvent({
                    quarterId: quarter_id,
                    clientId: data.client_id,
                    triggeredBy: user_id || null,
                    event: 'kpi_rejection',
                    comment: comment || null,
                    year: data.year,
                    quarter: data.quarter,
                })
            }
        }

        return NextResponse.json({
            success: true,
            quarter: data,
            message: `Quarter ${action} successfully`
        })
    } catch (err: any) {
        console.error('[KPI Quarter PUT]', err)
        return NextResponse.json({ error: err.message }, { status: 500 })
    }
}

/**
 * GET /api/admin/kpis/quarter?client_id=X
 * Get all quarters for a client
 */
export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url)
        const clientId = searchParams.get('client_id')

        if (!clientId) {
            return NextResponse.json({ error: 'client_id is required' }, { status: 400 })
        }

        const { data, error } = await supabase
            .from('client_kpi_quarters')
            .select('*')
            .eq('client_id', clientId)
            .order('year', { ascending: true })
            .order('quarter', { ascending: true })

        if (error) throw error

        return NextResponse.json({ success: true, quarters: data || [] })
    } catch (err: any) {
        console.error('[KPI Quarter GET]', err)
        return NextResponse.json({ error: err.message }, { status: 500 })
    }
}
