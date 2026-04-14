/**
 * KPI Auto-Fill Service
 * 
 * Fetches data from existing integrations (GA4, GSC, Google Ads, Meta Ads, Meta Social)
 * and uses OpenAI to interpret which data point matches each KPI metric name.
 * 
 * Supported sources: Google Analytics, Google Search Console, Google Ads,
 * Meta Business Manager, Perfil Facebook, Perfil Instagram, Social Ads, Meta Ads
 */

import OpenAI from 'openai'
import { createClient } from '@supabase/supabase-js'
import { getWebMetrics, getOrganicSearchKeyEvents, getTotalKeyEvents } from '@/lib/google/ga4'
import { getSearchMetrics } from '@/lib/google/gsc'
import { getGoogleAdsMetrics } from '@/lib/google/ads'
import { getMetaAdsMetrics } from '@/lib/meta/meta'
import { getMetaSocialMetrics } from '@/lib/meta/social'

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// Sources that can be auto-filled from existing integrations
const SUPPORTED_SOURCES: Record<string, string> = {
    'Google Analytics': 'ga4',
    'Google Search Console': 'gsc',
    'Google Ads': 'google_ads',
    'Google & Social Ads': 'google_ads',  // will also try meta
    'Meta Ads': 'meta_ads',
    'Social Ads': 'meta_ads',
    'Meta Business Manager': 'meta_social',
    'Perfil Facebook': 'meta_social_fb',
    'Perfil Instagram': 'meta_social_ig',
}

export interface AutoFillResult {
    metric_id: string
    metric_name: string
    source: string
    status: 'filled' | 'manual' | 'error' | 'no_integration'
    value?: number
    message?: string
}

/**
 * Get the start and end dates for a given month (YYYY-MM-DD format)
 */
function getMonthDateRange(year: number, month: number): { startDate: string; endDate: string } {
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`
    const lastDay = new Date(year, month, 0).getDate()
    const endDate = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`
    return { startDate, endDate }
}

/**
 * Fetch data from an integration source for a given client and date range.
 * Returns a SUMMARIZED JSON with only totals/aggregates — not full dashboard data.
 */
async function fetchSourceData(
    sourceType: string,
    client: any,
    startDate: string,
    endDate: string
): Promise<{ data: any; sourceName: string } | null> {
    try {
        switch (sourceType) {
            case 'ga4': {
                if (!client.ga4_property_id || !client.company_id) return null
                const [webMetrics, organicKeyEvents, totalKeyEvents] = await Promise.all([
                    getWebMetrics(client.company_id, client.ga4_property_id, startDate, endDate, client.id).catch(() => null),
                    getOrganicSearchKeyEvents(client.company_id, client.ga4_property_id, startDate, endDate, client.id).catch(() => null),
                    getTotalKeyEvents(client.company_id, client.ga4_property_id, startDate, endDate, client.id).catch(() => null),
                ])
                // Extract only totals from webMetrics (it has chart data we don't need)
                const summary = {
                    totals: webMetrics?.totals || null,
                    organic_search_key_events: organicKeyEvents,
                    total_key_events: totalKeyEvents,
                }
                console.log(`[KPI AutoFill] GA4 summary:`, JSON.stringify(summary))
                return { sourceName: 'Google Analytics', data: summary }
            }

            case 'gsc': {
                if (!client.gsc_domain || !client.company_id) return null
                const gscData = await getSearchMetrics(client.company_id, client.gsc_domain, startDate, endDate, client.id)
                if (!gscData) {
                    console.log(`[KPI AutoFill] GSC returned null for ${client.gsc_domain}`)
                    return null
                }
                // Extract ONLY the totals — the full response has charts, queries, pages, YoY, etc.
                const summary = {
                    total_clicks: gscData.totals?.clicks || 0,
                    total_impressions: gscData.totals?.impressions || 0,
                    average_ctr_percent: gscData.totals?.ctr || 0,
                    average_position: gscData.totals?.position || 0,
                    total_queries: gscData.totals?.queries || 0,
                }
                console.log(`[KPI AutoFill] GSC summary:`, JSON.stringify(summary))
                return { sourceName: 'Google Search Console', data: summary }
            }

            case 'google_ads': {
                if (!client.google_ads_id || !client.company_id) return null
                const adsData = await getGoogleAdsMetrics(client.company_id, client.google_ads_id, startDate, endDate, client.id)
                const summary = adsData?.totals || adsData
                console.log(`[KPI AutoFill] Google Ads summary:`, JSON.stringify(summary)?.substring(0, 500))
                return { sourceName: 'Google Ads', data: summary }
            }

            case 'meta_ads': {
                if (!client.meta_ad_account_id) return null
                const metaAds = await getMetaAdsMetrics(client.meta_ad_account_id, startDate, endDate)
                const summary = metaAds?.totals || metaAds
                console.log(`[KPI AutoFill] Meta Ads summary:`, JSON.stringify(summary)?.substring(0, 500))
                return { sourceName: 'Meta Ads', data: summary }
            }

            case 'meta_social':
            case 'meta_social_fb':
            case 'meta_social_ig': {
                if (!client.meta_page_id && !client.instagram_account_id) return null
                const socialData = await getMetaSocialMetrics(
                    client.meta_page_id || '',
                    client.instagram_account_id || null,
                    startDate,
                    endDate,
                    client.meta_page_access_token || undefined
                )
                // FB: structure is { followers, insights: { impressions, reach, engagement }, calculated: { engagementRate, ... }, topPosts }
                if (sourceType === 'meta_social_fb') {
                    const fb = socialData?.facebook || null
                    const summary = fb ? {
                        total_followers: fb.followers,
                        total_reach: fb.insights?.reach ?? 0,
                        total_impressions: fb.insights?.impressions ?? 0,
                        total_engagement: fb.insights?.engagement ?? 0,
                        engagement_rate: fb.calculated?.engagementRate ?? 0,
                        total_posts: fb.calculated?.totalPosts ?? fb.topPosts?.length ?? 0,
                    } : null
                    console.log(`[KPI AutoFill] FB summary:`, JSON.stringify(summary))
                    return { sourceName: 'Facebook Page', data: summary }
                }
                // IG: structure is { followers, insights: { reach, engagement }, calculated: { engagementRate, ... }, topPosts }
                if (sourceType === 'meta_social_ig') {
                    const ig = socialData?.instagram || null
                    const summary = ig ? {
                        total_followers: ig.followers,
                        total_reach: ig.insights?.reach ?? 0,
                        total_engagement: ig.insights?.engagement ?? 0,
                        engagement_rate: ig.calculated?.engagementRate ?? 0,
                        total_posts: ig.calculated?.totalPosts ?? ig.topPosts?.length ?? 0,
                    } : null
                    console.log(`[KPI AutoFill] IG summary:`, JSON.stringify(summary))
                    return { sourceName: 'Instagram Profile', data: summary }
                }
                // General Meta Social — summarize both
                const summary = {
                    facebook: socialData?.facebook ? {
                        total_followers: socialData.facebook.followers,
                        total_reach: socialData.facebook.insights?.reach ?? 0,
                        total_engagement: socialData.facebook.insights?.engagement ?? 0,
                        total_impressions: socialData.facebook.insights?.impressions ?? 0,
                        engagement_rate: socialData.facebook.calculated?.engagementRate ?? 0,
                    } : null,
                    instagram: socialData?.instagram ? {
                        total_followers: socialData.instagram.followers,
                        total_reach: socialData.instagram.insights?.reach ?? 0,
                        total_engagement: socialData.instagram.insights?.engagement ?? 0,
                        engagement_rate: socialData.instagram.calculated?.engagementRate ?? 0,
                    } : null,
                }
                console.log(`[KPI AutoFill] Meta Social summary:`, JSON.stringify(summary))
                return { sourceName: 'Meta Social (Facebook + Instagram)', data: summary }
            }

            default:
                return null
        }
    } catch (error: any) {
        console.error(`[KPI AutoFill] Error fetching ${sourceType}:`, error.message)
        return null
    }
}

/**
 * Use OpenAI to interpret which value from the API response matches the metric name.
 */
async function interpretMetricValue(
    metricName: string,
    kpiClass: string,
    sourceName: string,
    sourceData: any,
): Promise<{ value: number | null; explanation?: string }> {
    const apiKey = process.env.OPENAI_API_KEY
    if (!apiKey) {
        console.warn('[KPI AutoFill] No OPENAI_API_KEY configured')
        return { value: null, explanation: 'No API key configured' }
    }

    const openai = new OpenAI({ apiKey })

    // Summarize the data to avoid sending too much to OpenAI
    const dataStr = JSON.stringify(sourceData, null, 2)
    const truncatedData = dataStr.length > 8000 ? dataStr.substring(0, 8000) + '\n...(truncated)' : dataStr

    const prompt = `Eres un analista de datos que interpreta métricas de marketing digital.

Necesito extraer un valor numérico específico de los datos de la fuente "${sourceName}".

La métrica KPI que necesito es:
- Nombre: "${metricName}"
- Clase: "${kpiClass}" (GROWTH = crecimiento/volumen, BRAND = marca/percepción)

Aquí están los datos disponibles de ${sourceName}:
${truncatedData}

INSTRUCCIONES:
1. Analiza el nombre de la métrica y los datos disponibles
2. Identifica cuál campo/valor de los datos corresponde mejor a esta métrica
3. Si la métrica habla de "conversiones orgánicas", busca key events orgánicos o conversiones del canal orgánico
4. Si la métrica habla de "clicks orgánicos", busca clicks de búsqueda (search clicks)
5. Si la métrica habla de "engagement", busca totales de engagement (likes + comments + shares)
6. Si la métrica habla de "reach" o "alcance", busca reach totals
7. Si la métrica habla de "impresiones", busca impressions
8. Si la métrica habla de "seguidores" o "followers", busca el conteo de followers
9. Si la métrica habla de "conversiones" de ads, busca conversions de campañas
10. Para métricas de tipo "tasa" o "rate" o "%", devuelve el porcentaje como número

Responde SOLO en JSON con esta estructura exacta:
{
    "value": <número o null si no se encuentra>,
    "field_used": "<nombre del campo que usaste del JSON>",
    "explanation": "<breve explicación de por qué elegiste este valor>"
}

Si no encuentras datos que correspondan a esta métrica, responde:
{
    "value": null,
    "field_used": null,
    "explanation": "No se encontró un campo que corresponda a esta métrica en los datos"
}`

    try {
        const completion = await openai.chat.completions.create({
            model: 'gpt-4o-mini',
            messages: [
                {
                    role: 'system',
                    content: 'Eres un experto en interpretación de datos de marketing digital. Responde SOLO con JSON válido, sin markdown ni explicaciones adicionales.'
                },
                { role: 'user', content: prompt }
            ],
            temperature: 0.1,
            max_tokens: 300,
            response_format: { type: 'json_object' }
        })

        const text = completion.choices[0]?.message?.content || '{}'
        const result = JSON.parse(text)

        if (result.value !== null && result.value !== undefined && !isNaN(Number(result.value))) {
            return {
                value: Number(result.value),
                explanation: result.explanation
            }
        }

        return { value: null, explanation: result.explanation || 'No matching data found' }
    } catch (error: any) {
        console.error('[KPI AutoFill] OpenAI error:', error.message)
        return { value: null, explanation: `AI error: ${error.message}` }
    }
}

/**
 * Resolve the client's company_id to the actual agency UUID that owns the Google OAuth token.
 * The analytics dashboard does this same resolution — without it, getSearchMetrics/getWebMetrics
 * can't find the token because company_id may be a slug instead of a UUID.
 */
async function resolveAgencyId(companyId: string | null, clientId: string): Promise<string | null> {
    if (!companyId) return null

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(companyId)

    if (isUuid) {
        // Even if it's a UUID, verify it has a Google token. If not, find the actual token owner.
        const { data: hasToken } = await supabase
            .from('integration_tokens')
            .select('company_id')
            .eq('company_id', companyId)
            .eq('provider', 'google')
            .maybeSingle()

        if (hasToken) return companyId
    }

    // company_id is a slug OR no token found for that UUID — find any company with a Google token
    console.log(`[KPI AutoFill] company_id "${companyId}" is not a valid token owner, searching for Google token...`)
    const { data: tokenCompany } = await supabase
        .from('integration_tokens')
        .select('company_id')
        .eq('provider', 'google')
        .not('company_id', 'is', null)
        .limit(1)
        .maybeSingle()

    if (tokenCompany?.company_id) {
        console.log(`[KPI AutoFill] Resolved agencyId to token owner: ${tokenCompany.company_id}`)
        return tokenCompany.company_id
    }

    console.log(`[KPI AutoFill] No Google OAuth token found at all`)
    return null
}

/**
 * Main auto-fill function: processes all metrics for a given client, quarter, and month.
 */
export async function autoFillMonth(
    clientId: string,
    quarterId: string,
    month: number,
    year: number,
): Promise<AutoFillResult[]> {
    const results: AutoFillResult[] = []

    // 1. Get client integration config
    const { data: client } = await supabase
        .from('clients')
        .select('id, company_id, ga4_property_id, gsc_domain, google_ads_id, meta_ad_account_id, meta_page_id, instagram_account_id, meta_page_access_token')
        .eq('id', clientId)
        .single()

    if (!client) {
        return [{ metric_id: '', metric_name: '', source: '', status: 'error', message: 'Client not found' }]
    }

    // 1b. Resolve company_id to actual agency UUID that owns Google OAuth tokens
    const resolvedAgencyId = await resolveAgencyId(client.company_id, clientId)
    if (resolvedAgencyId && resolvedAgencyId !== client.company_id) {
        console.log(`[KPI AutoFill] Using resolved agency ID ${resolvedAgencyId} instead of ${client.company_id}`)
        client.company_id = resolvedAgencyId
    }

    // 2. Get all metrics for this quarter+month with their KPI definitions
    const { data: metrics } = await supabase
        .from('client_kpi_monthly_metrics')
        .select('id, component_kpi_id, month, actual_value, service_component_kpis(metric, kpi_class, source)')
        .eq('quarter_id', quarterId)
        .eq('month', month)

    if (!metrics || metrics.length === 0) {
        return [{ metric_id: '', metric_name: '', source: '', status: 'error', message: 'No metrics found for this month' }]
    }

    // 3. Group metrics by source to minimize API calls
    const { startDate, endDate } = getMonthDateRange(year, month)
    const sourceDataCache: Record<string, { data: any; sourceName: string } | null> = {}

    for (const metric of metrics) {
        const kpiDef = (metric as any).service_component_kpis
        const metricName = kpiDef?.metric || 'Unknown'
        const kpiClass = kpiDef?.kpi_class || 'GROWTH'
        const source = kpiDef?.source || ''

        // Check if source is supported
        const sourceType = SUPPORTED_SOURCES[source]
        if (!sourceType) {
            results.push({
                metric_id: metric.id,
                metric_name: metricName,
                source,
                status: 'manual',
                message: `Fuente "${source}" no tiene integración automática.`
            })
            continue
        }

        // Fetch data from source (cached per source type)
        if (!(sourceType in sourceDataCache)) {
            console.log(`[KPI AutoFill] Fetching ${sourceType} for client ${clientId}...`)
            sourceDataCache[sourceType] = await fetchSourceData(sourceType, client, startDate, endDate)
        }

        const sourceResult = sourceDataCache[sourceType]
        if (!sourceResult || !sourceResult.data) {
            results.push({
                metric_id: metric.id,
                metric_name: metricName,
                source,
                status: 'no_integration',
                message: `Cliente no tiene configurada la integración de ${source}.`
            })
            continue
        }

        // Use AI to interpret the value
        const interpretation = await interpretMetricValue(metricName, kpiClass, sourceResult.sourceName, sourceResult.data)

        if (interpretation.value !== null) {
            // Update the actual_value in DB
            const { error } = await supabase
                .from('client_kpi_monthly_metrics')
                .update({ actual_value: interpretation.value, is_automated: true, automation_source: source })
                .eq('id', metric.id)

            if (error) {
                results.push({
                    metric_id: metric.id,
                    metric_name: metricName,
                    source,
                    status: 'error',
                    message: `DB error: ${error.message}`
                })
            } else {
                // Also save a daily snapshot for chart tracking
                const today = new Date().toISOString().split('T')[0] // YYYY-MM-DD
                await supabase
                    .from('kpi_metric_daily_snapshots')
                    .upsert(
                        { metric_id: metric.id, snapshot_date: today, value: interpretation.value },
                        { onConflict: 'metric_id,snapshot_date' }
                    )

                results.push({
                    metric_id: metric.id,
                    metric_name: metricName,
                    source,
                    status: 'filled',
                    value: interpretation.value,
                    message: interpretation.explanation
                })
            }
        } else {
            results.push({
                metric_id: metric.id,
                metric_name: metricName,
                source,
                status: 'manual',
                message: interpretation.explanation || 'AI no pudo encontrar el dato en la respuesta de la integración.'
            })
        }
    }

    return results
}

/**
 * Auto-fill ALL clients for the current month.
 * Used by the daily cron job to keep metric values up to date.
 * Processes the CURRENT month's data (cumulative to today).
 */
export async function autoFillAllClients(): Promise<{ client: string; results: AutoFillResult[] }[]> {
    const now = new Date()
    const currentMonth = now.getMonth() + 1 // getMonth() is 0-indexed
    const currentYear = now.getFullYear()
    const currentQuarter = Math.ceil(currentMonth / 3)

    console.log(`[KPI AutoFill Cron] Running daily for ${currentYear}-${String(currentMonth).padStart(2, '0')} (Q${currentQuarter})`)

    // Find all quarters that exist for this year/quarter with status != 'rejected'
    const { data: quarters } = await supabase
        .from('client_kpi_quarters')
        .select('id, client_id, year, quarter, status')
        .eq('year', currentYear)
        .eq('quarter', currentQuarter)
        .neq('status', 'rejected')

    if (!quarters || quarters.length === 0) {
        console.log('[KPI AutoFill Cron] No quarters found to process')
        return []
    }

    const allResults: { client: string; results: AutoFillResult[] }[] = []

    for (const quarter of quarters) {
        console.log(`[KPI AutoFill Cron] Processing client ${quarter.client_id}, Q${quarter.quarter} ${quarter.year}`)
        try {
            const results = await autoFillMonth(quarter.client_id, quarter.id, currentMonth, currentYear)
            allResults.push({ client: quarter.client_id, results })
        } catch (error: any) {
            console.error(`[KPI AutoFill Cron] Error for client ${quarter.client_id}:`, error.message)
            allResults.push({
                client: quarter.client_id,
                results: [{ metric_id: '', metric_name: '', source: '', status: 'error', message: error.message }]
            })
        }
    }

    return allResults
}
