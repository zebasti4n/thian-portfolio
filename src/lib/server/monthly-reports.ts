import { pool } from '@/lib/server/db'
import { getMetaAdsMetrics } from '@/lib/meta/meta'
import { getGoogleAdsMetrics } from '@/lib/google/ads'
import { getSearchMetrics } from '@/lib/google/gsc'
import { getWebMetrics, getTotalKeyEvents } from '@/lib/google/ga4'
import { getIndustryBenchmarks } from '@/lib/ai/benchmarks'
import { getMetaSocialMetrics } from '@/lib/meta/social'
import { renderMonthlyReportPdfBuffer } from '@/lib/server/monthly-report-pdf'
import { sendMonthlyReportViaSes } from '@/lib/server/monthly-report-email'

type ReportRecipient = {
    name: string
    email: string
    source: string
}

type ReportPeriod = {
    year: number
    month: number
    startDate: string
    endDate: string
    monthKey: string
    label: string
    quarter: number
}

function getMonthNameEs(month: number) {
    const names = ['', 'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
    return names[month] || ''
}

function getQuarterFromMonth(month: number) {
    if (month <= 3) return 1
    if (month <= 6) return 2
    if (month <= 9) return 3
    return 4
}

function getQuarterMonths(quarter: number) {
    if (quarter === 1) return [1, 2, 3]
    if (quarter === 2) return [4, 5, 6]
    if (quarter === 3) return [7, 8, 9]
    return [10, 11, 12]
}

function safeDiv(a: number, b: number) {
    return b > 0 ? a / b : 0
}

function normalizeText(value: string | null | undefined) {
    return String(value || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toUpperCase()
        .trim()
}

function mapComponentGroup(name: string, functionArea: string | null, category: string | null) {
    const normalized = normalizeText(name)
    const normalizedFunction = normalizeText(functionArea)
    const normalizedCategory = normalizeText(category)

    if (normalized.includes('SEO')) return 'SEO'
    if (normalized.includes('WEB') || normalized.includes('HOSTING') || normalized.includes('LANDING')) return 'Web'
    if (normalized.includes('META') || normalized.includes('GOOGLE') || normalized.includes('ADS') || normalized.includes('TIKTOK') || normalized.includes('LINKED')) return 'Pauta Digital'
    if (normalized.includes('RRSS') || normalized.includes('REDES') || normalized.includes('CONTENIDO')) return 'Redes Sociales'
    if (normalizedFunction === 'ANALITICA' || normalizedCategory === 'REPORTES') return 'Analitica'
    if (normalizedFunction === 'TECNOLOGIA') return 'Web'
    return 'Otros'
}

function getPreviousMonthPeriod(now = new Date()): ReportPeriod {
    const date = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    const year = date.getFullYear()
    const month = date.getMonth() + 1
    const lastDay = new Date(year, month, 0).getDate()

    return {
        year,
        month,
        startDate: `${year}-${String(month).padStart(2, '0')}-01`,
        endDate: `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`,
        monthKey: `${year}-${String(month).padStart(2, '0')}`,
        label: `${getMonthNameEs(month)} ${year}`,
        quarter: getQuarterFromMonth(month),
    }
}

async function resolveGoogleAgencyId(companyId: string | null) {
    if (companyId && /^[0-9a-f-]{36}$/i.test(companyId)) return companyId

    const { rows } = await pool.query(
        `SELECT company_id
         FROM integration_tokens
         WHERE provider = 'google'
           AND scope ILIKE '%analytics.readonly%'
           AND company_id IS NOT NULL
         ORDER BY updated_at DESC
         LIMIT 1`
    )

    return rows[0]?.company_id ? String(rows[0].company_id) : null
}

async function getClientBase(clientId: string) {
    const { rows } = await pool.query(
        `SELECT c.id, c.name, c.company_id, co.name AS company_name, c.total_budget, c.remaining_budget, c.monthly_amount, c.currency,
                c.metadata, c.sector, c.country, c.meta_ad_account_id, c.google_ads_id, c.ga4_property_id, c.gsc_domain,
                c.main_contact_id, c.billing_email, c.report_strategy, c.report_webmaster,
                c.meta_page_id, c.instagram_account_id, c.meta_page_access_token
         FROM clients
         c
         LEFT JOIN companies co ON co.id = c.company_id
         WHERE c.id = $1
         LIMIT 1`,
        [clientId]
    )
    return rows[0] || null
}

async function getContractedComponents(clientId: string) {
    const { rows } = await pool.query(
        `SELECT sc.id, sc.name, sc.function_area, sc.category, sc.subcategory
         FROM client_contracted_services ccs
         JOIN service_components sc ON sc.id = ccs.component_id
         WHERE ccs.client_id = $1
           AND sc.active = true
         ORDER BY sc.function_area, sc.category, sc.subcategory, sc.name`,
        [clientId]
    )
    return rows
}

async function getReportRecipients(clientId: string) {
    const { rows: clientRows } = await pool.query(
        `SELECT id, name, company_id, main_contact_id, billing_email
         FROM clients
         WHERE id = $1
         LIMIT 1`,
        [clientId]
    )
    const client = clientRows[0]
    if (!client) return [] as ReportRecipient[]

    const recipients = new Map<string, ReportRecipient>()
    const pushRecipient = (email: string | null | undefined, name: string | null | undefined, source: string) => {
        const safeEmail = String(email || '').trim().toLowerCase()
        if (!safeEmail || !safeEmail.includes('@')) return
        if (!recipients.has(safeEmail)) {
            recipients.set(safeEmail, {
                email: safeEmail,
                name: String(name || safeEmail.split('@')[0] || 'Contacto'),
                source,
            })
        }
    }

    if (client.billing_email) {
        pushRecipient(client.billing_email, client.name, 'billing_email')
    }

    const { rows: userRows } = await pool.query(
        `SELECT id, name, email, user_type
         FROM users
         WHERE is_active = true
           AND (
             id = $1
             OR client_id = $2
             OR ($3::text <> '' AND company_id = $3)
           )
         ORDER BY created_at ASC`,
        [client.main_contact_id, client.id, client.company_id || '']
    )

    userRows.forEach((row: Record<string, unknown>) => {
        pushRecipient(String(row.email || ''), String(row.name || ''), `user:${String(row.user_type || '')}`)
    })

    return Array.from(recipients.values())
}

function applyRecipientOverride(recipients: ReportRecipient[], overrideEmail?: string | null) {
    const safeEmail = String(overrideEmail || '').trim().toLowerCase()
    if (!safeEmail || !safeEmail.includes('@')) return recipients

    return [{
        email: safeEmail,
        name: safeEmail.split('@')[0] || 'Test',
        source: 'override',
    }]
}

async function getKpiSection(clientId: string, period: ReportPeriod) {
    const { rows: quarterRows } = await pool.query(
        `SELECT id, year, quarter, status, approved_by_client, approved_by_agency
         FROM client_kpi_quarters
         WHERE client_id = $1
           AND year = $2
           AND quarter = $3
         LIMIT 1`,
        [clientId, period.year, period.quarter]
    )

    const quarter = quarterRows[0]
    if (!quarter) {
        return {
            quarter: null,
            month: null,
            quarterComparison: [],
            componentSummary: [],
        }
    }

    const { rows: metricRows } = await pool.query(
        `SELECT m.id, m.month, m.coeficient, m.target_value, m.actual_value, m.component_kpi_id,
                sk.metric, sk.kpi_class, sk.data_type, sk.impact, sk.source,
                sc.id AS component_id, sc.name AS component_name, sc.function_area, sc.category, sc.subcategory
         FROM client_kpi_monthly_metrics m
         JOIN service_component_kpis sk ON sk.id = m.component_kpi_id
         LEFT JOIN service_components sc ON sc.id = sk.component_id
         WHERE m.quarter_id = $1
         ORDER BY m.month ASC, sk.metric ASC`,
        [quarter.id]
    )

    const quarterMonths = getQuarterMonths(period.quarter)

    const buildMetric = (row: Record<string, unknown>) => {
        const coef = Number(row.coeficient || 0)
        const actual = row.actual_value == null ? null : Number(row.actual_value)
        const target = row.target_value == null ? null : Number(row.target_value)
        const metricName = String(row.metric || '')
        const normalizedMetric = normalizeText(metricName)
        const isCumulative = /SEGUIDORES|SUSCRIPTORES|FOLLOWERS|AUDIENCIA|FANS/.test(normalizedMetric)
        const isInverse = /POSICION|CPA|CPC|CAC|COSTO|REBOTE|BOUNCE/.test(normalizedMetric)

        let ratio = 0
        if (actual != null && target != null && target !== 0) {
            if (isInverse && actual !== 0) ratio = target / actual
            else if (isCumulative) ratio = actual / target
            else ratio = actual / target
        }

        return {
            id: String(row.id),
            metric: metricName,
            kpi_class: String(row.kpi_class || ''),
            data_type: String(row.data_type || ''),
            impact: String(row.impact || ''),
            source: String(row.source || ''),
            coeficient: coef,
            target_value: target,
            actual_value: actual,
            peso_especifico: ratio * coef,
            component_id: String(row.component_id || ''),
            component_name: String(row.component_name || ''),
            function_area: String(row.function_area || ''),
            category: String(row.category || ''),
            subcategory: String(row.subcategory || ''),
        }
    }

    const byMonth = quarterMonths.map((month) => {
        const metrics = metricRows.filter((row: Record<string, unknown>) => Number(row.month) === month).map(buildMetric)
        return {
            month,
            month_name: getMonthNameEs(month),
            kpi: metrics.reduce((acc, metric) => acc + metric.peso_especifico, 0),
            total_coeficient: metrics.reduce((acc, metric) => acc + metric.coeficient, 0),
            metrics,
        }
    })

    const monthSummary = byMonth.find((item) => item.month === period.month) || null
    const componentMap = new Map<string, {
        component_name: string
        function_area: string
        category: string
        subcategory: string
        group: string
        metrics_count: number
        weighted_progress: number
        top_metric: string
    }>()

    ;(monthSummary?.metrics || []).forEach((metric) => {
        const key = metric.component_id || metric.component_name || metric.metric
        const existing = componentMap.get(key) || {
            component_name: metric.component_name || 'Sin componente',
            function_area: metric.function_area,
            category: metric.category,
            subcategory: metric.subcategory,
            group: mapComponentGroup(metric.component_name, metric.function_area, metric.category),
            metrics_count: 0,
            weighted_progress: 0,
            top_metric: metric.metric,
        }
        existing.metrics_count += 1
        existing.weighted_progress += metric.peso_especifico
        componentMap.set(key, existing)
    })

    return {
        quarter: {
            id: quarter.id,
            year: Number(quarter.year),
            quarter: Number(quarter.quarter),
            status: String(quarter.status || ''),
            approved_by_client: Boolean(quarter.approved_by_client),
            approved_by_agency: Boolean(quarter.approved_by_agency),
        },
        month: monthSummary,
        quarterComparison: byMonth,
        componentSummary: Array.from(componentMap.values()).sort((a, b) => b.weighted_progress - a.weighted_progress),
    }
}

function buildChannelMetrics(
    invested: number,
    reach: number,
    clicks: number,
    conversions: number,
    leadsEfectivos: number | undefined | null,
    ventas: number | undefined | null,
    aiBenchmarks?: { leadEffectiveRate: number; closeRate: number } | null
) {
    let finalLeads = Number(leadsEfectivos || 0)
    let finalVentas = Number(ventas || 0)
    let leadsEstimated = false
    let ventasEstimated = false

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
        ventasEstimated: ventasEstimated,
    }
}

async function getFunnelsSection(clientId: string, period: ReportPeriod) {
    const client = await getClientBase(clientId)
    if (!client) return null

    let sectorName = 'General'
    if (client.sector) {
        const { rows: sectorRows } = await pool.query(
            `SELECT name
             FROM catalog_options
             WHERE id = $1
             LIMIT 1`,
            [client.sector]
        )
        if (sectorRows[0]?.name) sectorName = String(sectorRows[0].name)
    }

    let aiBenchmarks: { leadEffectiveRate: number; closeRate: number } | null = null
    if (sectorName !== 'General') {
        aiBenchmarks = await getIndustryBenchmarks(sectorName, String(client.country || 'Global')).catch(() => null)
    }

    const { rows: manualRows } = await pool.query(
        `SELECT channel, invested, reach, clicks, conversions, leads_efectivos, ventas
         FROM funnel_manual_data
         WHERE client_id = $1
           AND year = $2
           AND month = $3`,
        [clientId, period.year, period.month]
    )

    const manualByChannel: Record<string, Record<string, unknown>> = {}
    manualRows.forEach((row: Record<string, unknown>) => {
        manualByChannel[String(row.channel || '')] = row
    })

    const { rows: briefRows } = await pool.query(
        `SELECT average_ticket, purchase_recurrence, customer_duration
         FROM briefs
         WHERE client_id = $1
         LIMIT 1`,
        [clientId]
    )
    const brief = briefRows[0] || {}

    const agencyId = await resolveGoogleAgencyId(String(client.company_id || ''))
    let googleTotals = { spend: 0, impressions: 0, clicks: 0, conversions: 0 }
    let metaTotals = { spend: 0, reach: 0, clicks: 0, conversions: 0 }
    let seoTotals = { impressions: 0, clicks: 0, conversions: 0, position: 0 }

    if (client.google_ads_id && agencyId) {
        const googleData = await getGoogleAdsMetrics(
            agencyId,
            String(client.google_ads_id),
            period.startDate,
            period.endDate,
            clientId
        ).catch(() => null)
        if (googleData?.totals) googleTotals = googleData.totals
    }

    if (client.meta_ad_account_id) {
        const metaData = await getMetaAdsMetrics(String(client.meta_ad_account_id), period.startDate, period.endDate).catch(() => null)
        if (metaData?.totals) {
            metaTotals = {
                spend: Number(metaData.totals.spend || 0),
                reach: Number(metaData.totals.reach || 0),
                clicks: Number(metaData.totals.clicks || 0),
                conversions: Number(metaData.totals.conversions || 0),
            }
        }
    }

    if (client.gsc_domain && agencyId) {
        const seoData = await getSearchMetrics(
            agencyId,
            String(client.gsc_domain),
            period.startDate,
            period.endDate,
            clientId
        ).catch(() => null)
        if (seoData?.totals) {
            seoTotals = {
                impressions: Number(seoData.totals.impressions || 0),
                clicks: Number(seoData.totals.clicks || 0),
                conversions: 0,
                position: Number(seoData.totals.position || 0),
            }
        }
    }

    if (client.ga4_property_id && agencyId) {
        const keyEvents = await getTotalKeyEvents(
            agencyId,
            String(client.ga4_property_id),
            period.startDate,
            period.endDate,
            clientId
        ).catch(() => null)
        if (keyEvents != null) seoTotals.conversions = Number(keyEvents || 0)
    }

    const googleManual = manualByChannel.google_ads || {}
    const metaManual = manualByChannel.meta || {}
    const seoManual = manualByChannel.seo || {}
    const crmManual = manualByChannel.crm || {}

    const googleAds = buildChannelMetrics(
        googleTotals.spend || Number(googleManual.invested || 0),
        googleTotals.impressions || Number(googleManual.reach || 0),
        googleTotals.clicks || Number(googleManual.clicks || 0),
        googleTotals.conversions || Number(googleManual.conversions || 0),
        googleManual.leads_efectivos as number | undefined | null,
        googleManual.ventas as number | undefined | null,
        aiBenchmarks
    )

    const meta = buildChannelMetrics(
        metaTotals.spend || Number(metaManual.invested || 0),
        metaTotals.reach || Number(metaManual.reach || 0),
        metaTotals.clicks || Number(metaManual.clicks || 0),
        metaTotals.conversions || Number(metaManual.conversions || 0),
        metaManual.leads_efectivos as number | undefined | null,
        metaManual.ventas as number | undefined | null,
        aiBenchmarks
    )

    const seo = buildChannelMetrics(
        0,
        seoTotals.impressions || Number(seoManual.reach || 0),
        seoTotals.clicks || Number(seoManual.clicks || 0),
        seoTotals.conversions || Number(seoManual.conversions || 0),
        seoManual.leads_efectivos as number | undefined | null,
        seoManual.ventas as number | undefined | null,
        aiBenchmarks
    )

    const hasCrmLeads = crmManual.leads_efectivos !== undefined && crmManual.leads_efectivos !== null
    const hasCrmVentas = crmManual.ventas !== undefined && crmManual.ventas !== null
    const totals = buildChannelMetrics(
        googleAds.invested + meta.invested + seo.invested,
        googleAds.reach + meta.reach + seo.reach,
        googleAds.clicks + meta.clicks + seo.clicks,
        googleAds.conversions + meta.conversions + seo.conversions,
        hasCrmLeads ? Number(crmManual.leads_efectivos) : (googleAds.leadsEfectivos + meta.leadsEfectivos + seo.leadsEfectivos),
        hasCrmVentas ? Number(crmManual.ventas) : (googleAds.ventas + meta.ventas + seo.ventas)
    )
    totals.leadsEfectivosEstimated = !hasCrmLeads && (googleAds.leadsEfectivosEstimated || meta.leadsEfectivosEstimated || seo.leadsEfectivosEstimated)
    totals.ventasEstimated = !hasCrmVentas && (googleAds.ventasEstimated || meta.ventasEstimated || seo.ventasEstimated)

    const ticketPromedio = Number(brief.average_ticket || 0)
    const recurrencia = Number(brief.purchase_recurrence || 1)
    const duracionCliente = Number(brief.customer_duration || 1)
    const ltv = ticketPromedio * recurrencia * duracionCliente
    const adSpend = totals.invested
    const agencyFee = Number(client.monthly_amount || 0)
    const totalInvestment = adSpend + agencyFee
    const immediateRevenue = ticketPromedio * totals.ventas
    const ltvRevenue = ltv * totals.ventas

    return {
        channels: {
            googleAds,
            meta,
            seo: {
                ...seo,
                averagePosition: Number(seoTotals.position || 0),
            },
        },
        totals,
        activeChannelsCount: [googleAds.invested > 0 || googleAds.clicks > 0, meta.invested > 0 || meta.clicks > 0, seo.clicks > 0 || seo.reach > 0].filter(Boolean).length,
        roi: {
            ticketPromedio,
            recurrencia,
            duracionCliente,
            ltv,
            immediateRevenue,
            ltvRevenue,
            adSpend,
            agencyFee,
            totalInvestment,
            roi: totalInvestment > 0 ? ((ltvRevenue - totalInvestment) / totalInvestment) * 100 : 0,
            roas: adSpend > 0 ? immediateRevenue / adSpend : 0,
        },
    }
}

async function getHomeSection(clientId: string, period: ReportPeriod) {
    const client = await getClientBase(clientId)
    if (!client) return null

    const endNextDate = new Date(`${period.endDate}T00:00:00`)
    endNextDate.setDate(endNextDate.getDate() + 1)

    const [{ rows: ticketRows }, { rows: meetingRows }, funnels, analytics] = await Promise.all([
        pool.query(
            `SELECT
                COUNT(*) FILTER (WHERE created_at >= $1 AND created_at < $2) AS tickets_created,
                COUNT(*) FILTER (
                    WHERE created_at >= $1
                      AND created_at < $2
                      AND status = 'CERRADO'
                ) AS tickets_resolved,
                COUNT(*) FILTER (
                    WHERE created_at >= $1
                      AND created_at < $2
                      AND status NOT IN ('SOLUCIONADO', 'APROBADO CLIENTE', 'CERRADO')
                      AND closed_at IS NULL
                ) AS active_tickets
             FROM tickets
             WHERE company_id = $3 OR company_id = $4`,
            [period.startDate, endNextDate.toISOString().slice(0, 10), client.company_id, clientId]
        ),
        pool.query(
            `SELECT
                COALESCE(meeting_type, 'Sin tipo') AS meeting_type,
                COUNT(*)::int AS total
             FROM meetings m
             LEFT JOIN service_components sc ON m.service_component_id = sc.id
             WHERE m.client_id = $1
               AND m.status != 'cancelled'
               AND m.scheduled_date >= $2
               AND m.scheduled_date < $3
               AND (sc.name IS NULL OR TRIM(sc.name) = '' OR sc.name !~* 'comit[eé]\\s+interno')
             GROUP BY COALESCE(meeting_type, 'Sin tipo')
             ORDER BY total DESC, meeting_type ASC`,
            [clientId, period.startDate, endNextDate.toISOString().slice(0, 10)]
        ),
        getFunnelsSection(clientId, period),
        (async () => {
            const agencyId = await resolveGoogleAgencyId(String(client.company_id || ''))
            let visitors = 0
            let conversions = 0
            let reach = 0
            let topChannel = 'N/A'

            if (client.ga4_property_id && agencyId) {
                const webData = await getWebMetrics(agencyId, String(client.ga4_property_id), period.startDate, period.endDate, clientId).catch(() => null)
                if (webData?.totals?.users) visitors = Number(webData.totals.users || 0)
                if (webData?.acquisition?.sources?.length) {
                    const sorted = [...webData.acquisition.sources].sort((a: Record<string, unknown>, b: Record<string, unknown>) => Number(b.sessions || 0) - Number(a.sessions || 0))
                    topChannel = String(sorted[0]?.source || 'N/A')
                }

                const keyEvents = await getTotalKeyEvents(agencyId, String(client.ga4_property_id), period.startDate, period.endDate, clientId).catch(() => null)
                if (keyEvents != null) conversions = Number(keyEvents || 0)
            }

            if (client.meta_ad_account_id) {
                const metaData = await getMetaAdsMetrics(String(client.meta_ad_account_id), period.startDate, period.endDate).catch(() => null)
                reach += Number(metaData?.totals?.reach || 0)
            }

            if (client.gsc_domain && agencyId) {
                const seoData = await getSearchMetrics(agencyId, String(client.gsc_domain), period.startDate, period.endDate, clientId).catch(() => null)
                reach += Number(seoData?.totals?.impressions || 0)
            }

            return { visitors, conversions, reach, topChannel }
        })(),
    ])

    const ticketSummary = ticketRows[0] || {}
    const ticketsCreated = Number(ticketSummary.tickets_created || 0)
    const ticketsResolved = Number(ticketSummary.tickets_resolved || 0)
    const budgetExecuted = Number(funnels?.totals?.invested || 0)
    const budgetTotal = Number(client.total_budget || 0)
    const meetingsByType = meetingRows.map((row: Record<string, unknown>) => ({
        type: String(row.meeting_type || 'Sin tipo'),
        total: Number(row.total || 0),
    }))
    const meetingsTotal = meetingsByType.reduce((sum, item) => sum + item.total, 0)

    return {
        analytics,
        budget: {
            total: budgetTotal,
            remaining: Number(client.remaining_budget || 0),
            executed: budgetExecuted,
            executionRate: budgetTotal > 0 ? (budgetExecuted / budgetTotal) * 100 : 0,
            breakdown: Array.isArray(client.metadata?.ads_budget_breakdown) ? client.metadata.ads_budget_breakdown : [],
        },
        tickets: {
            active: Number(ticketSummary.active_tickets || 0),
            created: ticketsCreated,
            resolved: ticketsResolved,
            resolvedRate: ticketsCreated > 0 ? (ticketsResolved / ticketsCreated) * 100 : 0,
        },
        meetings: {
            total: meetingsTotal,
            byType: meetingsByType,
        },
        totalChannels: Number(funnels?.activeChannelsCount || 0),
    }
}

function buildComponentHighlights(contractedComponents: Record<string, unknown>[], funnels: Record<string, unknown> | null, kpiSection: Record<string, unknown>) {
    const highlights = new Map<string, Record<string, unknown>>()

    contractedComponents.forEach((component) => {
        const name = String(component.name || '')
        const group = mapComponentGroup(name, String(component.function_area || ''), String(component.category || ''))
        if (group === 'Otros') return

        if (!highlights.has(group)) {
            highlights.set(group, {
                group,
                components: [],
                headline: null,
            })
        }

        const entry = highlights.get(group)!
        ;(entry.components as string[]).push(name)
    })

    const componentSummary = Array.isArray(kpiSection.componentSummary) ? kpiSection.componentSummary as Record<string, unknown>[] : []

    highlights.forEach((entry, group) => {
        const kpiHit = componentSummary.find((component) => String(component.group || '') === group)

        if (group === 'SEO' && funnels?.channels) {
            const seo = (funnels.channels as Record<string, unknown>).seo as Record<string, unknown>
            entry.headline = {
                label: 'Resumen principal',
                values: {
                    clicks: Number(seo?.clicks || 0),
                    impressions: Number(seo?.reach || 0),
                    averagePosition: Number(seo?.averagePosition || 0),
                },
            }
        } else if (group === 'Pauta Digital' && funnels?.channels) {
            const googleAds = (funnels.channels as Record<string, unknown>).googleAds as Record<string, unknown>
            const meta = (funnels.channels as Record<string, unknown>).meta as Record<string, unknown>
            entry.headline = {
                label: 'Resumen principal',
                values: {
                    invested: Number(googleAds?.invested || 0) + Number(meta?.invested || 0),
                    clicks: Number(googleAds?.clicks || 0) + Number(meta?.clicks || 0),
                    conversions: Number(googleAds?.conversions || 0) + Number(meta?.conversions || 0),
                },
            }
        } else if (group === 'Redes Sociales' && funnels?.channels) {
            const meta = (funnels.channels as Record<string, unknown>).meta as Record<string, unknown>
            entry.headline = {
                label: 'Resumen principal',
                values: {
                    reach: Number(meta?.reach || 0),
                    clicks: Number(meta?.clicks || 0),
                    conversions: Number(meta?.conversions || 0),
                },
            }
        } else if (group === 'Analitica' && funnels?.totals) {
            const totals = funnels.totals as Record<string, unknown>
            entry.headline = {
                label: 'Resumen principal',
                values: {
                    leadsEfectivos: Number(totals?.leadsEfectivos || 0),
                    ventas: Number(totals?.ventas || 0),
                    roi: Number((funnels.roi as Record<string, unknown>)?.roi || 0),
                },
            }
        } else if (group === 'Web') {
            entry.headline = kpiHit ? {
                label: 'Resumen principal',
                values: {
                    weightedProgress: Number(kpiHit.weighted_progress || 0),
                    metricsCount: Number(kpiHit.metrics_count || 0),
                    topMetric: String(kpiHit.top_metric || ''),
                },
            } : null
        }

        if (!entry.headline && kpiHit) {
            entry.headline = {
                label: 'Resumen principal',
                values: {
                    weightedProgress: Number(kpiHit.weighted_progress || 0),
                    metricsCount: Number(kpiHit.metrics_count || 0),
                    topMetric: String(kpiHit.top_metric || ''),
                },
            }
        }
    })

    return Array.from(highlights.values())
}

async function getAnalyticsComponentHighlights(clientId: string, period: ReportPeriod, funnels: Record<string, unknown> | null) {
    const client = await getClientBase(clientId)
    if (!client) return []

    const agencyId = await resolveGoogleAgencyId(String(client.company_id || ''))
    const highlights: Array<Record<string, unknown>> = []

    if (client.ga4_property_id && agencyId) {
        const webData = await getWebMetrics(agencyId, String(client.ga4_property_id), period.startDate, period.endDate, clientId).catch(() => null)
        if (webData?.totals) {
            highlights.push({
                group: 'Web',
                cards: [
                    { label: 'Sesiones', value: Number(webData.totals.sessions || 0) },
                    { label: 'Usuarios totales', value: Number(webData.totals.totalUsers || 0) },
                    { label: 'Usuarios activos', value: Number(webData.totals.users || 0) },
                    { label: 'Nuevos usuarios', value: Number(webData.totals.newUsers || 0) },
                ],
            })
        }
    }

    if (client.gsc_domain && agencyId) {
        const seoData = await getSearchMetrics(agencyId, String(client.gsc_domain), period.startDate, period.endDate, clientId).catch(() => null)
        if (seoData?.totals) {
            highlights.push({
                group: 'SEO',
                cards: [
                    { label: 'Clicks', value: Number(seoData.totals.clicks || 0) },
                    { label: 'Impresiones', value: Number(seoData.totals.impressions || 0) },
                    { label: 'CTR', value: Number(seoData.totals.ctr || 0), type: 'percent_literal' },
                    { label: 'Consultas', value: Number(seoData.totals.queries || 0) },
                    { label: 'Posición', value: Number(seoData.totals.position || 0), digits: 1 },
                ],
            })
        }
    }

    if (funnels?.channels) {
        const googleAds = (funnels.channels as Record<string, unknown>).googleAds as Record<string, unknown>
        const meta = (funnels.channels as Record<string, unknown>).meta as Record<string, unknown>
        highlights.push({
            group: 'Pauta Digital',
            cards: [
                { label: 'Inversión', value: Number(googleAds?.invested || 0) + Number(meta?.invested || 0), type: 'money' },
                { label: 'Alcance', value: Number(googleAds?.reach || 0) + Number(meta?.reach || 0) },
                { label: 'Clicks', value: Number(googleAds?.clicks || 0) + Number(meta?.clicks || 0) },
                { label: 'Conversiones', value: Number(googleAds?.conversions || 0) + Number(meta?.conversions || 0) },
            ],
        })
    }

    if (client.meta_page_id || client.instagram_account_id) {
        const socialData = await getMetaSocialMetrics(
            String(client.meta_page_id || ''),
            client.instagram_account_id ? String(client.instagram_account_id) : null,
            period.startDate,
            period.endDate,
            client.meta_page_access_token ? String(client.meta_page_access_token) : undefined
        ).catch(() => null)

        if (socialData?.facebook || socialData?.instagram) {
            const fbFollowers = Number(socialData.facebook?.followers || 0)
            const igFollowers = Number(socialData.instagram?.followers || 0)
            const totalReach = Number(socialData.facebook?.insights?.reach || 0) + Number(socialData.instagram?.insights?.reach || 0)
            const totalEngagement = Number(socialData.facebook?.insights?.engagement || 0) + Number(socialData.instagram?.insights?.engagement || 0)
            const avgPostsPerWeek = (
                Number(socialData.facebook?.calculated?.postsPerWeek || 0) +
                Number(socialData.instagram?.calculated?.postsPerWeek || 0)
            )

            highlights.push({
                group: 'Redes Sociales',
                cards: [
                    { label: 'Seguidores', value: fbFollowers + igFollowers },
                    { label: 'Alcance', value: totalReach },
                    { label: 'Engagement', value: totalEngagement },
                    { label: 'Posts/semana', value: avgPostsPerWeek, digits: 1 },
                ],
            })
        }
    }

    return highlights
}

export async function buildMonthlyReportPayload(clientId: string, opts?: { now?: Date; recipientOverride?: string | null }) {
    const period = getPreviousMonthPeriod(opts?.now)
    const client = await getClientBase(clientId)
    if (!client) throw new Error('Client not found')

    const [recipients, contractedComponents, kpiSection, homeSection, funnels] = await Promise.all([
        getReportRecipients(clientId),
        getContractedComponents(clientId),
        getKpiSection(clientId, period),
        getHomeSection(clientId, period),
        getFunnelsSection(clientId, period),
    ])
    const analyticsComponentHighlights = await getAnalyticsComponentHighlights(clientId, period, funnels)

    return {
        event: 'monthly_report',
        generated_at: new Date().toISOString(),
        report_type: 'monthly',
        report_month: period.monthKey,
        trigger_day: 5,
        report_period: period,
        client: {
            id: String(client.id),
            name: String(client.name || client.company_name || 'Cliente'),
            company_id: String(client.company_id || ''),
            company_name: String(client.company_name || client.name || ''),
            currency: String(client.currency || 'COP'),
        },
        recipients: applyRecipientOverride(recipients, opts?.recipientOverride),
        sections: {
            kpis: kpiSection,
            home: homeSection,
            funnels,
            contracted_components: contractedComponents,
            component_highlights: buildComponentHighlights(contractedComponents, funnels, kpiSection),
            analytics_component_highlights: analyticsComponentHighlights,
        },
        summary: {
            monthly_kpi: Number((kpiSection.month as Record<string, unknown> | null)?.kpi || 0),
            active_channels: Number((homeSection as Record<string, unknown> | null)?.totalChannels || 0),
            tickets_resolved: Number(((homeSection as Record<string, unknown> | null)?.tickets as Record<string, unknown> | undefined)?.resolved || 0),
            budget_executed: Number(((homeSection as Record<string, unknown> | null)?.budget as Record<string, unknown> | undefined)?.executed || 0),
        },
    }
}

function escapeHtml(value: unknown) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
}

function formatNumber(value: unknown, digits = 0) {
    const number = Number(value || 0)
    return number.toLocaleString('es-CO', {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
    })
}

function formatPercent(value: unknown, digits = 1) {
    return `${formatNumber(Number(value || 0) * 100, digits)}%`
}

function formatMoney(value: unknown, currency = 'COP') {
    const amount = Number(value || 0)
    const symbol = currency === 'USD' ? 'US$' : currency === 'EUR' ? 'EU$' : '$'
    return `${symbol}${amount.toLocaleString('es-CO', { maximumFractionDigits: 0 })}`
}


function renderQuarterBars(rows: Record<string, unknown>[]) {
    const max = Math.max(...rows.map((row) => Number(row.kpi || 0)), 0.01)
    return `
        <div class="chart-list">
            ${rows.map((row) => {
                const value = Number(row.kpi || 0)
                const width = Math.max((value / max) * 100, 4)
                return `
                    <div class="chart-row">
                        <div class="chart-label">${escapeHtml(row.month_name)}</div>
                        <div class="chart-track"><div class="chart-fill blue" style="width:${width}%"></div></div>
                        <div class="chart-value">${formatPercent(value)}</div>
                    </div>
                `
            }).join('')}
        </div>
    `
}

function getProgressTone(value: number) {
    if (value >= 0.8) return 'emerald'
    if (value >= 0.5) return 'amber'
    return 'rose'
}

function renderLinearGauge(value: unknown) {
    const numeric = Math.max(0, Number(value || 0))
    const pct = Math.min(100, numeric * 100)
    const tone = getProgressTone(numeric)

    return `
        <div class="gauge-wrap">
            <div class="gauge-track">
                <div class="gauge-fill ${tone}" style="width:${pct}%"></div>
            </div>
            <div class="gauge-scale">
                <span>0%</span>
                <span>50%</span>
                <span>100%</span>
            </div>
        </div>
    `
}

function renderKpiSummary(month: Record<string, unknown>, periodYear: unknown) {
    const kpiValue = Number(month?.kpi || 0)
    const tone = getProgressTone(kpiValue)

    return `
        <div class="kpi-focus">
            <div class="kpi-head">
                <div>
                    <div class="label">KPI del mes</div>
                    <h3>${escapeHtml(month?.month_name || '')}</h3>
                </div>
                <div class="value kpi-hero-value tone-${tone}">${formatPercent(kpiValue)}</div>
            </div>
            ${renderLinearGauge(kpiValue)}
            <div class="grid kpi-mini-grid" style="margin-top:16px;">
                <div class="card kpi-stat-card"><div class="label">Año</div><div class="value small kpi-stat-value">${escapeHtml(String(periodYear || ''))}</div></div>
                <div class="card kpi-stat-card"><div class="label">Coeficiente total</div><div class="value small kpi-stat-value">${formatPercent(month?.total_coeficient || 0)}</div></div>
                <div class="card kpi-stat-card"><div class="label">Métricas</div><div class="value small kpi-stat-value">${formatNumber(Array.isArray(month?.metrics) ? month.metrics.length : 0)}</div></div>
                <div class="card kpi-stat-card"><div class="label">Estado</div><div class="value small kpi-stat-value">${kpiValue >= 0.8 ? 'Saludable' : kpiValue >= 0.5 ? 'En seguimiento' : 'Crítico'}</div></div>
            </div>
        </div>
    `
}

function renderBudgetProgress(executed: unknown, total: unknown, currency = 'COP') {
    const exec = Number(executed || 0)
    const plan = Number(total || 0)
    const pct = plan > 0 ? Math.min((exec / plan) * 100, 100) : 0
    return `
        <div class="progress-card">
            <div class="progress-head">
                <div>
                    <div class="label">Ejecución presupuestal</div>
                    <div class="value small">${formatMoney(exec, currency)} / ${formatMoney(plan, currency)}</div>
                </div>
                <div class="value small">${formatNumber(pct, 1)}%</div>
            </div>
            <div class="progress-track">
                <div class="progress-fill emerald" style="width:${pct}%"></div>
            </div>
        </div>
    `
}

function renderTicketsProgress(created: unknown, active: unknown, resolved: unknown) {
    const createdValue = Number(created || 0)
    const activeValue = Number(active || 0)
    const resolvedValue = Number(resolved || 0)
    const pct = createdValue > 0 ? Math.min((resolvedValue / createdValue) * 100, 100) : 0

    return `
        <div class="progress-card">
            <div class="progress-head">
                <div>
                    <div class="label">Resolución de tickets</div>
                    <div class="value small">${formatNumber(resolvedValue)} de ${formatNumber(createdValue)}</div>
                </div>
                <div class="value small">${formatNumber(pct, 1)}%</div>
            </div>
            <div class="progress-track">
                <div class="progress-fill blue" style="width:${pct}%"></div>
            </div>
            <div class="mini-grid" style="margin-top:12px;">
                <div class="mini-card"><div class="mini-label">Creados</div><div class="mini-value">${formatNumber(createdValue)}</div></div>
                <div class="mini-card"><div class="mini-label">Activos</div><div class="mini-value">${formatNumber(activeValue)}</div></div>
                <div class="mini-card"><div class="mini-label">Cerrados</div><div class="mini-value">${formatNumber(resolvedValue)}</div></div>
            </div>
        </div>
    `
}

function renderFunnelSteps(funnels: Record<string, unknown>, currency = 'COP') {
    const totals = funnels?.totals || {}
    const steps = [
        { label: 'Inversión', value: Number(totals.invested || 0), display: formatMoney(totals.invested || 0, currency) },
        { label: 'Alcance', value: Number(totals.reach || 0), display: formatNumber(totals.reach || 0) },
        { label: 'Clicks', value: Number(totals.clicks || 0), display: formatNumber(totals.clicks || 0) },
        { label: 'Conversiones', value: Number(totals.conversions || 0), display: formatNumber(totals.conversions || 0) },
        { label: 'Leads efectivos', value: Number(totals.leadsEfectivos || 0), display: formatNumber(totals.leadsEfectivos || 0) },
        { label: 'Ventas', value: Number(totals.ventas || 0), display: formatNumber(totals.ventas || 0) },
    ]
    const max = Math.max(...steps.map((step) => step.value), 1)
    return `
        <div class="chart-list">
            ${steps.map((step, index) => `
                <div class="chart-row">
                    <div class="chart-label">${index + 1}. ${escapeHtml(step.label)}</div>
                    <div class="chart-track"><div class="chart-fill violet" style="width:${Math.max((step.value / max) * 100, step.value > 0 ? 4 : 0)}%"></div></div>
                    <div class="chart-value">${escapeHtml(step.display)}</div>
                </div>
            `).join('')}
        </div>
    `
}

function renderChannelFunnelCard(title: string, colorClass: string, data: Record<string, unknown>, currency = 'COP', options?: { seo?: boolean }) {
    const isSeo = options?.seo === true
    const reach = Number(data?.reach || 0)
    const clicks = Number(data?.clicks || 0)
    const conversions = Number(data?.conversions || 0)
    const leads = Number(data?.leadsEfectivos || 0)
    const sales = Number(data?.ventas || 0)
    const max = Math.max(reach, clicks, conversions, leads, sales, 1)
    const steps = [
        { label: isSeo ? 'Impresiones' : 'Alcance', value: reach, formatted: formatNumber(reach), pct: 100 },
        { label: 'Clicks', value: clicks, formatted: formatNumber(clicks), pct: reach > 0 ? (clicks / reach) * 100 : 0 },
        { label: 'Conversiones', value: conversions, formatted: formatNumber(conversions), pct: clicks > 0 ? (conversions / clicks) * 100 : 0 },
        { label: 'Leads efectivos', value: leads, formatted: formatNumber(leads), pct: conversions > 0 ? (leads / conversions) * 100 : 0, estimated: Boolean(data?.leadsEfectivosEstimated) },
        { label: 'Ventas', value: sales, formatted: formatNumber(sales), pct: leads > 0 ? (sales / leads) * 100 : 0, estimated: Boolean(data?.ventasEstimated) },
    ]

    return `
        <div class="channel-card">
            <div class="channel-top">
                <div>
                    <div class="label">${escapeHtml(title)}</div>
                    <div class="value small">${isSeo ? `${formatNumber(clicks)} clicks` : formatMoney(data?.invested || 0, currency)}</div>
                </div>
                <div class="badge ${colorClass}">${isSeo ? `Posición ${formatNumber(data?.averagePosition || 0, 1)}` : `${formatNumber(data?.conversions || 0)} conv.`}</div>
            </div>
            <div class="funnel-stack">
                ${steps.map((step) => `
                    <div class="funnel-step">
                        <div class="funnel-step-head">
                            <span>${escapeHtml(step.label)}${step.estimated ? ' <em class="ia-tag">IA</em>' : ''}</span>
                            <strong>${escapeHtml(step.formatted)}</strong>
                        </div>
                        <div class="mini-track">
                            <div class="mini-fill ${colorClass}" style="width:${Math.max(step.value > 0 ? (step.value / max) * 100 : 0, step.value > 0 ? 6 : 0)}%"></div>
                        </div>
                        <div class="funnel-step-foot">${formatNumber(step.pct, 1)}%</div>
                    </div>
                `).join('')}
            </div>
        </div>
    `
}

function channelHasVisibleData(data: Record<string, unknown> | null | undefined, options?: { seo?: boolean }) {
    if (!data) return false

    const isSeo = options?.seo === true

    if (isSeo) {
        return [
            data.reach,
            data.clicks,
            data.conversions,
            data.leadsEfectivos,
            data.ventas,
            data.averagePosition,
        ].some((value) => hasPositiveMetric(value))
    }

    return [
        data.invested,
        data.reach,
        data.clicks,
        data.conversions,
        data.leadsEfectivos,
        data.ventas,
    ].some((value) => hasPositiveMetric(value))
}

function renderAnalyticsHighlightCards(items: Record<string, unknown>[], currency = 'COP', group = '') {
    if (!Array.isArray(items) || items.length === 0) return ''

    const normalizedGroup = String(group || '').toLowerCase()
    const toneClass = normalizedGroup.includes('seo')
        ? 'analytics-tone-emerald'
        : normalizedGroup.includes('redes')
            ? 'analytics-tone-violet'
            : normalizedGroup.includes('pauta')
                ? 'analytics-tone-amber'
                : 'analytics-tone-blue'

    return `
        <div class="analytics-grid" style="margin-top:12px;">
            ${items.map((item) => {
                const type = String(item.type || '')
                const digits = Number(item.digits || 0)
                const value = item.value
                const renderedValue = type === 'money'
                    ? formatMoney(value, currency)
                    : type === 'percent_literal'
                        ? `${formatNumber(value, 2)}%`
                        : formatNumber(value, digits)

                return `
                    <div class="analytics-card ${toneClass}">
                        <div class="analytics-card-line"></div>
                        <div class="label">${escapeHtml(item.label)}</div>
                        <div class="value small analytics-value">${escapeHtml(renderedValue)}</div>
                    </div>
                `
            }).join('')}
        </div>
    `
}

function renderMeetingsSummary(meetings: Record<string, unknown>) {
    const total = Number(meetings?.total || 0)
    const byType = Array.isArray(meetings?.byType) ? meetings.byType as Record<string, unknown>[] : []

    return `
        <div class="meeting-panel">
            <div class="meeting-top">
                <div>
                    <div class="label">Reuniones agendadas</div>
                    <div class="value">${formatNumber(total)}</div>
                </div>
                <div class="meeting-chip">Mes reportado</div>
            </div>
            ${byType.length > 0 ? `
                <div class="meeting-list">
                    ${byType.map((item) => `
                        <div class="meeting-row">
                            <span>${escapeHtml(item.type)}</span>
                            <strong>${formatNumber(item.total)}</strong>
                        </div>
                    `).join('')}
                </div>
            ` : '<p class="muted" style="margin:8px 0 0;">No hubo reuniones agendadas en este periodo.</p>'}
        </div>
    `
}

function hasPositiveMetric(value: unknown) {
    return Number(value || 0) > 0
}

function cardsHaveData(items: Record<string, unknown>[]) {
    return Array.isArray(items) && items.some((item) => hasPositiveMetric(item?.value))
}

export function renderMonthlyReportHtml(payload: Record<string, unknown>) {
    const client = payload.client || {}
    const period = payload.report_period || {}
    const sections = payload.sections || {}
    const kpis = sections.kpis || {}
    const home = sections.home || {}
    const funnels = sections.funnels || {}
    const contractedComponents = Array.isArray(sections.contracted_components) ? sections.contracted_components : []
    const analyticsComponentHighlights = Array.isArray(sections.analytics_component_highlights) ? sections.analytics_component_highlights : []
    const quarterComparison = Array.isArray(kpis.quarterComparison) ? kpis.quarterComparison : []
    const monthMetrics = Array.isArray(kpis.month?.metrics) ? kpis.month.metrics : []
    const currency = String(client.currency || 'COP')
    const contractedGroups = new Set(
        contractedComponents
            .map((component: Record<string, unknown>) =>
                mapComponentGroup(
                    String(component.name || ''),
                    String(component.function_area || ''),
                    String(component.category || '')
                )
            )
            .filter((group: string) => group !== 'Otros')
    )
    const visibleAnalyticsComponentHighlights = analyticsComponentHighlights.filter((item: Record<string, unknown>) => {
        const group = String(item.group || '')
        const cards = Array.isArray(item.cards) ? item.cards as Record<string, unknown>[] : []
        return cardsHaveData(cards) && (contractedGroups.has(group) || cardsHaveData(cards))
    })
    const showExecutiveSummary = hasPositiveMetric(payload.summary?.monthly_kpi) || hasPositiveMetric(payload.summary?.budget_executed) || hasPositiveMetric(payload.summary?.active_channels) || hasPositiveMetric(payload.summary?.tickets_resolved) || monthMetrics.length > 0
    const showTicketsSection = hasPositiveMetric(home.tickets?.created) || hasPositiveMetric(home.tickets?.active) || hasPositiveMetric(home.tickets?.resolved)
    const showKpisSection = hasPositiveMetric(kpis.month?.kpi) || hasPositiveMetric(kpis.month?.total_coeficient) || monthMetrics.length > 0 || quarterComparison.some((row: Record<string, unknown>) => hasPositiveMetric(row.kpi))
    const showQuarterComparison = quarterComparison.some((row: Record<string, unknown>) => hasPositiveMetric(row.kpi))
    const showHomeAnalytics = hasPositiveMetric(home.analytics?.visitors) || hasPositiveMetric(home.analytics?.conversions) || hasPositiveMetric(home.analytics?.reach)
    const showBudget = hasPositiveMetric(home.budget?.total) || hasPositiveMetric(home.budget?.executed) || hasPositiveMetric(home.budget?.remaining) || hasPositiveMetric(home.totalChannels)
    const showMeetings = hasPositiveMetric(home.meetings?.total)
    const showHomeSection = showHomeAnalytics || showBudget || showMeetings
    const funnelTotals = funnels?.totals || {}
    const showFunnelsSection = hasPositiveMetric(funnelTotals.invested) || hasPositiveMetric(funnelTotals.reach) || hasPositiveMetric(funnelTotals.clicks) || hasPositiveMetric(funnelTotals.conversions) || hasPositiveMetric(funnelTotals.leadsEfectivos) || hasPositiveMetric(funnelTotals.ventas)
    const visibleFunnelChannels = [
        {
            key: 'googleAds',
            title: 'Google Ads',
            colorClass: 'blue',
            data: (funnels.channels?.googleAds as Record<string, unknown>) || {},
            summaryHtml: (channel: Record<string, unknown>) => `<div class="card"><div class="label">Google Ads</div><div class="subvalue">Invertido: ${formatMoney(channel.invested || 0, currency)}</div><div class="subvalue">Clicks: ${formatNumber(channel.clicks || 0)}</div><div class="subvalue">Conversiones: ${formatNumber(channel.conversions || 0)}</div></div>`,
        },
        {
            key: 'meta',
            title: 'Meta',
            colorClass: 'violet',
            data: (funnels.channels?.meta as Record<string, unknown>) || {},
            summaryHtml: (channel: Record<string, unknown>) => `<div class="card"><div class="label">Meta</div><div class="subvalue">Invertido: ${formatMoney(channel.invested || 0, currency)}</div><div class="subvalue">Clicks: ${formatNumber(channel.clicks || 0)}</div><div class="subvalue">Conversiones: ${formatNumber(channel.conversions || 0)}</div></div>`,
        },
        {
            key: 'seo',
            title: 'SEO',
            colorClass: 'emerald',
            data: (funnels.channels?.seo as Record<string, unknown>) || {},
            seo: true,
            summaryHtml: (channel: Record<string, unknown>) => `<div class="card"><div class="label">SEO</div><div class="subvalue">Impresiones: ${formatNumber(channel.reach || 0)}</div><div class="subvalue">Clicks: ${formatNumber(channel.clicks || 0)}</div><div class="subvalue">Posición prom.: ${formatNumber(channel.averagePosition || 0, 1)}</div></div>`,
        },
    ].filter((channel) => channelHasVisibleData(channel.data, { seo: channel.seo }))
    const showAnalyticsSection = visibleAnalyticsComponentHighlights.length > 0

    const bestMetric = monthMetrics
        .slice()
        .sort((a: Record<string, unknown>, b: Record<string, unknown>) => Number(b.peso_especifico || 0) - Number(a.peso_especifico || 0))[0]

    return `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Informe Mensual ${escapeHtml(client.name || '')}</title>
    <style>
        :root { --bg-soft:#eef4ff; --ink:#132238; --ink-soft:#53657d; --line:#d8e2f0; --panel:#ffffff; --panel-soft:#f6f9ff; --navy:#17305c; --blue:#2f6fed; --sky:#56a8ff; --violet:#5b4df1; --mint:#1fbf9f; --shadow:0 20px 55px rgba(15, 23, 42, 0.08); }
        * { box-sizing: border-box; }
        body { font-family: Arial, sans-serif; margin: 0; color: var(--ink); background: radial-gradient(circle at top left, rgba(86,168,255,.18), transparent 24%), radial-gradient(circle at top right, rgba(91,77,241,.10), transparent 22%), linear-gradient(180deg, #f7faff 0%, #eef4fb 100%); }
        .page { max-width: 1120px; margin: 0 auto; padding: 34px 24px 42px; }
        .hero { background: linear-gradient(135deg, #12264a 0%, #183766 48%, #214b88 100%); color: white; border-radius: 30px; padding: 34px 36px; margin-bottom: 24px; position: relative; overflow: hidden; box-shadow: 0 24px 60px rgba(23, 48, 92, 0.24); }
        .hero:before { content:''; position:absolute; inset:auto -120px -130px auto; width:300px; height:300px; background: radial-gradient(circle, rgba(255,255,255,.18), transparent 68%); }
        .hero:after { content:''; position:absolute; left:-90px; top:-120px; width:260px; height:260px; background: radial-gradient(circle, rgba(86,168,255,.20), transparent 70%); }
        .eyebrow { font-size: 11px; letter-spacing: 0.26em; text-transform: uppercase; opacity: .82; margin-bottom: 10px; font-weight: 700; }
        h1 { margin: 0; font-size: clamp(28px, 4vw, 36px); line-height: 1.02; letter-spacing: -.03em; }
        h2 { font-size: 23px; margin: 0 0 12px; line-height: 1.08; letter-spacing: -.02em; }
        h3 { font-size: 16px; margin: 0 0 10px; line-height: 1.2; }
        p { line-height: 1.58; }
        .section { background: linear-gradient(180deg, rgba(255,255,255,.98), rgba(247,250,255,.98)); border-radius: 24px; padding: 26px; margin-bottom: 20px; box-shadow: var(--shadow); border: 1px solid rgba(216,226,240,.95); position: relative; overflow: hidden; }
        .section:before { content:''; position:absolute; inset:0 auto auto 0; width:100%; height:1px; background: linear-gradient(90deg, rgba(47,111,237,.24), rgba(86,168,255,0)); }
        .section-title { display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom:16px; }
        .section-kicker { font-size:10px; letter-spacing:.22em; text-transform:uppercase; color:#7c8ea9; font-weight:700; margin-bottom:6px; }
        .grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
        .grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
        .card { background: linear-gradient(180deg, #ffffff 0%, #f7faff 100%); border: 1px solid var(--line); border-radius: 18px; padding: 17px; overflow: hidden; min-width: 0; box-shadow: inset 0 1px 0 rgba(255,255,255,.85); }
        .card.highlight { background: linear-gradient(135deg, rgba(47,111,237,.10), rgba(86,168,255,.04) 55%, #ffffff 100%); border-color: rgba(86,168,255,.34); }
        .label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.18em; color: #7587a1; margin-bottom: 9px; line-height: 1.35; font-weight: 700; }
        .value { font-size: clamp(22px, 2.8vw, 28px); font-weight: 700; line-height: 1.02; overflow-wrap: anywhere; word-break: break-word; letter-spacing: -.03em; }
        .value.small { font-size: clamp(16px, 2.2vw, 18px); }
        .subvalue { font-size: 13px; color: var(--ink-soft); margin-top: 7px; line-height: 1.48; overflow-wrap: anywhere; word-break: break-word; }
        table { width: 100%; border-collapse: separate; border-spacing: 0; font-size: 13px; table-layout: fixed; overflow: hidden; border: 1px solid var(--line); border-radius: 16px; }
        th, td { padding: 11px 12px; border-bottom: 1px solid #e5edf7; text-align: left; vertical-align: top; }
        th { font-size: 10px; text-transform: uppercase; letter-spacing: 0.15em; color: #6f839f; background: #f5f9ff; }
        tr:last-child td { border-bottom: none; }
        .two-col { display: grid; grid-template-columns: 1.1fr .9fr; gap: 18px; }
        .mini-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
        .mini-card { background: linear-gradient(180deg, #ffffff 0%, #f7faff 100%); border: 1px solid var(--line); border-radius: 16px; padding: 13px; overflow: hidden; min-width: 0; }
        .mini-label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.14em; color: #7587a1; margin-bottom: 6px; font-weight: 700; }
        .mini-value { font-size: clamp(15px, 2vw, 19px); font-weight: 700; line-height: 1.08; overflow-wrap: anywhere; word-break: break-word; letter-spacing: -.02em; }
        .pill { display: inline-block; background: #e6efff; color: #245ad1; border-radius: 999px; padding: 6px 10px; font-size: 11px; font-weight: 700; margin: 4px 6px 0 0; }
        .muted { color: #64748b; }
        .chart-list { display: flex; flex-direction: column; gap: 12px; margin-top: 10px; }
        .chart-row { display: grid; grid-template-columns: minmax(120px, 160px) 1fr minmax(72px, 90px); gap: 12px; align-items: center; }
        .chart-label { font-size: 12px; color: #334155; font-weight: 700; }
        .chart-track, .progress-track { background: linear-gradient(180deg, #e8eef8, #dde7f5); height: 12px; border-radius: 999px; overflow: hidden; }
        .chart-fill, .progress-fill { height: 100%; border-radius: 999px; box-shadow: inset 0 -1px 0 rgba(255,255,255,.28); }
        .chart-fill.blue { background: linear-gradient(90deg, #59b6ff, #2f6fed); }
        .chart-fill.violet { background: linear-gradient(90deg, #8c72ff, #5b4df1); }
        .chart-fill.emerald { background: linear-gradient(90deg, #49d7b7, #1fa77d); }
        .progress-fill.emerald { background: linear-gradient(90deg, #49d7b7, #1fa77d); }
        .progress-fill.blue { background: linear-gradient(90deg, #59b6ff, #2f6fed); }
        .chart-value { font-size: 12px; font-weight: 700; text-align: right; color: #0f172a; }
        .progress-card { background: linear-gradient(180deg, #ffffff 0%, #f7faff 100%); border: 1px solid var(--line); border-radius: 20px; padding: 16px; overflow: hidden; min-width: 0; }
        .progress-head { display:flex; justify-content:space-between; gap:12px; align-items:center; margin-bottom:12px; }
        .kpi-focus { background: linear-gradient(135deg, rgba(47,111,237,.08), rgba(86,168,255,.05) 52%, #ffffff 100%); border: 1px solid rgba(86,168,255,.26); border-radius: 24px; padding: 18px; overflow: hidden; box-shadow: inset 0 1px 0 rgba(255,255,255,.78); }
        .kpi-head { display:flex; justify-content:space-between; gap:16px; align-items:center; margin-bottom: 14px; }
        .kpi-month { font-size: clamp(16px, 2vw, 18px); margin: 0; line-height: 1.1; }
        .kpi-hero-value { font-size: clamp(30px, 3.6vw, 46px); line-height: 1; white-space: nowrap; }
        .kpi-mini-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
        .kpi-stat-card { padding: 14px 16px; }
        .kpi-stat-value { font-size: clamp(15px, 1.8vw, 18px); line-height: 1.15; word-break: break-word; }
        .gauge-wrap { margin-top: 8px; }
        .gauge-track { background:linear-gradient(180deg, #e8eef8, #dde7f5); height:14px; border-radius:999px; overflow:hidden; }
        .gauge-fill { height:100%; border-radius:999px; }
        .gauge-fill.emerald { background: linear-gradient(90deg, #34d399, #10b981); }
        .gauge-fill.amber { background: linear-gradient(90deg, #fbbf24, #f59e0b); }
        .gauge-fill.rose { background: linear-gradient(90deg, #fb7185, #ef4444); }
        .gauge-scale { display:flex; justify-content:space-between; margin-top:6px; font-size:10px; color:#94a3b8; }
        .tone-emerald { color:#059669; }
        .tone-amber { color:#d97706; }
        .tone-rose { color:#dc2626; }
        .stack { display:flex; flex-direction:column; gap:16px; }
        .channel-grid { display:grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap:16px; }
        .channel-card { background: linear-gradient(180deg, #ffffff 0%, #f7faff 100%); border:1px solid var(--line); border-radius:22px; padding:16px; box-shadow: 0 12px 28px rgba(15,23,42,.06); overflow:hidden; min-width:0; position: relative; }
        .channel-card:before { content:''; position:absolute; inset:0 auto auto 0; width:100%; height:4px; background: linear-gradient(90deg, rgba(47,111,237,.85), rgba(86,168,255,.45)); }
        .channel-top { display:flex; justify-content:space-between; gap:12px; align-items:flex-start; margin-bottom:12px; }
        .badge { border-radius:999px; padding:6px 10px; font-size:11px; font-weight:700; color:white; white-space:nowrap; box-shadow: 0 8px 18px rgba(47,111,237,.18); }
        .badge.blue, .mini-fill.blue { background: linear-gradient(90deg, #59b6ff, #2f6fed); }
        .badge.violet, .mini-fill.violet { background: linear-gradient(90deg, #8c72ff, #5b4df1); }
        .badge.emerald, .mini-fill.emerald { background: linear-gradient(90deg, #49d7b7, #1fa77d); }
        .funnel-stack { display:flex; flex-direction:column; gap:10px; }
        .funnel-step-head { display:flex; align-items:center; justify-content:space-between; gap:10px; font-size:12px; font-weight:700; color:#334155; margin-bottom:4px; }
        .mini-track { background: linear-gradient(180deg, #e8eef8, #dde7f5); border-radius:999px; height:10px; overflow:hidden; }
        .funnel-step-foot { text-align:right; font-size:10px; color:#64748b; margin-top:4px; }
        .ia-tag { display:inline-block; font-style:normal; margin-left:6px; padding:2px 6px; border-radius:999px; font-size:9px; font-weight:700; color:#6845e3; background:#eee9ff; vertical-align:middle; }
        .meeting-panel { margin-top:18px; background: linear-gradient(135deg, rgba(47,111,237,.09), rgba(86,168,255,.04) 48%, #ffffff 100%); border:1px solid rgba(86,168,255,.30); border-radius:22px; padding:18px; overflow:hidden; min-width:0; }
        .meeting-top { display:flex; justify-content:space-between; align-items:flex-start; gap:12px; margin-bottom:12px; }
        .meeting-chip { background:#e8f2ff; color:#2158cc; font-size:11px; font-weight:700; border-radius:999px; padding:7px 10px; }
        .meeting-list { display:flex; flex-direction:column; gap:8px; }
        .meeting-row { display:flex; justify-content:space-between; gap:12px; align-items:center; padding:10px 12px; background:#ffffff; border:1px solid var(--line); border-radius:14px; font-size:13px; color:#334155; }
        .analytics-block { margin-top: 18px; padding: 18px; border-radius: 22px; background: linear-gradient(180deg, rgba(255,255,255,.92), rgba(245,249,255,.96)); border: 1px solid var(--line); box-shadow: inset 0 1px 0 rgba(255,255,255,.8); }
        .analytics-head { display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom: 8px; }
        .analytics-title { margin: 0; font-size: 15px; letter-spacing: -.01em; }
        .analytics-chip { padding: 7px 10px; border-radius: 999px; font-size: 10px; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; background: #edf4ff; color: #3b5ca8; }
        .analytics-grid { display:grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
        .analytics-card { position: relative; background: linear-gradient(180deg, #ffffff 0%, #f9fbff 100%); border: 1px solid var(--line); border-radius: 18px; padding: 16px; overflow: hidden; min-width: 0; box-shadow: 0 10px 22px rgba(15,23,42,.04); }
        .analytics-card-line { width: 52px; height: 4px; border-radius: 999px; margin-bottom: 14px; background: linear-gradient(90deg, #59b6ff, #2f6fed); }
        .analytics-value { font-size: clamp(20px, 2.3vw, 24px); line-height: 1.05; }
        .analytics-tone-blue .analytics-card-line { background: linear-gradient(90deg, #59b6ff, #2f6fed); }
        .analytics-tone-emerald .analytics-card-line { background: linear-gradient(90deg, #49d7b7, #1fa77d); }
        .analytics-tone-violet .analytics-card-line { background: linear-gradient(90deg, #8c72ff, #5b4df1); }
        .analytics-tone-amber .analytics-card-line { background: linear-gradient(90deg, #f6c453, #eb8a1e); }
        .summary-grid { display:grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap:14px; }
        .summary-card { background: linear-gradient(180deg, #ffffff 0%, #f8fbff 100%); border: 1px solid var(--line); border-radius: 20px; padding: 18px; position: relative; overflow: hidden; min-width: 0; box-shadow: 0 12px 28px rgba(15,23,42,.05); }
        .summary-card:before { content:''; position:absolute; inset:0 auto auto 0; width:100%; height:4px; background: linear-gradient(90deg, rgba(47,111,237,.85), rgba(86,168,255,.25)); }
        .summary-card.accent-violet:before { background: linear-gradient(90deg, rgba(91,77,241,.88), rgba(140,114,255,.28)); }
        .summary-card.accent-mint:before { background: linear-gradient(90deg, rgba(31,191,159,.88), rgba(73,215,183,.30)); }
        .summary-card.accent-amber:before { background: linear-gradient(90deg, rgba(245,158,11,.92), rgba(251,191,36,.25)); }
        .summary-label { font-size:10px; letter-spacing:.18em; text-transform:uppercase; color:#7587a1; font-weight:700; margin-bottom:10px; }
        .summary-value { font-size: clamp(24px, 2.8vw, 31px); line-height: 1; font-weight: 800; letter-spacing: -.04em; overflow-wrap:anywhere; word-break:break-word; }
        .summary-note { margin-top:8px; font-size:12px; color:#63748a; line-height:1.45; }
        .hero-meta { display:flex; flex-wrap:wrap; gap:10px; margin-top:18px; }
        .hero-chip { padding:8px 12px; border-radius:999px; font-size:11px; font-weight:700; background: rgba(255,255,255,.12); border: 1px solid rgba(255,255,255,.16); }
        .section-divider { height:1px; background: linear-gradient(90deg, rgba(47,111,237,.22), rgba(216,226,240,0)); margin: 16px 0 18px; }
        @media (max-width: 960px) { .page { padding: 18px; } .section { padding: 18px; } .grid, .grid-2, .two-col, .mini-grid, .channel-grid, .summary-grid, .analytics-grid { grid-template-columns: 1fr; } .chart-row { grid-template-columns: 1fr; } .chart-value { text-align:left; } .progress-head, .kpi-head, .meeting-top, .channel-top, .section-title, .analytics-head { flex-direction: column; align-items: flex-start; } }
        @page { size: A4; margin: 10mm; }
        @media print {
            * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            html, body { background: white !important; }
            body { margin: 0; }
            .page { max-width: none; padding: 0 0 12mm; }
            .section-title, h2, h3 { break-after: avoid-page; page-break-after: avoid; }
            .hero, .kpi-focus, .progress-card, .meeting-panel, .channel-card, .analytics-block, .summary-card, table, .mini-card, .card { break-inside: avoid-page; page-break-inside: avoid; }
            .hero, .section, .summary-card, .channel-card, .analytics-block, .progress-card, .meeting-panel, .kpi-focus { box-shadow: none; }
            .hero, .section, .progress-card, .meeting-panel, .channel-card, .analytics-block, .summary-card, .card, .mini-card, table { border-radius: 14px; }
            .hero { padding: 18px 20px; margin-bottom: 12px; min-height: 0; }
            .hero:before, .hero:after { opacity: .4; }
            .hero-meta { display:none; }
            .section { border: 1px solid #e2e8f0; padding: 14px; margin-bottom: 10px; overflow: visible; break-inside: avoid-page; page-break-inside: avoid; min-height: 118mm; display: flex; flex-direction: column; justify-content: flex-start; }
            .section:before { display: none; }
            .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
            .grid-2, .two-col { grid-template-columns: 1fr; gap: 10px; }
            .channel-grid { grid-template-columns: 1fr; gap: 10px; }
            .analytics-grid, .summary-grid, .mini-grid, .kpi-mini-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
            .chart-row { grid-template-columns: minmax(92px, 130px) 1fr minmax(60px, 80px); gap: 8px; }
            .chart-list, .funnel-stack, .meeting-list { gap: 8px; }
            .chart-label, .chart-value, .funnel-step-head, .subvalue, p, td, th { font-size: 11px; line-height: 1.35; }
            .label, .mini-label, .summary-label, .section-kicker { font-size: 9px; letter-spacing: .16em; }
            .value { font-size: 19px; }
            .value.small, .mini-value, .kpi-stat-value, .analytics-value { font-size: 15px; }
            .summary-value, .kpi-hero-value { font-size: 22px; }
            .card, .mini-card, .summary-card, .analytics-card, .progress-card, .meeting-panel, .channel-card, .analytics-block, .kpi-focus { padding: 12px; }
            .meeting-row { padding: 8px 10px; }
            table { font-size: 10px; border-radius: 12px; }
            thead { display: table-header-group; }
            tr, td, th { break-inside: avoid; page-break-inside: avoid; }
            .print-break-before { break-before: page; page-break-before: always; }
            h1 { font-size: 24px; line-height: 1.08; }
            h2 { font-size: 17px; margin-bottom: 8px; }
            h3 { font-size: 13px; margin-bottom: 6px; }
            .pdf-footer {
                position: fixed;
                left: 0;
                right: 0;
                bottom: 0;
                padding: 3mm 0 0;
                text-align: center;
                font-size: 9px;
                color: #64748b;
                background: white;
            }
        }
    </style>
</head>
<body>
    <div class="page">
        <div class="hero">
            <div class="eyebrow">Informe mensual</div>
            <h1>${escapeHtml(client.name || 'Cliente')}</h1>
            <p>Periodo reportado: <strong>${escapeHtml(period.label || payload.report_month || '')}</strong>. Generado con la información del mes inmediatamente anterior.</p>
            <div class="hero-meta">
                <div class="hero-chip">Envío programado: día 5</div>
                <div class="hero-chip">Cobertura: mes anterior</div>
                <div class="hero-chip">Formato: resumen ejecutivo + detalle</div>
            </div>
        </div>

        ${showExecutiveSummary ? `
        <div class="section">
            <div class="section-title">
                <div>
                    <div class="section-kicker">Resumen</div>
                    <h2>Resumen ejecutivo</h2>
                </div>
            </div>
            <div class="summary-grid">
                <div class="summary-card">
                    <div class="summary-label">KPI del mes</div>
                    <div class="summary-value">${formatPercent(payload.summary?.monthly_kpi || 0)}</div>
                    <div class="summary-note">Resultado consolidado del mes reportado.</div>
                </div>
                <div class="summary-card accent-violet">
                    <div class="summary-label">Presupuesto ejecutado</div>
                    <div class="summary-value">${formatMoney(home.budget?.executed || 0, currency)}</div>
                    <div class="summary-note">Inversión utilizada frente al plan del periodo.</div>
                </div>
                <div class="summary-card accent-mint">
                    <div class="summary-label">Canales activos</div>
                    <div class="summary-value">${formatNumber(payload.summary?.active_channels || 0)}</div>
                    <div class="summary-note">Frentes con actividad visible durante el mes.</div>
                </div>
                <div class="summary-card accent-amber">
                    <div class="summary-label">Tickets resueltos</div>
                    <div class="summary-value">${formatNumber(payload.summary?.tickets_resolved || 0)}</div>
                    <div class="summary-note">Casos cerrados sobre el universo reportado.</div>
                </div>
            </div>
            ${bestMetric ? `
                <div class="card highlight" style="margin-top:16px;">
                    <div class="label">Métrica destacada del mes</div>
                    <div class="value small">${escapeHtml(String(bestMetric.metric || ''))}</div>
                    <div class="subvalue">Resultado: ${formatNumber(bestMetric.actual_value || 0, 2)} vs meta ${formatNumber(bestMetric.target_value || 0, 2)}. Peso específico: ${formatPercent(bestMetric.peso_especifico || 0)}</div>
                </div>
            ` : ''}
        </div>
        ` : ''}

        ${showTicketsSection ? `
        <div class="section">
            <div class="section-title">
                <div>
                    <div class="section-kicker">Soporte</div>
                    <h2>Resolución de tickets</h2>
                </div>
            </div>
            ${renderTicketsProgress(home.tickets?.created || 0, home.tickets?.active || 0, home.tickets?.resolved || 0)}
        </div>
        ` : ''}

        ${showKpisSection ? `
        <div class="section">
            <div class="section-title">
                <div>
                    <div class="section-kicker">Desempeño</div>
                    <h2>KPIs del mes</h2>
                </div>
            </div>
            ${renderKpiSummary((kpis.month as Record<string, unknown>) || {}, period.year)}
            <div class="grid-2">
                <div>
                    <div class="grid kpi-mini-grid">
                        <div class="card kpi-stat-card"><div class="label">Mes</div><div class="value small kpi-stat-value">${escapeHtml(kpis.month?.month_name || '')}</div><div class="subvalue">${escapeHtml(String(period.year || ''))}</div></div>
                        <div class="card kpi-stat-card"><div class="label">KPI mensual</div><div class="value small kpi-stat-value">${formatPercent(kpis.month?.kpi || 0)}</div></div>
                        <div class="card kpi-stat-card"><div class="label">Coeficiente total</div><div class="value small kpi-stat-value">${formatPercent(kpis.month?.total_coeficient || 0)}</div></div>
                        <div class="card kpi-stat-card"><div class="label">Métricas</div><div class="value small kpi-stat-value">${formatNumber(monthMetrics.length)}</div></div>
                    </div>
                </div>
                <div class="card">
                    <div class="label">Progreso del trimestre</div>
                    ${renderQuarterBars(quarterComparison)}
                </div>
            </div>
            ${monthMetrics.length > 0 ? `
            <h3 style="margin-top:20px;">Detalle de métricas</h3>
            <table>
                <thead>
                    <tr>
                        <th>Métrica</th>
                        <th>Meta</th>
                        <th>Real</th>
                        <th>Coef.</th>
                        <th>Peso Esp.</th>
                        <th>Componente</th>
                    </tr>
                </thead>
                <tbody>
                    ${monthMetrics.map((metric: Record<string, unknown>) => `
                        <tr>
                            <td>${escapeHtml(metric.metric)}</td>
                            <td>${escapeHtml(formatNumber(metric.target_value, 2))}</td>
                            <td>${escapeHtml(formatNumber(metric.actual_value, 2))}</td>
                            <td>${escapeHtml(formatPercent(metric.coeficient || 0))}</td>
                            <td>${escapeHtml(formatPercent(metric.peso_especifico || 0))}</td>
                            <td>${escapeHtml(metric.component_name)}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
            ` : ''}
        </div>
        ` : ''}

        ${showQuarterComparison ? `
        <div class="section">
            <h2>Comparativo trimestral</h2>
            ${renderQuarterBars(quarterComparison)}
        </div>
        ` : ''}

        ${showHomeSection ? `
        <div class="section">
            <div class="section-title">
                <div>
                    <div class="section-kicker">Operación</div>
                    <h2>Home y operación</h2>
                </div>
            </div>
            <div class="two-col">
                ${showHomeAnalytics ? `
                <div>
                    <h3>Resumen del home</h3>
                    <div class="mini-grid">
                        <div class="mini-card"><div class="mini-label">Visitantes</div><div class="mini-value">${formatNumber(home.analytics?.visitors || 0)}</div></div>
                        <div class="mini-card"><div class="mini-label">Eventos clave</div><div class="mini-value">${formatNumber(home.analytics?.conversions || 0)}</div></div>
                        <div class="mini-card"><div class="mini-label">Alcance total</div><div class="mini-value">${formatNumber(home.analytics?.reach || 0)}</div></div>
                    </div>
                    <p class="muted" style="margin-top:10px;">Canal top: <strong>${escapeHtml(home.analytics?.topChannel || 'N/A')}</strong></p>
                </div>
                ` : '<div></div>'}
                ${(showBudget || showMeetings) ? `
                <div>
                    ${showBudget ? `
                    <h3>Presupuesto ejecutado</h3>
                    ${renderBudgetProgress(home.budget?.executed || 0, home.budget?.total || 0, currency)}
                    <div class="mini-grid" style="margin-top:12px;">
                        <div class="mini-card"><div class="mini-label">Plan</div><div class="mini-value">${formatMoney(home.budget?.total || 0, currency)}</div></div>
                        <div class="mini-card"><div class="mini-label">Disponible</div><div class="mini-value">${formatMoney(home.budget?.remaining || 0, currency)}</div></div>
                        <div class="mini-card"><div class="mini-label">Total canales</div><div class="mini-value">${formatNumber(home.totalChannels || 0)}</div></div>
                    </div>
                    ` : ''}
                    ${showMeetings ? renderMeetingsSummary((home.meetings as Record<string, unknown>) || {}) : ''}
                </div>
                ` : '<div></div>'}
            </div>
        </div>
        ` : ''}

        ${showFunnelsSection ? `
        <div class="section">
            <div class="section-title">
                <div>
                    <div class="section-kicker">Canales</div>
                    <h2>Embudos y canales</h2>
                </div>
            </div>
            <div class="card" style="margin-bottom:16px;">
                <div class="label">Embudo consolidado</div>
                ${renderFunnelSteps(funnels as Record<string, unknown>, currency)}
            </div>
            ${visibleFunnelChannels.length > 0 ? `
            <div class="channel-grid" style="margin-bottom:16px;">
                ${visibleFunnelChannels.map((channel) => renderChannelFunnelCard(channel.title, channel.colorClass, channel.data, currency, { seo: channel.seo === true })).join('')}
            </div>
            ` : ''}
            <div class="grid">
                ${visibleFunnelChannels.map((channel) => channel.summaryHtml(channel.data)).join('')}
                <div class="card"><div class="label">Totales</div><div class="subvalue">Leads efectivos: ${formatNumber(funnels.totals?.leadsEfectivos || 0)}</div><div class="subvalue">Ventas: ${formatNumber(funnels.totals?.ventas || 0)}</div><div class="subvalue">ROAS: ${formatNumber(funnels.roi?.roas || 0, 1)}x</div></div>
            </div>
        </div>
        ` : ''}

        ${showAnalyticsSection ? `
        <div class="section">
            <div class="section-title">
                <div>
                    <div class="section-kicker">Analítica</div>
                    <h2>Componentes y frentes</h2>
                </div>
            </div>
            ${visibleAnalyticsComponentHighlights.map((item: Record<string, unknown>) => `
                <div class="analytics-block">
                    <div class="analytics-head">
                        <h3 class="analytics-title">${escapeHtml(item.group)}</h3>
                    </div>
                    ${renderAnalyticsHighlightCards((item.cards as Record<string, unknown>[]) || [], currency, String(item.group || ''))}
                </div>
            `).join('')}
        </div>
        ` : ''}
    </div>
    <div class="pdf-footer">Reporte generado por Growth Hub. Derechos reservados.</div>
</body>
</html>`
}

async function ensureMonthlyReportDispatchLogsTable() {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS monthly_report_dispatch_logs (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            client_id UUID NOT NULL,
            report_month_key TEXT NOT NULL,
            sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            UNIQUE (client_id, report_month_key)
        );
    `)
}

async function markMonthlyReportDispatched(clientId: string, reportMonthKey: string) {
    const { rows } = await pool.query(
        `INSERT INTO monthly_report_dispatch_logs (client_id, report_month_key)
         VALUES ($1, $2)
         ON CONFLICT (client_id, report_month_key)
         DO NOTHING
         RETURNING id`,
        [clientId, reportMonthKey]
    )
    return rows.length > 0
}

export async function dispatchMonthlyReport(payload: Record<string, unknown>) {
    const useSesDirectDelivery =
        process.env.AWS_SES_MONTHLY_REPORT_ENABLED === 'true' ||
        process.env.MONTHLY_REPORT_DELIVERY_MODE === 'ses'

    if (useSesDirectDelivery) {
        await sendMonthlyReportViaSes(payload)
        return
    }

    const webhookUrl =
        process.env.N8N_MONTHLY_REPORT_WEBHOOK_URL ||
        process.env.N8N_WEBHOOK_URL ||
        'https://n8n.mt-agencia.com/webhook/monthly-report'

    const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
    })

    if (!response.ok) {
        const errorText = await response.text().catch(() => '')
        throw new Error(`Monthly report webhook failed: ${response.status} ${errorText}`)
    }
}

export async function processMonthlyReports(options?: {
    clientIds?: string[]
    now?: Date
    forceDispatch?: boolean
    dayOverride?: boolean
    recipientOverride?: string | null
}) {
    const now = options?.now || new Date()
    const forceDispatch = options?.forceDispatch === true
    const dayOverride = options?.dayOverride === true
    const today = now.getDate()

    if (!forceDispatch && !dayOverride && today !== 5) {
        return {
            success: true,
            skipped: true,
            reason: `Today is ${today}; monthly reports only dispatch on day 5.`,
            processed: 0,
        }
    }

    await ensureMonthlyReportDispatchLogsTable()
    const period = getPreviousMonthPeriod(now)
    const filteredIds = (options?.clientIds || []).filter(Boolean)

    const { rows: clientRows } = filteredIds.length > 0
        ? await pool.query(
            `SELECT id
             FROM clients
             WHERE COALESCE(is_active, true) = true
               AND id = ANY($1::uuid[])
             ORDER BY name ASC`,
            [filteredIds]
        )
        : await pool.query(
            `SELECT id
             FROM clients
             WHERE COALESCE(is_active, true) = true
             ORDER BY name ASC`
        )

    const details: Array<Record<string, unknown>> = []
    let sent = 0
    let skipped = 0
    let failed = 0

    for (const row of clientRows) {
        const clientId = String(row.id)
        try {
            const canSend = forceDispatch ? true : await markMonthlyReportDispatched(clientId, period.monthKey)
            if (!canSend) {
                skipped += 1
                details.push({ clientId, status: 'skipped', reason: 'already_dispatched' })
                continue
            }

            const payload = await buildMonthlyReportPayload(clientId, {
                now,
                recipientOverride: options?.recipientOverride,
            })
            if (!Array.isArray(payload.recipients) || payload.recipients.length === 0) {
                skipped += 1
                details.push({ clientId, status: 'skipped', reason: 'no_recipients' })
                continue
            }

            payload.html = renderMonthlyReportHtml(payload)
            const pdf = await renderMonthlyReportPdfBuffer(String(payload.html || ''))
            payload.pdf_base64 = pdf.toString('base64')
            payload.pdf_filename = `Informe mensual ${String(payload.client?.name || 'cliente')} - ${String(payload.report_period?.label || payload.report_month || '')}.pdf`
            await dispatchMonthlyReport(payload)
            sent += 1
            details.push({ clientId, status: 'sent', recipients: payload.recipients.length })
        } catch (error) {
            failed += 1
            details.push({
                clientId,
                status: 'error',
                error: error instanceof Error ? error.message : 'unknown_error',
            })
        }
    }

    return {
        success: true,
        skipped: false,
        report_month: period.monthKey,
        processed: clientRows.length,
        sent,
        skipped_count: skipped,
        failed,
        details,
    }
}



