import { NextRequest, NextResponse } from 'next/server'
import { getUserFromRequest } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { getMetaSocialMetrics } from '@/lib/meta/social'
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
        const rawClientId = searchParams.get('cid') || searchParams.get('clientId')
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

        // 5. Get client's Facebook Page ID, Instagram Account ID, and Page Access Token
        let facebookPageId: string | null = null
        let instagramAccountId: string | null = null
        let pageAccessToken: string | undefined = undefined

        if (clientId) {
            const { data: client } = await supabaseAdmin
                .from('clients')
                .select('meta_page_id, instagram_account_id, meta_page_access_token')
                .eq('id', clientId)
                .single()

            facebookPageId = client?.meta_page_id
            instagramAccountId = client?.instagram_account_id
            pageAccessToken = client?.meta_page_access_token || undefined

        }

        if (!facebookPageId && !instagramAccountId) {
            return NextResponse.json({
                error: 'No Facebook Page or Instagram Account configured for this client',
                data: null
            })
        }

        // 5. Fetch Social Media data
        const socialData = await getMetaSocialMetrics(
            facebookPageId || '',
            instagramAccountId,
            startDate,
            endDate,
            pageAccessToken // Pass the Page Access Token for full insights
        )

        return NextResponse.json({
            data: socialData,
            dateRange: {
                start: startDate,
                end: endDate
            }
        })

    } catch (error) {
        console.error('Social Analytics API Error:', error)
        return NextResponse.json({
            error: error instanceof Error ? error.message : 'Failed to fetch social media data',
            data: null
        }, { status: 500 })
    }
}
