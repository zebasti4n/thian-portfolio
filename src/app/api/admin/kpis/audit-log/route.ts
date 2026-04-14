import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export const dynamic = 'force-dynamic'

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

/**
 * GET /api/admin/kpis/audit-log?quarter_id=X
 * Get all audit log events for a specific quarter, ordered by most recent first
 */
export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url)
        const quarterId = searchParams.get('quarter_id')

        if (!quarterId) {
            return NextResponse.json({ error: 'quarter_id is required' }, { status: 400 })
        }

        const { data, error } = await supabase
            .from('kpi_audit_log')
            .select('*')
            .eq('quarter_id', quarterId)
            .order('created_at', { ascending: false })

        if (error) throw error

        return NextResponse.json({ success: true, logs: data || [] })
    } catch (err: any) {
        console.error('[KPI Audit Log GET]', err)
        return NextResponse.json({ error: err.message }, { status: 500 })
    }
}
