import { NextRequest, NextResponse } from 'next/server'
import { getUserFromRequest } from '@/lib/supabase/server'
import { pool } from '@/lib/server/db'
import { buildMonthlyReportPayload, renderMonthlyReportHtml } from '@/lib/server/monthly-reports'
import { renderMonthlyReportPdfBuffer } from '@/lib/server/monthly-report-pdf'
import { resolveClientId } from '@/lib/utils/resolveClientId'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(request: NextRequest) {
    try {
        const user = await getUserFromRequest()
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const { rows: dbUsers } = await pool.query(
            'SELECT user_type FROM users WHERE id = $1 LIMIT 1',
            [user.id]
        )

        const role = String(dbUsers[0]?.user_type || '').toLowerCase()
        const isPrivileged = ['admin', 'administrador', 'super_admin', 'agency_admin', 'company_admin', 'agente', 'agent'].includes(role)
        if (!isPrivileged) {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
        }

        const { searchParams } = new URL(request.url)
        const rawClientId = searchParams.get('clientId') || searchParams.get('client_id')
        const testEmail = searchParams.get('testEmail') || searchParams.get('test_email')
        if (!rawClientId) {
            return NextResponse.json({ error: 'clientId is required' }, { status: 400 })
        }

        const clientId = await resolveClientId(rawClientId)
        if (!clientId) {
            return NextResponse.json({ error: 'Client not found' }, { status: 404 })
        }

        const payload = await buildMonthlyReportPayload(clientId, {
            recipientOverride: testEmail,
        })
        const format = (searchParams.get('format') || 'json').toLowerCase()
        const html = renderMonthlyReportHtml(payload)

        if (format === 'html') {
            return new NextResponse(html, {
                headers: { 'Content-Type': 'text/html; charset=utf-8' },
            })
        }

        if (format === 'pdf') {
            const pdf = await renderMonthlyReportPdfBuffer(html)
            const fileName = `Informe mensual ${String(payload.client?.name || 'cliente')} - ${String(payload.report_period?.label || payload.report_month || '')}.pdf`
            return new NextResponse(pdf, {
                headers: {
                    'Content-Type': 'application/pdf',
                    'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(fileName)}`,
                },
            })
        }

        return NextResponse.json({ success: true, payload, html })
    } catch (error) {
        return NextResponse.json(
            { error: error instanceof Error ? error.message : 'Internal server error' },
            { status: 500 }
        )
    }
}
