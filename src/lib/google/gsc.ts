import { google } from 'googleapis'
import { supabaseAdmin } from '@/lib/supabase/admin'

const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    'http://localhost:3000/api/auth/google/callback'
)

export async function getSearchMetrics(companyId: string, siteUrl: string, startDate: string = '30daysAgo', endDate: string = 'today', clientId?: string) {
    try {
        // 1. Get Access Token for the Company or Client
        let query = supabaseAdmin
            .from('integration_tokens')
            .select('access_token, refresh_token')
            .eq('provider', 'google')

        if (clientId) {
            query = query.or(`company_id.eq.${companyId},client_id.eq.${clientId}`)
        } else {
            query = query.eq('company_id', companyId)
        }

        // CRITICAL FIX: Only select tokens that actually have GSC permissions.
        query = query.ilike('scope', '%webmasters.readonly%')

        const { data: tokenData } = await query
            .order('updated_at', { ascending: false })
            .limit(1)
            .maybeSingle()

        if (!tokenData) return null // Return null if not connected, don't throw to allow partial data

        // Set Credentials
        oauth2Client.setCredentials({
            access_token: tokenData.access_token,
            refresh_token: tokenData.refresh_token
        })

        const searchConsole = google.searchconsole({
            version: 'v1',
            auth: oauth2Client
        })

        // Convert date keys to YYYY-MM-DD format
        const calculateDate = (key: string, isEndDate: boolean = false) => {
            const today = new Date()

            if (key === 'today') {
                return today.toISOString().split('T')[0]
            }

            // Handle NdaysAgo format
            const daysMatch = key.match(/^(\d+)daysAgo$/)
            if (daysMatch) {
                const days = parseInt(daysMatch[1])
                const d = new Date()
                d.setDate(d.getDate() - days)
                return d.toISOString().split('T')[0]
            }

            // Handle lastMonth / 1monthAgo
            if (key === '1monthAgo' || key === 'lastMonth') {
                if (isEndDate) {
                    // Last day of previous month
                    const lastDay = new Date(today.getFullYear(), today.getMonth(), 0)
                    return lastDay.toISOString().split('T')[0]
                } else {
                    // First day of previous month
                    const firstDay = new Date(today.getFullYear(), today.getMonth() - 1, 1)
                    return firstDay.toISOString().split('T')[0]
                }
            }

            // If already in YYYY-MM-DD format, return as-is
            if (/^\d{4}-\d{2}-\d{2}$/.test(key)) {
                return key
            }

            // Default fallback
            return today.toISOString().split('T')[0]
        }

        const isLastMonth = startDate === '1monthAgo' || startDate === 'lastMonth'

        const response = await searchConsole.searchanalytics.query({
            siteUrl: siteUrl,
            requestBody: {
                startDate: calculateDate(startDate, false),
                endDate: isLastMonth ? calculateDate(startDate, true) : calculateDate(endDate, false),
                dimensions: ['date'],
                rowLimit: 100
            }
        })

        // Also get queries count - use high limit to get accurate count
        const queriesResponse = await searchConsole.searchanalytics.query({
            siteUrl: siteUrl,
            requestBody: {
                startDate: calculateDate(startDate, false),
                endDate: isLastMonth ? calculateDate(startDate, true) : calculateDate(endDate, false),
                dimensions: ['query'],
                rowLimit: 25000
            }
        })

        const rows = response.data.rows || []
        const queryRows = queriesResponse.data.rows || []

        // Fetch page performance data
        const pagesResponse = await searchConsole.searchanalytics.query({
            siteUrl: siteUrl,
            requestBody: {
                startDate: calculateDate(startDate, false),
                endDate: isLastMonth ? calculateDate(startDate, true) : calculateDate(endDate, false),
                dimensions: ['page'],
                rowLimit: 25
            }
        })
        const pageRows = pagesResponse.data.rows || []

        // Format for Recharts (aligning with GA4 format)
        const data = rows.map((row) => ({
            date: row.keys?.[0] || '', // YYYY-MM-DD
            clicks: row.clicks || 0,
            impressions: row.impressions || 0,
            ctr: (row.ctr || 0) * 100,
            position: row.position || 0
        }))

        // Totals
        const totals = data.reduce((acc, curr) => ({
            clicks: acc.clicks + curr.clicks,
            impressions: acc.impressions + curr.impressions,
            ctr: acc.ctr + curr.ctr,
            position: acc.position + curr.position
        }), { clicks: 0, impressions: 0, ctr: 0, position: 0 })

        if (data.length > 0) {
            totals.ctr = totals.ctr / data.length
            totals.position = totals.position / data.length
        }

        // Query Performance Table
        const queryPerformance = queryRows.slice(0, 15).map((row, index) => ({
            rank: index + 1,
            query: row.keys?.[0] || '',
            clicks: row.clicks || 0,
            impressions: row.impressions || 0,
            ctr: ((row.ctr || 0) * 100).toFixed(1),
            position: (row.position || 0).toFixed(1),
            // Calculate % of total clicks
            clicksPercent: totals.clicks > 0 ? ((row.clicks || 0) / totals.clicks * 100).toFixed(1) : '0'
        }))

        // Page Performance Table
        const pagePerformance = pageRows.slice(0, 15).map((row, index) => ({
            rank: index + 1,
            page: row.keys?.[0] || '',
            clicks: row.clicks || 0,
            impressions: row.impressions || 0,
            ctr: ((row.ctr || 0) * 100).toFixed(1),
            position: (row.position || 0).toFixed(1),
            clicksPercent: totals.clicks > 0 ? ((row.clicks || 0) / totals.clicks * 100).toFixed(1) : '0'
        }))

        // Fetch monthly data for last 16 months chart
        const sixteenMonthsAgo = new Date()
        sixteenMonthsAgo.setMonth(sixteenMonthsAgo.getMonth() - 16)
        const monthlyStartDate = sixteenMonthsAgo.toISOString().split('T')[0]
        const todayDate = new Date().toISOString().split('T')[0]

        const monthlyResponse = await searchConsole.searchanalytics.query({
            siteUrl: siteUrl,
            requestBody: {
                startDate: monthlyStartDate,
                endDate: todayDate,
                dimensions: ['date'],
                rowLimit: 500
            }
        })

        // Aggregate daily data into monthly
        const monthlyMap = new Map<string, { clicks: number; impressions: number }>()
        const monthlyRows = monthlyResponse.data.rows || []

        monthlyRows.forEach((row) => {
            const date = row.keys?.[0] || ''
            const monthKey = date.substring(0, 7) // YYYY-MM
            const existing = monthlyMap.get(monthKey) || { clicks: 0, impressions: 0 }
            monthlyMap.set(monthKey, {
                clicks: existing.clicks + (row.clicks || 0),
                impressions: existing.impressions + (row.impressions || 0)
            })
        })

        // Convert to array and format for chart
        const monthNames = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic']
        const monthlyPerformance = Array.from(monthlyMap.entries())
            .sort((a, b) => a[0].localeCompare(b[0]))
            .map(([key, value]) => {
                const [year, month] = key.split('-')
                return {
                    month: `${monthNames[parseInt(month) - 1]} ${year}`,
                    clicks: value.clicks,
                    impressions: value.impressions
                }
            })

        // Fetch device data for last 6 months
        const sixMonthsAgo = new Date()
        sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6)
        const deviceStartDate = sixMonthsAgo.toISOString().split('T')[0]

        const deviceResponse = await searchConsole.searchanalytics.query({
            siteUrl: siteUrl,
            requestBody: {
                startDate: deviceStartDate,
                endDate: todayDate,
                dimensions: ['device', 'date'],
                rowLimit: 1000
            }
        })

        // Aggregate device data by month
        const deviceMonthlyMap = new Map<string, { desktop: number; mobile: number; tablet: number }>()
        const deviceRows = deviceResponse.data.rows || []

        deviceRows.forEach((row) => {
            const device = row.keys?.[0] || ''
            const date = row.keys?.[1] || ''
            const monthKey = date.substring(0, 7)
            const existing = deviceMonthlyMap.get(monthKey) || { desktop: 0, mobile: 0, tablet: 0 }

            if (device === 'DESKTOP') existing.desktop += row.clicks || 0
            if (device === 'MOBILE') existing.mobile += row.clicks || 0
            if (device === 'TABLET') existing.tablet += row.clicks || 0

            deviceMonthlyMap.set(monthKey, existing)
        })

        const deviceDistribution = Array.from(deviceMonthlyMap.entries())
            .sort((a, b) => a[0].localeCompare(b[0]))
            .slice(-6)
            .map(([key, value]) => {
                const [year, month] = key.split('-')
                return {
                    month: `${monthNames[parseInt(month) - 1]} ${year}`,
                    desktop: value.desktop,
                    mobile: value.mobile,
                    tablet: value.tablet,
                    total: value.desktop + value.mobile + value.tablet
                }
            })

        // Calculate last month device percentages for donut chart
        const lastMonthDevice = deviceDistribution.length > 0 ? deviceDistribution[deviceDistribution.length - 1] : null
        const deviceDonut = lastMonthDevice ? {
            desktop: lastMonthDevice.total > 0 ? ((lastMonthDevice.desktop / lastMonthDevice.total) * 100).toFixed(1) : '0',
            mobile: lastMonthDevice.total > 0 ? ((lastMonthDevice.mobile / lastMonthDevice.total) * 100).toFixed(1) : '0',
            tablet: lastMonthDevice.total > 0 ? ((lastMonthDevice.tablet / lastMonthDevice.total) * 100).toFixed(1) : '0'
        } : { desktop: '0', mobile: '0', tablet: '0' }

        // Fetch country data
        const countryResponse = await searchConsole.searchanalytics.query({
            siteUrl: siteUrl,
            requestBody: {
                startDate: calculateDate(startDate, false),
                endDate: isLastMonth ? calculateDate(startDate, true) : calculateDate(endDate, false),
                dimensions: ['country'],
                rowLimit: 15
            }
        })

        // Country code to name mapping (ISO 3166-1 alpha-3)
        const countryNames: Record<string, string> = {
            'esp': 'Spain', 'mex': 'Mexico', 'arg': 'Argentina', 'col': 'Colombia',
            'per': 'Peru', 'chl': 'Chile', 'ecu': 'Ecuador', 'ven': 'Venezuela',
            'usa': 'United States', 'gbr': 'United Kingdom', 'fra': 'France',
            'deu': 'Germany', 'ita': 'Italy', 'prt': 'Portugal', 'bra': 'Brazil',
            'can': 'Canada', 'aut': 'Austria', 'che': 'Switzerland', 'bel': 'Belgium',
            'nld': 'Netherlands', 'pol': 'Poland', 'rou': 'Romania', 'cub': 'Cuba',
            'dom': 'Dominican Rep.', 'gtm': 'Guatemala', 'hnd': 'Honduras',
            'slv': 'El Salvador', 'nic': 'Nicaragua', 'cri': 'Costa Rica',
            'pan': 'Panama', 'ury': 'Uruguay', 'pry': 'Paraguay', 'bol': 'Bolivia',
            'jpn': 'Japan', 'chn': 'China', 'kor': 'South Korea', 'ind': 'India',
            'aus': 'Australia', 'nzl': 'New Zealand', 'zaf': 'South Africa',
            'mar': 'Morocco', 'egy': 'Egypt', 'tur': 'Turkey', 'rus': 'Russia',
            'ukr': 'Ukraine', 'isr': 'Israel', 'sau': 'Saudi Arabia', 'are': 'UAE'
        }

        const countryRows = countryResponse.data.rows || []
        const topCountries = countryRows.map((row, index) => {
            const code = (row.keys?.[0] || '').toLowerCase()
            return {
                rank: index + 1,
                country: countryNames[code] || code.toUpperCase(),
                clicks: row.clicks || 0,
                impressions: row.impressions || 0,
                ctr: ((row.ctr || 0) * 100).toFixed(1),
                position: (row.position || 0).toFixed(1),
                clicksPercent: totals.clicks > 0 ? (((row.clicks || 0) / totals.clicks) * 100).toFixed(0) : '0'
            }
        })

        // Year-over-Year Comparison (previous month vs same month last year)
        const today = new Date()
        const prevMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1)
        const prevMonthKey = `${prevMonth.getFullYear()}-${String(prevMonth.getMonth() + 1).padStart(2, '0')}`
        const sameMonthLastYear = new Date(prevMonth.getFullYear() - 1, prevMonth.getMonth(), 1)
        const sameMonthLastYearKey = `${sameMonthLastYear.getFullYear()}-${String(sameMonthLastYear.getMonth() + 1).padStart(2, '0')}`

        const currentMonthData = monthlyMap.get(prevMonthKey)
        const lastYearMonthData = monthlyMap.get(sameMonthLastYearKey)

        // Extract daily data for both periods from monthlyRows
        const currentMonthDays = monthlyRows
            .filter(row => (row.keys?.[0] || '').startsWith(prevMonthKey))
            .map(row => ({
                day: parseInt((row.keys?.[0] || '').split('-')[2] || '0'),
                clicks: row.clicks || 0
            }))
            .sort((a, b) => a.day - b.day)

        const lastYearMonthDays = monthlyRows
            .filter(row => (row.keys?.[0] || '').startsWith(sameMonthLastYearKey))
            .map(row => ({
                day: parseInt((row.keys?.[0] || '').split('-')[2] || '0'),
                clicks: row.clicks || 0
            }))
            .sort((a, b) => a.day - b.day)

        // Create chart data with both series aligned by day
        const maxDays = Math.max(
            currentMonthDays.length > 0 ? Math.max(...currentMonthDays.map(d => d.day)) : 0,
            lastYearMonthDays.length > 0 ? Math.max(...lastYearMonthDays.map(d => d.day)) : 0
        )

        const yoyChartData = []
        for (let day = 1; day <= maxDays; day++) {
            const currentDay = currentMonthDays.find(d => d.day === day)
            const lastYearDay = lastYearMonthDays.find(d => d.day === day)
            yoyChartData.push({
                day: day.toString(),
                current: currentDay?.clicks || 0,
                lastYear: lastYearDay?.clicks || 0
            })
        }

        const yearOverYear = {
            currentMonth: {
                label: `${monthNames[prevMonth.getMonth()]} ${prevMonth.getFullYear()}`,
                clicks: currentMonthData?.clicks || 0,
                impressions: currentMonthData?.impressions || 0
            },
            lastYearMonth: {
                label: `${monthNames[sameMonthLastYear.getMonth()]} ${sameMonthLastYear.getFullYear()}`,
                clicks: lastYearMonthData?.clicks || 0,
                impressions: lastYearMonthData?.impressions || 0
            },
            clicksChange: lastYearMonthData?.clicks
                ? (((currentMonthData?.clicks || 0) - lastYearMonthData.clicks) / lastYearMonthData.clicks * 100).toFixed(1)
                : null,
            impressionsChange: lastYearMonthData?.impressions
                ? (((currentMonthData?.impressions || 0) - lastYearMonthData.impressions) / lastYearMonthData.impressions * 100).toFixed(1)
                : null,
            chartData: yoyChartData
        }

        return {
            data,
            totals: {
                clicks: totals.clicks,
                impressions: totals.impressions,
                ctr: totals.ctr.toFixed(2),
                position: totals.position.toFixed(1),
                queries: queryRows.length
            },
            queryPerformance,
            pagePerformance,
            monthlyPerformance,
            deviceDistribution,
            deviceDonut,
            topCountries,
            yearOverYear
        }

    } catch (error: unknown) {
        const safeError = error as { code?: number | string; message?: string }
        const code = safeError?.code
        const message = String(safeError?.message || '')

        if (code === 400 || message.includes('invalid_grant')) {
            console.warn('[GSC] Token expired or invalid (invalid_grant). Reconnection required.')
        } else if (code === 403) {
            console.warn(`[GSC] Permission denied (403) for site: ${siteUrl}. Ensure the property is correctly shared with the service account or connected user.`)
        } else if (code === 'ENOENT' || message.includes('fetch failed') || message.includes('getaddrinfo ENOENT')) {
            console.warn('[GSC] Google Search Console unavailable in this environment. Using empty data.')
        } else {
            console.warn('[GSC] Failed to load metrics. Using empty data.')
        }
        return null
    }
}
