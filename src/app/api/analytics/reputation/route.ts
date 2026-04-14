import { NextRequest, NextResponse } from 'next/server'
import { getUserFromRequest } from '@/lib/supabase/server'
import { getBusinessProfileReviews } from '@/lib/google/business'
import { getFacebookReviews } from '@/lib/meta/social'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { resolveClientId } from '@/lib/utils/resolveClientId'
import { verifyMetaToken } from '@/lib/meta/meta'

export async function GET(request: NextRequest) {
    try {
        // 1. Verify user
        const user = await getUserFromRequest()
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        // 2. Get client ID
        const { searchParams } = new URL(request.url)
        const rawClientId = searchParams.get('clientId') || searchParams.get('cid')
        const clientId = await resolveClientId(rawClientId)

        if (!clientId) {
            return NextResponse.json({ error: 'Client ID required' }, { status: 400 })
        }

        // 3. Fetch Tokens/IDs in parallel
        const { data: client } = await supabaseAdmin
            .from('clients')
            .select('meta_page_id, google_business_location_id')
            .eq('id', clientId)
            .single()

        const gbpPromise = getBusinessProfileReviews(clientId, client?.google_business_location_id)

        let fbPromise: ReturnType<typeof getFacebookReviews> = Promise.resolve(null)
        if (client?.meta_page_id) {
            const tokenStatus = await verifyMetaToken()
            if (tokenStatus.valid) {
                // Use system token or stored token? Usually system token for simple page reads if app installed
                // logic in verifyMetaToken uses process.env.META_SYSTEM_USER_TOKEN
                const token = process.env.META_SYSTEM_USER_TOKEN || ''
                fbPromise = getFacebookReviews(client.meta_page_id, token)
            }
        }

        const [gbpData, fbData] = await Promise.all([gbpPromise, fbPromise])

        // 4. Combine Data
        const allReviews = [
            ...(gbpData?.reviews || []),
            ...(fbData?.reviews || [])
        ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())

        // Recalculate global average
        let totalSum = 0
        let totalCount = 0

        if (gbpData?.summary) {
            totalSum += (gbpData.summary.averageRating * gbpData.summary.totalReviews)
            totalCount += gbpData.summary.totalReviews
        }

        if (fbData?.summary) {
            totalSum += (fbData.summary.averageRating * fbData.summary.totalReviews)
            totalCount += fbData.summary.totalReviews
        }

        const globalAvg = totalCount > 0 ? totalSum / totalCount : 0

        const response = {
            summary: {
                totalReviews: totalCount,
                averageRating: Number(globalAvg.toFixed(1))
            },
            sources: {
                google: gbpData?.summary || { totalReviews: 0, averageRating: 0 },
                facebook: fbData?.summary || { totalReviews: 0, averageRating: 0 }
            },
            reviews: allReviews
        }

        return NextResponse.json(response)

    } catch (error) {
        console.error('Reputation API Error:', error)
        return NextResponse.json({
            error: 'Failed to fetch reputation data',
            details: error instanceof Error ? error.message : 'Unknown error'
        }, { status: 500 })
    }
}
