import { NextRequest, NextResponse } from 'next/server'
import { getUserFromRequest } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { getWebMetrics, getTotalKeyEvents } from '@/lib/google/ga4'
import { getMetaAdsMetrics } from '@/lib/meta/meta'
import { getSearchMetrics } from '@/lib/google/gsc'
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

        // Default to 'thisMonth' logic
        const now = new Date()
        const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
        const startDate = firstDayOfMonth.toISOString().split('T')[0]
        const endDate = now.toISOString().split('T')[0]

        // 3. Resolve clientId — same logic as funnels/data
        const clientId = await resolveClientId(rawClientId)
        if (!clientId) {
            return NextResponse.json({ error: 'Client not found' }, { status: 404 })
        }

        // 4. Get Client Configuration — same columns as funnels/data (NO 'uuid' column)
        const { data: client } = await supabaseAdmin
            .from('clients')
            .select('meta_ad_account_id, ga4_property_id, gsc_domain, company_id')
            .eq('id', clientId)
            .single()

        if (!client) {
            return NextResponse.json({ error: 'Client config not found' }, { status: 404 })
        }

        // 5. Resolve Agency ID (for Google Tokens) — same logic as funnels/data
        let agencyId = user.user_metadata?.company_id
        if (!agencyId) {
            const { data: u } = await supabaseAdmin.from('users').select('company_id').eq('id', user.id).single()
            agencyId = u?.company_id
        }

        // If agencyId is not a UUID, resolve via integration_tokens
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(agencyId || '')
        if (agencyId && !isUuid) {
            const { data: tokenCompany } = await supabaseAdmin
                .from('integration_tokens')
                .select('company_id')
                .eq('provider', 'google')
                .ilike('scope', '%analytics.readonly%')
                .not('company_id', 'is', null)
                .limit(1)
                .maybeSingle()
            if (tokenCompany?.company_id) agencyId = tokenCompany.company_id
        }

        if (!agencyId) agencyId = client.company_id

        // Initialize default values
        let data = {
            visitors: 0,
            conversions: 0,
            reach: 0,
            topChannel: 'N/A'
        }

        // Parallel Requests
        const promises = []

        // --- GA4 Requests (Visitors, Conversions, Channels) ---
        if (client.ga4_property_id && agencyId) {
            promises.push(
                getWebMetrics(agencyId, client.ga4_property_id, startDate, endDate, clientId)
                    .then(res => {
                        if (res?.totals?.users) data.visitors = res.totals.users
                        const sources = res?.acquisition?.sources
                        if (sources && sources.length > 0) {
                            const top = sources.sort((a: any, b: any) => b.sessions - a.sessions)[0]
                            data.topChannel = top.source
                        }
                    })
                    .catch(err => console.error('Widget GA4 Metrics Error:', err))
            )

            promises.push(
                getTotalKeyEvents(agencyId, client.ga4_property_id, startDate, endDate, clientId)
                    .then(count => {
                        if (count !== null) data.conversions = count
                    })
                    .catch(err => console.error('Widget GA4 KeyEvents Error:', err))
            )
        }

        // --- Meta Ads Request (Reach) ---
        if (client.meta_ad_account_id) {
            promises.push(
                getMetaAdsMetrics(client.meta_ad_account_id, startDate, endDate)
                    .then(res => {
                        if (res?.totals?.reach) data.reach += res.totals.reach
                    })
                    .catch(e => console.warn('Widget Meta Ads Error:', e.message))
            )
        }

        // --- GSC Request (Reach/Impressions) ---
        if (client.gsc_domain && agencyId) {
            promises.push(
                getSearchMetrics(agencyId, client.gsc_domain, startDate, endDate, clientId)
                    .then(res => {
                        if (res?.totals?.impressions) data.reach += res.totals.impressions
                    })
                    .catch(e => console.warn('Widget GSC Error:', e.message))
            )
        }

        await Promise.allSettled(promises)

        return NextResponse.json(data)

    } catch (error) {
        console.error('Analytics Widget API Error:', error)
        return NextResponse.json({
            error: error instanceof Error ? error.message : 'Failed to fetch widget data'
        }, { status: 500 })
    }
}
