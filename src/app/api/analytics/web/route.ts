import { NextResponse } from 'next/server'
import { getUserFromRequest } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { getWebMetrics } from '@/lib/google/ga4'
import { getSearchMetrics } from '@/lib/google/gsc'
import { resolveClientId } from '@/lib/utils/resolveClientId'

export async function GET(request: Request) {
    try {
        const user = await getUserFromRequest()
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        // Identify Target ID (Client ID)
        let targetId = user.user_metadata?.client_id

        // Get query params
        const { searchParams } = new URL(request.url)
        const overrideId = searchParams.get('cid')

        // Allow override for admin, agent, or client
        if (overrideId) {
            const { data: userData } = await supabaseAdmin
                .from('users')
                .select('user_type')
                .eq('id', user.id)
                .single()

            if (userData?.user_type === 'administrador' || userData?.user_type === 'admin' || userData?.user_type === 'cliente' || userData?.user_type === 'agente') {
                targetId = overrideId
            }
        }

        // Fallback: If no client_id in metadata, fetch from DB
        if (!targetId) {
            const { data: userData } = await supabaseAdmin
                .from('users')
                .select('client_id, company_id, user_type')
                .eq('id', user.id)
                .single()

            targetId = userData?.client_id || userData?.company_id

            // If still no targetId and user is Admin, default to the most recent Client
            if (!targetId && (userData?.user_type === 'administrador' || userData?.user_type === 'admin')) {
                const { data: latestClient } = await supabaseAdmin
                    .from('clients')
                    .select('id')
                    .order('created_at', { ascending: false })
                    .limit(1)
                    .single()

                if (latestClient) targetId = latestClient.id
            }
        }

        if (!targetId) {
            return NextResponse.json({ error: 'No client assigned to this user' }, { status: 400 })
        }

        // Resolve targetId to actual UUID if it's a company slug
        const resolvedClientId = await resolveClientId(targetId)
        if (!resolvedClientId) {
            return NextResponse.json({ error: 'Could not resolve client ID' }, { status: 400 })
        }

        // Get GA4 Property ID from CLIENTS table
        const { data: clientConfig, error } = await supabaseAdmin
            .from('clients')
            .select('ga4_property_id, gsc_domain, company_id')
            .eq('id', resolvedClientId)
            .single()

        if (error || !clientConfig || !clientConfig.ga4_property_id) {
            return NextResponse.json({ error: 'GA4 Property ID not configured for this client' }, { status: 404 })
        }

        const from = searchParams.get('from') || '30daysAgo'
        const to = searchParams.get('to') || 'today'

        // Get agency ID for token lookup
        // First try user's company_id, then fall back to any company with a Google OAuth token
        let agencyId = user.user_metadata?.company_id
        if (!agencyId) {
            const { data: u } = await supabaseAdmin.from('users').select('company_id').eq('id', user.id).single()
            agencyId = u?.company_id
        }

        // CRITICAL FIX: Ensure agencyId is a UUID. If it's a slug (e.g. from metadata), resolve it.
        // The users table may store a slug like 'company_guido' instead of a UUID.
        // We need to find the actual company UUID from integration_tokens.
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(agencyId)
        if (agencyId && !isUuid) {
            console.log(`[WebAnalytics] agencyId "${agencyId}" is not a UUID, looking for Google token...`)
            
            // Since the user's company_id is a slug, we cannot use it directly.
            // Instead, find ANY company that has a Google OAuth token with analytics scope.
            // This works because typically only the admin/agency connects Google OAuth.
            const { data: tokenCompany } = await supabaseAdmin
                .from('integration_tokens')
                .select('company_id')
                .eq('provider', 'google')
                .ilike('scope', '%analytics.readonly%')
                .not('company_id', 'is', null)
                .limit(1)
                .maybeSingle()

            if (tokenCompany?.company_id) {
                console.log(`[WebAnalytics] Resolved agencyId to token owner: ${tokenCompany.company_id}`)
                agencyId = tokenCompany.company_id
            } else {
                console.log(`[WebAnalytics] No Google token with analytics scope found`)
            }
        }

        // If agencyId is a valid UUID, verify it has a Google OAuth token
        if (agencyId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(agencyId)) {
            const { data: hasToken } = await supabaseAdmin
                .from('integration_tokens')
                .select('company_id')
                .eq('company_id', agencyId)
                .eq('provider', 'google')
                .maybeSingle()

            // If no token found for this specific company, find any agency with Google OAuth
            if (!hasToken) {
                console.log(`[WebAnalytics] No token for company ${agencyId}, searching for any Google token...`)
                const { data: tokenCompany } = await supabaseAdmin
                    .from('integration_tokens')
                    .select('company_id')
                    .eq('provider', 'google')
                    .ilike('scope', '%analytics.readonly%')
                    .not('company_id', 'is', null)
                    .limit(1)
                    .maybeSingle()

                if (tokenCompany?.company_id) {
                    console.log(`[WebAnalytics] Using agency token from: ${tokenCompany.company_id}`)
                    agencyId = tokenCompany.company_id
                }
            }
        }

        if (!agencyId) {
            return NextResponse.json({ error: 'No agency context found' }, { status: 400 })
        }

        // Verify we actually found a valid token source
        // We check for tokens owned by the Agency (companyId) OR the Client (clientId)
        let query = supabaseAdmin
            .from('integration_tokens')
            .select('id')
            .eq('provider', 'google')

        if (resolvedClientId) {
            query = query.or(`company_id.eq.${agencyId},client_id.eq.${resolvedClientId}`)
        } else {
            query = query.eq('company_id', agencyId)
        }

        const { data: verifyToken } = await query.limit(1).maybeSingle()

        if (!verifyToken) {
            console.log(`[WebAnalytics] No Google OAuth token found for agency: ${agencyId} or client: ${resolvedClientId}`)
            return NextResponse.json({
                ga4: null,
                gsc: null,
                status: 'not_configured',
                message: 'Google integration not configured'
            })
        }


        // Fetch Metrics in parallel
        // Pass resolvedClientId to allow checking for client-specific tokens
        const [ga4Data, gscData] = await Promise.all([
            getWebMetrics(agencyId, clientConfig.ga4_property_id, from, to, resolvedClientId),
            clientConfig.gsc_domain ? getSearchMetrics(agencyId, clientConfig.gsc_domain, from, to, resolvedClientId) : Promise.resolve(null)
        ])

        return NextResponse.json({
            ga4: ga4Data,
            gsc: gscData
        })

    } catch (err: any) {
        console.error('Error in GET /api/analytics/web:', err)
        return NextResponse.json(
            { error: err.message || 'Error fetching analytics data' },
            { status: 500 }
        )
    }
}
