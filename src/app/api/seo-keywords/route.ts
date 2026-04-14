import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { getUserFromRequest } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

async function checkAdmin(userId: string) {
    const { data } = await supabase
        .from('users')
        .select('user_type')
        .eq('id', userId)
        .maybeSingle()
    return data?.user_type === 'admin' || data?.user_type === 'administrador'
}

/**
 * Returns { year, month } for the previous month.
 * e.g. March 2026 → { year: 2026, month: 2 }
 */
function getPreviousMonthPeriod(): { year: number; month: number } {
    const now = new Date()
    const d = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    return { year: d.getFullYear(), month: d.getMonth() + 1 }
}

/**
 * GET /api/seo-keywords?client_id=X&period_year=YYYY&period_month=M
 * Returns keywords for the given client and period.
 * If period not specified, defaults to the previous month.
 * Also returns the list of available periods for the client.
 */
export async function GET(req: NextRequest) {
    try {
        const user = await getUserFromRequest()
        if (!user) {
            return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
        }

        const { searchParams } = new URL(req.url)
        let clientId = searchParams.get('client_id')

        // If not admin, try to use user's own client
        if (!clientId) {
            const { data: userData } = await supabase
                .from('users')
                .select('client_id, company_id')
                .eq('id', user.id)
                .maybeSingle()
            clientId = userData?.client_id || userData?.company_id
        }

        if (!clientId) {
            return NextResponse.json({ error: 'client_id requerido' }, { status: 400 })
        }

        // Resolve company_id → client.id if needed
        const resolvedClientId = await resolveClientId(clientId)

        // Period: use query param or default to previous month
        const prev = getPreviousMonthPeriod()
        const periodYear = parseInt(searchParams.get('period_year') || String(prev.year))
        const periodMonth = parseInt(searchParams.get('period_month') || String(prev.month))

        // Fetch keywords for the requested period
        const { data: keywords, error } = await supabase
            .from('client_seo_keywords')
            .select('*')
            .eq('client_id', resolvedClientId)
            .eq('period_year', periodYear)
            .eq('period_month', periodMonth)
            .order('source', { ascending: true })
            .order('created_at', { ascending: true })

        if (error) throw error

        // Fetch distinct available periods for this client (for the month selector)
        const { data: periodsRaw } = await supabase
            .from('client_seo_keywords')
            .select('period_year, period_month')
            .eq('client_id', resolvedClientId)
            .order('period_year', { ascending: false })
            .order('period_month', { ascending: false })

        // Deduplicate periods
        const seen = new Set<string>()
        const availablePeriods: { year: number; month: number }[] = []
        for (const row of periodsRaw || []) {
            const key = `${row.period_year}-${row.period_month}`
            if (!seen.has(key)) {
                seen.add(key)
                availablePeriods.push({ year: row.period_year, month: row.period_month })
            }
        }

        return NextResponse.json({
            success: true,
            keywords: keywords || [],
            availablePeriods,
            currentPeriod: { year: periodYear, month: periodMonth }
        })
    } catch (err: any) {
        console.error('Error fetching SEO keywords:', err)
        return NextResponse.json({ error: err.message }, { status: 500 })
    }
}

/**
 * POST /api/seo-keywords
 * Admin adds a manual keyword for a specific period.
 * Body: { client_id, keyword, notes?, period_year?, period_month? }
 * Defaults to prior month if period not specified.
 */
export async function POST(req: NextRequest) {
    try {
        const user = await getUserFromRequest()
        if (!user) {
            return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
        }

        const isAdmin = await checkAdmin(user.id)
        if (!isAdmin) {
            return NextResponse.json({ error: 'Solo administradores' }, { status: 403 })
        }

        const body = await req.json()
        const { client_id, keyword, notes } = body

        if (!client_id || !keyword?.trim()) {
            return NextResponse.json({ error: 'client_id y keyword son requeridos' }, { status: 400 })
        }

        const prev = getPreviousMonthPeriod()
        const periodYear: number = body.period_year ? parseInt(body.period_year) : prev.year
        const periodMonth: number = body.period_month ? parseInt(body.period_month) : prev.month

        const resolvedClientId = await resolveClientId(client_id)

        // Check manual keyword count for this period (max 10)
        const { count } = await supabase
            .from('client_seo_keywords')
            .select('id', { count: 'exact', head: true })
            .eq('client_id', resolvedClientId)
            .eq('source', 'manual')
            .eq('period_year', periodYear)
            .eq('period_month', periodMonth)

        if ((count ?? 0) >= 10) {
            return NextResponse.json({ error: 'Máximo 10 palabras clave manuales por período' }, { status: 400 })
        }

        // Check for duplicate keyword in this period
        const { data: existing } = await supabase
            .from('client_seo_keywords')
            .select('id')
            .eq('client_id', resolvedClientId)
            .ilike('keyword', keyword.trim())
            .eq('period_year', periodYear)
            .eq('period_month', periodMonth)
            .maybeSingle()

        if (existing) {
            return NextResponse.json({ error: 'Esta palabra clave ya existe en este período' }, { status: 409 })
        }

        const { data, error } = await supabase
            .from('client_seo_keywords')
            .insert({
                client_id: resolvedClientId,
                keyword: keyword.trim(),
                source: 'manual',
                status: 'active',
                notes: notes || null,
                created_by: user.id,
                period_year: periodYear,
                period_month: periodMonth,
            })
            .select()
            .single()

        if (error) throw error

        return NextResponse.json({ success: true, keyword: data })
    } catch (err: any) {
        console.error('Error adding SEO keyword:', err)
        return NextResponse.json({ error: err.message }, { status: 500 })
    }
}

/**
 * DELETE /api/seo-keywords?id=X
 * Admin deletes a keyword by its UUID.
 */
export async function DELETE(req: NextRequest) {
    try {
        const user = await getUserFromRequest()
        if (!user) {
            return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
        }

        const isAdmin = await checkAdmin(user.id)
        if (!isAdmin) {
            return NextResponse.json({ error: 'Solo administradores' }, { status: 403 })
        }

        const { searchParams } = new URL(req.url)
        const id = searchParams.get('id')

        if (!id) {
            return NextResponse.json({ error: 'id requerido' }, { status: 400 })
        }

        const { error } = await supabase
            .from('client_seo_keywords')
            .delete()
            .eq('id', id)

        if (error) throw error

        return NextResponse.json({ success: true })
    } catch (err: any) {
        console.error('Error deleting SEO keyword:', err)
        return NextResponse.json({ error: err.message }, { status: 500 })
    }
}

/**
 * Resolves a client_id that might be either a clients.id or a company_id.
 * Returns the actual clients.id.
 */
async function resolveClientId(clientId: string): Promise<string> {
    // Try direct match
    const { data: direct } = await supabase
        .from('clients')
        .select('id')
        .eq('id', clientId)
        .maybeSingle()
    if (direct) return direct.id

    // Fallback: maybe it's a company_id
    const { data: byCompany } = await supabase
        .from('clients')
        .select('id')
        .eq('company_id', clientId)
        .maybeSingle()
    if (byCompany) return byCompany.id

    // Return as-is (will fail DB constraint if invalid, which is the right behavior)
    return clientId
}
