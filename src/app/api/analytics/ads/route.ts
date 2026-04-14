import { NextRequest, NextResponse } from 'next/server'
import { getUserFromRequest } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { getMetaAdsMetrics, verifyMetaToken } from '@/lib/meta/meta'
import { resolveClientId } from '@/lib/utils/resolveClientId'

export async function GET(request: NextRequest) {
    try {
        // 1. Verify user is authenticated
        const user = await getUserFromRequest()
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        // 2. Get query params
        const { searchParams } = new URL(request.url)
        const rawClientId = searchParams.get('clientId') || searchParams.get('cid')
        const from = searchParams.get('from') || '30daysAgo'

        // 3. Resolve clientId to UUID if needed
        const clientId = await resolveClientId(rawClientId)

        // 4. Calculate date range
        const endDate = new Date().toISOString().split('T')[0]
        let startDate: string

        if (/^\d{4}-\d{2}-\d{2}$/.test(from)) {
            // Direct YYYY-MM-DD format (e.g. thisMonth sends first of month)
            startDate = from
        } else if (from === '7daysAgo') {
            const start = new Date()
            start.setDate(start.getDate() - 7)
            startDate = start.toISOString().split('T')[0]
        } else if (from === '30daysAgo') {
            const start = new Date()
            start.setDate(start.getDate() - 30)
            startDate = start.toISOString().split('T')[0]
        } else if (from === '1monthAgo') {
            const start = new Date()
            start.setMonth(start.getMonth() - 1)
            start.setDate(1)
            const end = new Date()
            end.setDate(0) // Last day of previous month
            startDate = start.toISOString().split('T')[0]
        } else if (from === '90daysAgo') {
            const start = new Date()
            start.setDate(start.getDate() - 90)
            startDate = start.toISOString().split('T')[0]
        } else {
            const start = new Date()
            start.setDate(start.getDate() - 30)
            startDate = start.toISOString().split('T')[0]
        }

        // 5. Get client's Meta Ad Account ID
        let adAccountId: string | null = null

        if (clientId) {
            const { data: client } = await supabaseAdmin
                .from('clients')
                .select('meta_ad_account_id')
                .eq('id', clientId)
                .single()

            adAccountId = client?.meta_ad_account_id
        }

        if (!adAccountId) {
            return NextResponse.json({
                error: 'No Meta Ad Account configured for this client',
                meta: null
            })
        }


        // 5. Verify token is valid
        const tokenStatus = await verifyMetaToken()
        if (!tokenStatus.valid) {
            return NextResponse.json({
                error: 'Meta token is invalid or expired',
                tokenError: tokenStatus.error,
                meta: null
            }, { status: 401 })
        }

        // 6. Fetch Meta Ads data
        const metaData = await getMetaAdsMetrics(adAccountId, startDate, endDate)

        return NextResponse.json({
            meta: metaData,
            dateRange: {
                start: startDate,
                end: endDate
            }
        })

    } catch (error) {
        console.error('Meta Ads API Error:', error)
        return NextResponse.json({
            error: error instanceof Error ? error.message : 'Failed to fetch Meta Ads data',
            meta: null
        }, { status: 500 })
    }
}
