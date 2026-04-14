import { google } from 'googleapis'
import { supabaseAdmin } from '@/lib/supabase/admin'

const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    'http://localhost:3000/api/auth/google/callback'
)

export async function getWebMetrics(companyId: string, propertyId: string, startDate: string = '30daysAgo', endDate: string = 'today', clientId?: string) {
    try {
        // 1. Get Access Token for the Company or Client
        // We check for tokens owned by the Agency (companyId) OR the Client (clientId)
        // Ordering by updated_at desc to prefer the most recently connected/refreshed token
        let query = supabaseAdmin
            .from('integration_tokens')
            .select('access_token, refresh_token, scope, client_id, company_id')
            .eq('provider', 'google')

        if (clientId) {
            query = query.or(`company_id.eq.${companyId},client_id.eq.${clientId}`)
        } else {
            query = query.eq('company_id', companyId)
        }

        // CRITICAL FIX: Only select tokens that actually have GA4 permissions.
        // This prevents selecting a Client's "GMB-only" token instead of the Agency's "Master" token.
        query = query.ilike('scope', '%analytics.readonly%')

        const { data: tokenData } = await query
            .order('updated_at', { ascending: false })
            .limit(1)
            .maybeSingle()

        if (!tokenData) {
            console.warn('[GA4] No token found for:', { companyId, clientId })
            throw new Error('Internal: No OAuth token found for this company')
        }

        console.log('[GA4] Using Token:', {
            foundFor: clientId ? (tokenData as any).client_id || (tokenData as any).company_id : (tokenData as any).company_id,
            scopes: (tokenData as any).scope
        })

        // Set Credentials
        oauth2Client.setCredentials({
            access_token: tokenData.access_token,
            refresh_token: tokenData.refresh_token
        })

        // Refresh if needed (handled automatically by google-auth-library if refresh_token is present)

        const analyticsData = google.analyticsdata({
            version: 'v1beta',
            auth: oauth2Client
        })

        const response = await analyticsData.properties.runReport({
            property: `properties/${propertyId}`,
            requestBody: {
                dateRanges: [{ startDate, endDate }],
                dimensions: [{ name: 'date' }],
                metrics: [
                    { name: 'activeUsers' },
                    { name: 'sessions' },
                    { name: 'engagementRate' },
                    { name: 'newUsers' },
                    { name: 'totalUsers' }
                ],
                orderBys: [
                    { dimension: { orderType: 'ALPHANUMERIC', dimensionName: 'date' } }
                ]
            }
        })

        const rows = response.data.rows || []

        // Format for Recharts
        const data = rows.map((row) => {
            const dateStr = row.dimensionValues?.[0].value || ''
            const formattedDate = dateStr.length === 8
                ? `${dateStr.substring(4, 6)}/${dateStr.substring(6, 8)}`
                : dateStr

            return {
                date: formattedDate,
                rawDate: dateStr,
                users: parseInt(row.metricValues?.[0].value || '0'),
                sessions: parseInt(row.metricValues?.[1].value || '0'),
                engagementRate: parseFloat(row.metricValues?.[2].value || '0'),
                newUsers: parseInt(row.metricValues?.[3].value || '0'),
                totalUsers: parseInt(row.metricValues?.[4].value || '0'),
            }
        })

        // Calculate Totals
        const totals = data.reduce((acc, curr) => ({
            users: acc.users + curr.users,
            sessions: acc.sessions + curr.sessions,
            engagementRate: acc.engagementRate + curr.engagementRate,
            newUsers: acc.newUsers + curr.newUsers,
            totalUsers: acc.totalUsers + curr.totalUsers,
        }), { users: 0, sessions: 0, engagementRate: 0, newUsers: 0, totalUsers: 0 })

        if (data.length > 0) {
            totals.engagementRate = totals.engagementRate / data.length
        }

        // Fetch Events data
        const eventsResponse = await analyticsData.properties.runReport({
            property: `properties/${propertyId}`,
            requestBody: {
                dateRanges: [{ startDate, endDate }],
                dimensions: [{ name: 'eventName' }],
                metrics: [{ name: 'eventCount' }],
                orderBys: [{ metric: { metricName: 'eventCount' }, desc: true }],
                limit: '15'
            }
        })

        const eventsRows = eventsResponse.data.rows || []
        const events = eventsRows.map((row: any) => ({
            name: row.dimensionValues?.[0].value || '',
            count: parseInt(row.metricValues?.[0].value || '0')
        }))
        const totalEventCount = events.reduce((sum: number, e: any) => sum + e.count, 0)

        // Fetch daily event counts for chart
        const eventsDailyResponse = await analyticsData.properties.runReport({
            property: `properties/${propertyId}`,
            requestBody: {
                dateRanges: [{ startDate, endDate }],
                dimensions: [{ name: 'date' }],
                metrics: [{ name: 'eventCount' }],
                orderBys: [{ dimension: { orderType: 'ALPHANUMERIC', dimensionName: 'date' } }]
            }
        })
        const eventsDailyRows = eventsDailyResponse.data.rows || []
        const eventsDaily = eventsDailyRows.map((row: any) => ({
            date: row.dimensionValues?.[0].value || '',
            count: parseInt(row.metricValues?.[0].value || '0')
        }))

        // Fetch Page Engagement data
        const pagesResponse = await analyticsData.properties.runReport({
            property: `properties/${propertyId}`,
            requestBody: {
                dateRanges: [{ startDate, endDate }],
                dimensions: [{ name: 'pageTitle' }],
                metrics: [{ name: 'sessions' }],
                orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
                limit: '15'
            }
        })

        const pagesRows = pagesResponse.data.rows || []
        const pages = pagesRows.map((row: any) => ({
            title: row.dimensionValues?.[0].value || '',
            sessions: parseInt(row.metricValues?.[0].value || '0')
        }))

        // Fetch Acquisition data (session sources)
        const sourcesResponse = await analyticsData.properties.runReport({
            property: `properties/${propertyId}`,
            requestBody: {
                dateRanges: [{ startDate, endDate }],
                dimensions: [{ name: 'sessionSource' }],
                metrics: [{ name: 'sessions' }],
                orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
                limit: '10'
            }
        })

        const sourcesRows = sourcesResponse.data.rows || []
        const sources = sourcesRows.map((row: any) => ({
            source: row.dimensionValues?.[0].value || '(not set)',
            sessions: parseInt(row.metricValues?.[0].value || '0')
        }))
        const totalSourceSessions = sources.reduce((sum: number, s: any) => sum + s.sessions, 0)

        // Calculate percentages for donut chart
        const sourcesWithPercent = sources.map((s: any) => ({
            ...s,
            percent: totalSourceSessions > 0 ? ((s.sessions / totalSourceSessions) * 100).toFixed(1) : '0'
        }))

        // Calculate funnel percentages (based on highest event count)
        const maxEventCount = events[0]?.count || 1
        const funnel = events.slice(0, 10).map((e: any) => ({
            name: e.name,
            count: e.count,
            percent: ((e.count / maxEventCount) * 100).toFixed(2)
        }))

        // Fetch source performance by date (for multi-line chart)
        const sourceByDateResponse = await analyticsData.properties.runReport({
            property: `properties/${propertyId}`,
            requestBody: {
                dateRanges: [{ startDate, endDate }],
                dimensions: [{ name: 'date' }, { name: 'sessionSource' }],
                metrics: [{ name: 'sessions' }],
                orderBys: [{ dimension: { orderType: 'ALPHANUMERIC', dimensionName: 'date' } }],
                limit: '1000'
            }
        })

        const sourceByDateRows = sourceByDateResponse.data.rows || []

        // Get top 4 sources for the chart
        const topSources = sources.slice(0, 4).map((s: any) => s.source)

        // Group by date and source
        const dateMap = new Map<string, any>()
        sourceByDateRows.forEach((row: any) => {
            const dateStr = row.dimensionValues?.[0].value || ''
            const source = row.dimensionValues?.[1].value || ''
            const sessions = parseInt(row.metricValues?.[0].value || '0')

            if (!dateMap.has(dateStr)) {
                dateMap.set(dateStr, { date: dateStr })
            }

            const entry = dateMap.get(dateStr)
            if (topSources.includes(source)) {
                entry[source] = (entry[source] || 0) + sessions
            }
        })

        const sourcePerformance = Array.from(dateMap.values())
            .sort((a, b) => a.date.localeCompare(b.date))
            .map((entry: any) => {
                const formattedDate = entry.date.length === 8
                    ? `${entry.date.substring(4, 6)}/${entry.date.substring(6, 8)}`
                    : entry.date
                return { ...entry, date: formattedDate }
            })

        // Fetch referrer data for AI search engines detection
        const referrerResponse = await analyticsData.properties.runReport({
            property: `properties/${propertyId}`,
            requestBody: {
                dateRanges: [{ startDate, endDate }],
                dimensions: [{ name: 'sessionSource' }],
                metrics: [{ name: 'sessions' }],
                orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
                limit: '50'
            }
        })

        const referrerRows = referrerResponse.data.rows || []

        // Define AI search engines
        const aiSearchEngines = ['chatgpt.com', 'perplexity.ai', 'gemini.google.com', 'perplexity', 'claude.ai', 'copilot.microsoft.com', 'you.com', 'phind.com']
        const traditionalSearchEngines = ['google', 'bing', 'yahoo', 'duckduckgo', 'baidu', 'yandex']

        const aiReferrers: any[] = []
        const searchEngines: any[] = []

        referrerRows.forEach((row: any) => {
            const source = row.dimensionValues?.[0].value?.toLowerCase() || ''
            const sessions = parseInt(row.metricValues?.[0].value || '0')

            // Check if it's an AI search engine
            if (aiSearchEngines.some(ai => source.includes(ai))) {
                aiReferrers.push({ source: row.dimensionValues?.[0].value, sessions })
            }

            // Check if it's a traditional search engine
            if (traditionalSearchEngines.some(se => source.includes(se))) {
                searchEngines.push({ source: row.dimensionValues?.[0].value, sessions })
            }
        })

        // Calculate percentages for search engines donut
        const totalSearchSessions = searchEngines.reduce((sum: number, s: any) => sum + s.sessions, 0)
        const searchEnginesWithPercent = searchEngines.slice(0, 4).map((s: any) => ({
            ...s,
            percent: totalSearchSessions > 0 ? ((s.sessions / totalSearchSessions) * 100).toFixed(1) : '0'
        }))

        // Fetch AI referrer performance by date
        const aiByDateResponse = await analyticsData.properties.runReport({
            property: `properties/${propertyId}`,
            requestBody: {
                dateRanges: [{ startDate, endDate }],
                dimensions: [{ name: 'date' }, { name: 'sessionSource' }],
                metrics: [{ name: 'sessions' }],
                orderBys: [{ dimension: { orderType: 'ALPHANUMERIC', dimensionName: 'date' } }],
                limit: '1000'
            }
        })

        const aiDateRows = aiByDateResponse.data.rows || []
        const topAiSources = aiReferrers.slice(0, 4).map((s: any) => s.source)

        // Group by date for AI sources
        const aiDateMap = new Map<string, any>()
        aiDateRows.forEach((row: any) => {
            const dateStr = row.dimensionValues?.[0].value || ''
            const source = row.dimensionValues?.[1].value || ''
            const sessions = parseInt(row.metricValues?.[0].value || '0')

            if (!aiDateMap.has(dateStr)) {
                aiDateMap.set(dateStr, { date: dateStr })
            }

            const entry = aiDateMap.get(dateStr)
            if (topAiSources.includes(source)) {
                entry[source] = (entry[source] || 0) + sessions
            }
        })

        const aiPerformance = Array.from(aiDateMap.values())
            .sort((a, b) => a.date.localeCompare(b.date))
            .map((entry: any) => {
                const formattedDate = entry.date.length === 8
                    ? `${entry.date.substring(4, 6)}/${entry.date.substring(6, 8)}`
                    : entry.date
                return { ...entry, date: formattedDate }
            })

        // Fetch Content Performance data (page title, URL, sessions, engaged sessions, engagement rate)
        const contentResponse = await analyticsData.properties.runReport({
            property: `properties/${propertyId}`,
            requestBody: {
                dateRanges: [{ startDate, endDate }],
                dimensions: [{ name: 'pageTitle' }, { name: 'pagePath' }],
                metrics: [
                    { name: 'sessions' },
                    { name: 'engagedSessions' },
                    { name: 'engagementRate' }
                ],
                orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
                limit: '20'
            }
        })

        const contentRows = contentResponse.data.rows || []
        const contentPages = contentRows.map((row: any) => ({
            title: row.dimensionValues?.[0].value || '',
            url: row.dimensionValues?.[1].value || '',
            sessions: parseInt(row.metricValues?.[0].value || '0'),
            engagedSessions: parseInt(row.metricValues?.[1].value || '0'),
            engagementRate: parseFloat(row.metricValues?.[2].value || '0')
        }))

        // Calculate max values for progress bars
        const maxSessions = Math.max(...contentPages.map((p: any) => p.sessions), 1)
        const maxEngagedSessions = Math.max(...contentPages.map((p: any) => p.engagedSessions), 1)

        const contentWithPercent = contentPages.map((p: any) => ({
            ...p,
            sessionsPercent: ((p.sessions / maxSessions) * 100).toFixed(1),
            engagedPercent: ((p.engagedSessions / maxEngagedSessions) * 100).toFixed(1),
            engagementRatePercent: (p.engagementRate * 100).toFixed(2)
        }))


        // Fetch Demographics (Gender)
        const genderResponse = await analyticsData.properties.runReport({
            property: `properties/${propertyId}`,
            requestBody: {
                dateRanges: [{ startDate, endDate }],
                dimensions: [{ name: 'userGender' }],
                metrics: [{ name: 'activeUsers' }],
                orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }]
            }
        })

        const genderRows = genderResponse.data.rows || []
        const genderData = genderRows.map((row: any) => ({
            name: row.dimensionValues?.[0].value || 'unknown',
            value: parseInt(row.metricValues?.[0].value || '0')
        }))

        // Fetch Demographics (Age)
        const ageResponse = await analyticsData.properties.runReport({
            property: `properties/${propertyId}`,
            requestBody: {
                dateRanges: [{ startDate, endDate }],
                dimensions: [{ name: 'userAgeBracket' }],
                metrics: [{ name: 'activeUsers' }],
                orderBys: [{ dimension: { orderType: 'ALPHANUMERIC', dimensionName: 'userAgeBracket' } }]
            }
        })

        const ageRows = ageResponse.data.rows || []
        const ageData = ageRows.map((row: any) => ({
            name: row.dimensionValues?.[0].value || 'unknown',
            value: parseInt(row.metricValues?.[0].value || '0')
        }))

        // Fetch Geography (Country)
        const geoResponse = await analyticsData.properties.runReport({
            property: `properties/${propertyId}`,
            requestBody: {
                dateRanges: [{ startDate, endDate }],
                dimensions: [{ name: 'country' }],
                metrics: [{ name: 'activeUsers' }],
                orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }],
                limit: '10'
            }
        })

        const geoRows = geoResponse.data.rows || []
        const geoData = geoRows.map((row: any) => ({
            name: row.dimensionValues?.[0].value || '',
            value: parseInt(row.metricValues?.[0].value || '0')
        }))

        // Fetch Acquisition Flow (Session Default Channel Group)
        const flowResponse = await analyticsData.properties.runReport({
            property: `properties/${propertyId}`,
            requestBody: {
                dateRanges: [{ startDate, endDate }],
                dimensions: [{ name: 'sessionDefaultChannelGroup' }],
                metrics: [{ name: 'sessions' }],
                orderBys: [{ metric: { metricName: 'sessions' }, desc: true }]
            }
        })

        const flowRows = flowResponse.data.rows || []
        const flowData = flowRows.map((row: any) => ({
            name: row.dimensionValues?.[0].value || '',
            value: parseInt(row.metricValues?.[0].value || '0')
        }))

        return {
            data,
            totals: {
                users: totals.users,
                sessions: totals.sessions,
                engagementRate: totals.engagementRate.toFixed(2),
                newUsers: totals.newUsers,
                totalUsers: totals.totalUsers
            },
            events: {
                total: totalEventCount,
                list: events,
                daily: eventsDaily
            },
            pages: {
                total: totals.sessions,
                list: pages
            },
            acquisition: {
                totalUsers: totals.users,
                sources: sourcesWithPercent,
                topSources: topSources
            },
            funnel,
            sourcePerformance,
            searchEngines: {
                list: searchEnginesWithPercent,
                total: totalSearchSessions
            },
            aiReferrers: {
                list: aiReferrers,
                topSources: topAiSources,
                performance: aiPerformance
            },
            contentPerformance: contentWithPercent,
            demographics: {
                gender: genderData,
                age: ageData
            },
            geography: geoData,
            acquisitionFlow: flowData
        }

    } catch (error: any) {
        if (error.code === 400 || error.message?.includes('invalid_grant')) {
            console.warn('[GA4] Token expired or invalid (invalid_grant). Reconnection required.')
        } else {
            console.error('GA4 OAuth Error:', error)
        }
        return null
    }
}

/**
 * Get total Key Events from Organic Search channel for a given month.
 * Used by the Funnels module to get SEO conversions from GA4.
 */
export async function getOrganicSearchKeyEvents(
    companyId: string,
    propertyId: string,
    startDate: string,
    endDate: string,
    clientId?: string
): Promise<number | null> {
    try {
        let query = supabaseAdmin
            .from('integration_tokens')
            .select('access_token, refresh_token, scope')
            .eq('provider', 'google')

        if (clientId) {
            query = query.or(`company_id.eq.${companyId},client_id.eq.${clientId}`)
        } else {
            query = query.eq('company_id', companyId)
        }

        query = query.ilike('scope', '%analytics.readonly%')

        const { data: tokenData } = await query
            .order('updated_at', { ascending: false })
            .limit(1)
            .maybeSingle()

        if (!tokenData) return null

        oauth2Client.setCredentials({
            access_token: tokenData.access_token,
            refresh_token: tokenData.refresh_token
        })

        const analyticsData = google.analyticsdata({
            version: 'v1beta',
            auth: oauth2Client
        })

        const response = await analyticsData.properties.runReport({
            property: `properties/${propertyId}`,
            requestBody: {
                dateRanges: [{ startDate, endDate }],
                metrics: [{ name: 'keyEvents' }],
                dimensionFilter: {
                    filter: {
                        fieldName: 'sessionDefaultChannelGroup',
                        stringFilter: {
                            value: 'Organic Search',
                            matchType: 'EXACT'
                        }
                    }
                }
            }
        })

        const rows = response.data.rows || []
        if (rows.length > 0) {
            return parseInt(rows[0].metricValues?.[0].value || '0')
        }
        return 0

    } catch (error: any) {
        console.warn('[GA4] Error fetching organic search key events:', error.message)
        return null
    }
}
/**
 * Get total Key Events (all channels) for a given date range.
 * Used by the Analytics Widget to show Total Conversions.
 */
export async function getTotalKeyEvents(
    companyId: string,
    propertyId: string,
    startDate: string,
    endDate: string,
    clientId?: string
): Promise<number | null> {
    try {
        let query = supabaseAdmin
            .from('integration_tokens')
            .select('access_token, refresh_token, scope')
            .eq('provider', 'google')

        if (clientId) {
            query = query.or(`company_id.eq.${companyId},client_id.eq.${clientId}`)
        } else {
            query = query.eq('company_id', companyId)
        }

        query = query.ilike('scope', '%analytics.readonly%')

        const { data: tokenData } = await query
            .order('updated_at', { ascending: false })
            .limit(1)
            .maybeSingle()

        if (!tokenData) return null

        oauth2Client.setCredentials({
            access_token: tokenData.access_token,
            refresh_token: tokenData.refresh_token
        })

        const analyticsData = google.analyticsdata({
            version: 'v1beta',
            auth: oauth2Client
        })

        const response = await analyticsData.properties.runReport({
            property: `properties/${propertyId}`,
            requestBody: {
                dateRanges: [{ startDate, endDate }],
                metrics: [{ name: 'keyEvents' }]
            }
        })

        const rows = response.data.rows || []
        if (rows.length > 0) {
            return parseInt(rows[0].metricValues?.[0].value || '0')
        }
        return 0

    } catch (error: any) {
        console.warn('[GA4] Error fetching total key events:', error.message)
        return null
    }
}
