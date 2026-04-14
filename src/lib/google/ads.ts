import { GoogleAdsApi, enums } from 'google-ads-api'
import { supabaseAdmin } from '@/lib/supabase/admin'

const CLIENT_ID = process.env.GOOGLE_CLIENT_ID!
const CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET!
const DEVELOPER_TOKEN = process.env.GOOGLE_ADS_DEVELOPER_TOKEN!

// Simple client wrapper without the heavy library for now to get started
// We'll use direct REST calls if the library proves too complex to type in this environment
// Actually, let's use googleapis since it's already installed and supports ads

import { google } from 'googleapis'

export async function getGoogleAdsMetrics(
    companyId: string,
    customerId: string, // The specific ad account ID (123-456-7890)
    startDate: string, // YYYY-MM-DD
    endDate: string,   // YYYY-MM-DD
    clientId?: string
) {
    try {
        if (!DEVELOPER_TOKEN) {
            console.warn('[GoogleAds] Developer Token missing.')
            return null
        }

        // 1. Get Access Token and Refresh Token
        let query = supabaseAdmin
            .from('integration_tokens')
            .select('access_token, refresh_token, scope')
            .eq('provider', 'google')

        if (clientId) {
            query = query.or(`company_id.eq.${companyId},client_id.eq.${clientId}`)
        } else {
            query = query.eq('company_id', companyId)
        }

        // Look for tokens that likely have ads permission
        // Note: The scope string in DB might be long, check for adwords or just pick the most recent valid one
        const { data: tokenData } = await query
            .order('updated_at', { ascending: false })
            .limit(1)
            .maybeSingle()

        if (!tokenData || !tokenData.refresh_token) {
            console.warn('[GoogleAds] No refresh token found for:', { companyId, clientId })
            return null
        }

        // 2. Set Credentials
        const auth = new google.auth.OAuth2(
            CLIENT_ID,
            CLIENT_SECRET
        )

        auth.setCredentials({
            access_token: tokenData.access_token,
            refresh_token: tokenData.refresh_token
        })

        // 3. Make Request using fetch directly to Google Ads API REST interface
        // because googleapis library for ads is often versioned weirdly (v16, v17 etc)
        // Endpoint: https://googleads.googleapis.com/v17/customers/{customerId}/googleAds:searchStream

        const cleanCustomerId = customerId.replace(/-/g, '')
        const url = `https://googleads.googleapis.com/v17/customers/${cleanCustomerId}/googleAds:search`

        const query_gaql = `
            SELECT 
                campaign.id, 
                campaign.name, 
                campaign.status,
                metrics.cost_micros, 
                metrics.impressions, 
                metrics.clicks, 
                metrics.ctr, 
                metrics.average_cpc, 
                metrics.conversions, 
                metrics.conversions_value,
                segments.date
            FROM 
                campaign 
            WHERE 
                segments.date BETWEEN '${startDate}' AND '${endDate}'
            ORDER BY 
                metrics.cost_micros DESC
        `

        // Refresh token if needed
        const token = await auth.getAccessToken()

        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token.token}`,
                'developer-token': DEVELOPER_TOKEN,
                'login-customer-id': process.env.GOOGLE_ADS_CLIENT_CUSTOMER_ID || cleanCustomerId, // Header is required if acting as MCC
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                query: query_gaql
            })
        })

        if (!response.ok) {
            const errorText = await response.text()
            console.error('[GoogleAds] API Request Failed:', { status: response.status, error: errorText })
            throw new Error(`Google Ads API error: ${response.status} ${errorText}`)
        }

        const data = await response.json()
        const rows = data.results || []

        // 4. Transform Data
        const campaigns: any[] = []
        const dailyMap = new Map<string, any>()

        let totals = {
            spend: 0,
            impressions: 0,
            clicks: 0,
            conversions: 0,
            conversionValue: 0,
            ctr: 0,
            cpc: 0
        }

        // Aggregate by campaign
        const campaignMap = new Map<string, any>()

        rows.forEach((row: any) => {
            const campaignId = row.campaign.id
            const cost = parseInt(row.metrics.costMicros || '0') / 1000000
            const impressions = parseInt(row.metrics.impressions || '0')
            const clicks = parseInt(row.metrics.clicks || '0')
            const conversions = parseFloat(row.metrics.conversions || '0')
            const conversionValue = parseFloat(row.metrics.conversionsValue || '0')
            const date = row.segments.date

            // Add to Totals
            totals.spend += cost
            totals.impressions += impressions
            totals.clicks += clicks
            totals.conversions += conversions
            totals.conversionValue += conversionValue

            // Add to Campaign
            if (!campaignMap.has(campaignId)) {
                campaignMap.set(campaignId, {
                    id: campaignId,
                    name: row.campaign.name,
                    status: row.campaign.status,
                    spend: 0,
                    impressions: 0,
                    clicks: 0,
                    conversions: 0,
                    conversionValue: 0
                })
            }
            const c = campaignMap.get(campaignId)
            c.spend += cost
            c.impressions += impressions
            c.clicks += clicks
            c.conversions += conversions
            c.conversionValue += conversionValue

            // Add to Daily
            if (!dailyMap.has(date)) {
                dailyMap.set(date, { date, spend: 0, conversions: 0, clicks: 0, impressions: 0 })
            }
            const d = dailyMap.get(date)
            d.spend += cost
            d.conversions += conversions
            d.clicks += clicks
            d.impressions += impressions
        })

        // Calculate rates for totals
        totals.ctr = totals.impressions > 0 ? (totals.clicks / totals.impressions) * 100 : 0
        totals.cpc = totals.clicks > 0 ? totals.spend / totals.clicks : 0

        // Calculate rates for campaigns
        const campaignList = Array.from(campaignMap.values()).map(c => ({
            ...c,
            ctr: c.impressions > 0 ? (c.clicks / c.impressions) * 100 : 0,
            cpc: c.clicks > 0 ? c.spend / c.clicks : 0
        }))

        // Sort Daily Data
        const dailyData = Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date))

        return {
            totals,
            campaigns: campaignList,
            daily: dailyData
        }

    } catch (error: any) {
        console.error('[GoogleAds] API Error:', error)
        return null
    }
}
