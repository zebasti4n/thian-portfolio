
import { google } from 'googleapis'
import { supabaseAdmin } from '@/lib/supabase/admin'

const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    'http://localhost:3000/api/auth/google/callback'
)

const businessProfile = google.mybusinessbusinessinformation('v1')
const businessAccount = google.mybusinessaccountmanagement('v1')

export interface GoogleReview {
    reviewId: string
    reviewer: {
        displayName: string
        profilePhotoUrl?: string
    }
    starRating: string
    comment: string
    createTime: string
    updateTime: string
    reviewReply?: {
        comment: string
        updateTime: string
    }
}

export interface BusinessLocation {
    name: string // resource name like locations/123456
    title: string
    storeCode?: string
    totalReviewCount: number
    averageRating: number
}

// Helper to get Locations
export async function getBusinessLocations(companyId: string) {
    try {
        // 1. Get Access Token
        // 1. Get Access Token
        // Search by either company_id or client_id (since we pass clientId here usually)
        const { data: tokenData } = await supabaseAdmin
            .from('integration_tokens')
            .select('access_token, refresh_token')
            .eq('provider', 'google')
            .or(`company_id.eq.${companyId},client_id.eq.${companyId}`)
            .order('updated_at', { ascending: false }) // Get latest if duplicates
            .limit(1)
            .maybeSingle()

        if (!tokenData) return { error: 'No token found' }

        // Set Credentials
        oauth2Client.setCredentials({
            access_token: tokenData.access_token,
            refresh_token: tokenData.refresh_token
        })

        // 2. Get Account ID
        const accountsRes = await businessAccount.accounts.list({
            auth: oauth2Client
        })

        const accounts = accountsRes.data.accounts
        if (!accounts || accounts.length === 0) {
            return { error: 'No accounts found' }
        }

        const accountName = accounts[0].name // "accounts/12345..."
        if (!accountName) return { error: 'Invalid account name' }

        // 3. Get Locations
        const locationsRes = await businessProfile.accounts.locations.list({
            parent: accountName,
            readMask: 'name,title,storeCode,metadata',
            auth: oauth2Client,
        })

        const locations = locationsRes.data.locations || []

        return {
            locations,
            accountName
        }

    } catch (error) {
        console.error('Error fetching Google Business locations:', error)
        return { error: 'Failed to fetch locations' }
    }
}

export async function getBusinessProfileReviews(companyId: string, specificLocationId?: string | null) {
    try {
        const result = await getBusinessLocations(companyId)

        if ('error' in result) {
            console.warn(`[GBP] Error: ${result.error}`)
            return null
        }

        const { locations, accountName } = result

        if (!locations || locations.length === 0) {
            return {
                summary: { totalReviews: 0, averageRating: 0 },
                reviews: []
            }
        }

        let allReviews: GoogleReview[] = []

        // If specificLocationId is provided, filter or find just that one
        // Note: specificLocationId might be just the numeric ID or the full resource name?
        // Let's assume passed ID is the short ID "12345". specificLocationId from DB is usually "12345" if we stored it that way,
        // or "locations/12345". The UI will save whatever we provide.
        // Let's assume we save "locations/12345" or just "12345".
        // The API returns locations[].name = "locations/12345".

        let targetLocations = locations

        if (specificLocationId) {
            // specificLocationId could be "locations/12345" or "12345"
            const shortId = specificLocationId.replace('locations/', '')
            targetLocations = locations.filter(l => l.name?.endsWith('/' + shortId) || l.name === specificLocationId)

            if (targetLocations.length === 0) console.warn(`[GBP] Specific location ${specificLocationId} not found in list.`)
        }

        for (const loc of targetLocations) {
            if (!loc.name) continue

            try {
                // Construct v4 name
                // loc.name is "locations/12345"
                const locationId = loc.name.split('/')[1]
                const v4Name = `${accountName}/locations/${locationId}`

                const reviewsUrl = `https://mybusiness.googleapis.com/v4/${v4Name}/reviews`

                const res = await oauth2Client.request({ url: reviewsUrl })
                const data = res.data as any

                if (data.reviews) {
                    allReviews = allReviews.concat(data.reviews)
                }

            } catch (err) {
                console.error(`Error fetching reviews for location ${loc.name}:`, err)
            }
        }

        // Calculate Average
        const validReviews = allReviews.filter(r => ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE'].includes(r.starRating))

        const starMap: Record<string, number> = {
            'ONE': 1, 'TWO': 2, 'THREE': 3, 'FOUR': 4, 'FIVE': 5
        }

        const sum = validReviews.reduce((acc, r) => acc + (starMap[r.starRating] || 0), 0)
        const avg = validReviews.length > 0 ? sum / validReviews.length : 0

        return {
            summary: {
                totalReviews: validReviews.length,
                averageRating: Number(avg.toFixed(1))
            },
            reviews: validReviews.map(r => ({
                id: r.reviewId,
                author: r.reviewer.displayName,
                avatar: r.reviewer.profilePhotoUrl,
                rating: starMap[r.starRating] || 0,
                comment: r.comment,
                date: r.createTime,
                source: 'google'
            }))
        }

    } catch (error) {
        console.error('Google Business Profile Error:', error)
        return null
    }
}
