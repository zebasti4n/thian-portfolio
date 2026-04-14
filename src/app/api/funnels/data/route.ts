import { NextRequest, NextResponse } from 'next/server'
import { getUserFromRequest } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { resolveClientId } from '@/lib/utils/resolveClientId'
import { getMetaAdsMetrics } from '@/lib/meta/meta'
import { getGoogleAdsMetrics } from '@/lib/google/ads'
import { getSearchMetrics } from '@/lib/google/gsc'
import { getOrganicSearchKeyEvents } from '@/lib/google/ga4'
import { getIndustryBenchmarks } from '@/lib/ai/benchmarks'

interface ChannelData {
    invested: number
    reach: number
    clicks: number
    conversions: number
    leadsEfectivos: number
    ventas: number
    // Calculated
    ctr: number
    conversionRate: number
    costPerImpression: number
    costPerClick: number
    costPerConversion: number
    leadQualityRate: number
    costPerLead: number
    closeRate: number
    costPerSale: number
    // Estimation flags
    leadsEfectivosEstimated?: boolean
    ventasEstimated?: boolean
}

function safeDiv(a: number, b: number): number {
    return b > 0 ? a / b : 0
}

function buildChannelMetrics(
    invested: number,
    reach: number,
    clicks: number,
    conversions: number,
    leadsEfectivos: number | undefined | null,
    ventas: number | undefined | null,
    aiBenchmarks?: { leadEffectiveRate: number; closeRate: number } | null
): ChannelData {
    let finalLeads = Number(leadsEfectivos || 0)
    let finalVentas = Number(ventas || 0)
    let leadsEstimated = false
    let ventasEstimated = false

    // Apply AI benchmarks if manual data is missing (null or undefined)
    if (aiBenchmarks && conversions > 0) {
        if (leadsEfectivos === undefined || leadsEfectivos === null) {
            finalLeads = Math.round(conversions * aiBenchmarks.leadEffectiveRate)
            leadsEstimated = true
        }
        if (ventas === undefined || ventas === null) {
            finalVentas = Math.round(finalLeads * aiBenchmarks.closeRate)
            ventasEstimated = true
        }
    }

    return {
        invested,
        reach,
        clicks,
        conversions,
        leadsEfectivos: finalLeads,
        ventas: finalVentas,
        ctr: safeDiv(clicks, reach),
        conversionRate: safeDiv(conversions, clicks),
        costPerImpression: safeDiv(invested, reach),
        costPerClick: safeDiv(invested, clicks),
        costPerConversion: safeDiv(invested, conversions),
        leadQualityRate: safeDiv(finalLeads, conversions),
        costPerLead: safeDiv(invested, finalLeads),
        closeRate: safeDiv(finalVentas, finalLeads),
        costPerSale: safeDiv(invested, finalVentas),
        leadsEfectivosEstimated: leadsEstimated,
        ventasEstimated: ventasEstimated
    }
}

export async function GET(request: NextRequest) {
    try {
        const user = await getUserFromRequest()
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const { searchParams } = new URL(request.url)
        const rawClientId = searchParams.get('clientId') || searchParams.get('cid')
        const year = parseInt(searchParams.get('year') || new Date().getFullYear().toString())
        const month = parseInt(searchParams.get('month') || (new Date().getMonth() + 1).toString())

        // Resolve client
        const clientId = await resolveClientId(rawClientId)
        if (!clientId) {
            return NextResponse.json({ error: 'Client not found' }, { status: 404 })
        }

        // Get client config including sector and country for AI benchmarks
        const { data: client } = await supabaseAdmin
            .from('clients')
            .select('meta_ad_account_id, google_ads_id, ga4_property_id, gsc_domain, company_id, sector, country, monthly_amount')
            .eq('id', clientId)
            .single()

        if (!client) {
            return NextResponse.json({ error: 'Client not found' }, { status: 404 })
        }

        // Resolve sector name from catalog
        let sectorName = 'General'
        if (client.sector) {
            const { data: catalogItem } = await supabaseAdmin
                .from('catalog_options')
                .select('name')
                .eq('id', client.sector)
                .maybeSingle()
            if (catalogItem?.name) {
                sectorName = catalogItem.name
            }
        }

        // Calculate date range for the selected month
        const startDate = `${year}-${String(month).padStart(2, '0')}-01`
        const lastDay = new Date(year, month, 0).getDate()
        const endDate = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`

        // Fetch manual data for all channels
        const { data: manualRows } = await supabaseAdmin
            .from('funnel_manual_data')
            .select('*')
            .eq('client_id', clientId)
            .eq('year', year)
            .eq('month', month)

        const manualByChannel: Record<string, any> = {}
            ; (manualRows || []).forEach(row => {
                manualByChannel[row.channel] = row
            })

        // Fetch Brief for ROI config
        const { data: brief } = await supabaseAdmin
            .from('briefs')
            .select('average_ticket, purchase_recurrence, customer_duration')
            .eq('client_id', clientId)
            .maybeSingle()

        // Fetch AI benchmarks if client has a sector configured
        // These will be used to estimate leads/ventas when manual data is missing
        let aiBenchmarks: { leadEffectiveRate: number; closeRate: number } | null = null
        if (sectorName !== 'General') {
            aiBenchmarks = await getIndustryBenchmarks(sectorName, client.country || 'Global')
        }

        // Resolve agency ID for API calls (Google tokens belong to the agency/admin, not the client)
        // First try user's company_id from metadata, then fall back to DB lookup
        let agencyId = user.user_metadata?.company_id
        if (!agencyId) {
            const { data: u } = await supabaseAdmin.from('users').select('company_id').eq('id', user.id).single()
            agencyId = u?.company_id
        }

        // If agencyId is not a UUID (e.g. a slug like 'company_mt_agencia'), resolve via integration_tokens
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

        // ==========================================
        // GOOGLE ADS — API for invested/reach/clicks/conversions + Manual for leads/ventas
        // ==========================================
        let gadsInvested = 0, gadsReach = 0, gadsClicks = 0, gadsConversions = 0
        let gadsApiConnected = false

        if (client.google_ads_id && agencyId) {
            try {
                const gadsData = await getGoogleAdsMetrics(
                    agencyId,
                    client.google_ads_id,
                    startDate,
                    endDate,
                    clientId
                )
                if (gadsData?.totals) {
                    gadsInvested = gadsData.totals.spend || 0
                    gadsReach = gadsData.totals.impressions || 0
                    gadsClicks = gadsData.totals.clicks || 0
                    gadsConversions = gadsData.totals.conversions || 0
                    gadsApiConnected = true
                }
            } catch (e) {
                console.warn('[Funnels] Google Ads API error:', e)
            }
        }

        const gadsManual = manualByChannel['google_ads'] || {}
        const googleAds = buildChannelMetrics(
            gadsApiConnected ? gadsInvested : Number(gadsManual.invested || 0),
            gadsApiConnected ? gadsReach : Number(gadsManual.reach || 0),
            gadsApiConnected ? gadsClicks : Number(gadsManual.clicks || 0),
            gadsApiConnected ? gadsConversions : Number(gadsManual.conversions || 0),
            gadsManual.leads_efectivos, // Allow null/undefined to pass
            gadsManual.ventas,
            aiBenchmarks
        )

        // ==========================================
        // META ADS — API for invested/reach/clicks/conversions + Manual for leads/ventas
        // ==========================================
        let metaInvested = 0, metaReach = 0, metaClicks = 0, metaConversions = 0
        let metaApiConnected = false

        if (client.meta_ad_account_id) {
            try {
                const metaData = await getMetaAdsMetrics(client.meta_ad_account_id, startDate, endDate)
                if (metaData?.totals) {
                    metaInvested = metaData.totals.spend || 0
                    metaReach = metaData.totals.reach || 0
                    metaClicks = metaData.totals.clicks || 0
                    metaConversions = metaData.totals.conversions || 0
                    metaApiConnected = true
                }
            } catch (e) {
                console.warn('[Funnels] Meta API error:', e)
            }
        }

        const metaManual = manualByChannel['meta'] || {}
        const meta = buildChannelMetrics(
            metaApiConnected ? metaInvested : Number(metaManual.invested || 0),
            metaApiConnected ? metaReach : Number(metaManual.reach || 0),
            metaApiConnected ? metaClicks : Number(metaManual.clicks || 0),
            metaApiConnected ? metaConversions : Number(metaManual.conversions || 0),
            metaManual.leads_efectivos,
            metaManual.ventas,
            aiBenchmarks
        )

        // ==========================================
        // SEO — GSC for reach/clicks + GA4 for conversions (or manual) + no invested
        // ==========================================
        let seoReach = 0, seoClicks = 0, seoConversions = 0
        let seoGscConnected = false, seoGa4Connected = false

        if (client.gsc_domain && agencyId) {
            try {
                const gscData = await getSearchMetrics(agencyId, client.gsc_domain, startDate, endDate, clientId)
                if (gscData?.totals) {
                    seoReach = gscData.totals.impressions || 0
                    seoClicks = gscData.totals.clicks || 0
                    seoGscConnected = true
                }
            } catch (e) {
                console.warn('[Funnels] GSC error:', e)
            }
        }

        // Try GA4 for conversions (Organic Search key events)
        if (client.ga4_property_id && agencyId) {
            try {
                const keyEvents = await getOrganicSearchKeyEvents(agencyId, client.ga4_property_id, startDate, endDate, clientId)
                if (keyEvents !== null) {
                    seoConversions = keyEvents
                    seoGa4Connected = true
                }
            } catch (e) {
                console.warn('[Funnels] GA4 organic key events error:', e)
            }
        }

        const seoManual = manualByChannel['seo'] || {}
        const seo = buildChannelMetrics(
            0, // SEO has no invested
            seoGscConnected ? seoReach : Number(seoManual.reach || 0),
            seoGscConnected ? seoClicks : Number(seoManual.clicks || 0),
            seoGa4Connected ? seoConversions : Number(seoManual.conversions || 0),
            seoManual.leads_efectivos,
            seoManual.ventas,
            aiBenchmarks
        )

        // ==========================================
        // TOTALES
        // ==========================================
        const crmManual = manualByChannel['crm']
        const hasCrmLeads = crmManual && (crmManual.leads_efectivos !== null && crmManual.leads_efectivos !== undefined)
        const hasCrmVentas = crmManual && (crmManual.ventas !== null && crmManual.ventas !== undefined)

        const totals = buildChannelMetrics(
            googleAds.invested + meta.invested + seo.invested,
            googleAds.reach + meta.reach + seo.reach,
            googleAds.clicks + meta.clicks + seo.clicks,
            googleAds.conversions + meta.conversions + seo.conversions,
            hasCrmLeads ? Number(crmManual.leads_efectivos) : (googleAds.leadsEfectivos + meta.leadsEfectivos + seo.leadsEfectivos),
            hasCrmVentas ? Number(crmManual.ventas) : (googleAds.ventas + meta.ventas + seo.ventas),
            null  // totals don't need benchmarks, already applied to channels
        )

        // Propagate estimation flags from channels to totals, unless overridden by CRM
        totals.leadsEfectivosEstimated = !hasCrmLeads && (googleAds.leadsEfectivosEstimated || meta.leadsEfectivosEstimated || seo.leadsEfectivosEstimated)
        totals.ventasEstimated = !hasCrmVentas && (googleAds.ventasEstimated || meta.ventasEstimated || seo.ventasEstimated)

        // ==========================================
        // ROI — Use first non-zero ROI config found or default
        // ==========================================
        // ==========================================
        // ROI — Use Brand Brief as primary source or fallback to manual data
        // ==========================================
        let agencyFee = Number(client.monthly_amount || 0)

        // Proportional fee if it's the current month
        const now = new Date()
        const isCurrentMonth = year === now.getFullYear() && month === (now.getMonth() + 1)
        if (isCurrentMonth) {
            const daysInMonth = new Date(year, month, 0).getDate()
            const currentDay = now.getDate()
            agencyFee = (agencyFee / daysInMonth) * currentDay
        }

        const adSpend = totals.invested
        const totalInvestment = adSpend + agencyFee

        const ticketPromedio = Number(brief?.average_ticket || 0)
        const recurrencia = Number(brief?.purchase_recurrence || 1)
        const duracionCliente = Number(brief?.customer_duration || 1)
        const ltv = ticketPromedio * recurrencia * duracionCliente
        const totalVentas = totals.ventas

        // Income (Immediate vs LTV)
        const immediateRevenue = ticketPromedio * totalVentas
        const ltvRevenue = ltv * totalVentas

        // ROI = ( (LTV Revenue) - (Total Investment) ) / (Total Investment) * 100
        const netProfit = ltvRevenue - totalInvestment
        const roi = totalInvestment > 0 ? (netProfit / totalInvestment) * 100 : 0

        // ROAS = (Immediate Revenue) / (Ad Spend)
        const roas = adSpend > 0 ? immediateRevenue / adSpend : 0

        return NextResponse.json({
            success: true,
            year,
            month,
            channels: {
                googleAds: { ...googleAds, source: gadsApiConnected ? 'api' : 'manual' },
                meta: { ...meta, source: metaApiConnected ? 'api' : 'manual' },
                seo: { ...seo, source: { reach: seoGscConnected ? 'gsc' : 'manual', clicks: seoGscConnected ? 'gsc' : 'manual', conversions: seoGa4Connected ? 'ga4' : 'manual' } },
            },
            totals,
            roi: {
                ticketPromedio,
                recurrencia,
                duracionCliente,
                ltv,
                ingresosNuevos: ltvRevenue, // Keep for backward compatibility if needed
                immediateRevenue,
                adSpend,
                agencyFee,
                totalInvestment,
                roi,
                roas,
            },
            benchmarks: aiBenchmarks,
            dateRange: { start: startDate, end: endDate }
        })

    } catch (error) {
        console.error('[Funnels] Error:', error)
        return NextResponse.json({ error: 'Failed to fetch funnel data' }, { status: 500 })
    }
}
