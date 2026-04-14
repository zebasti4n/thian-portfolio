import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export const dynamic = 'force-dynamic'

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

/**
 * Helper: Get the months for a quarter
 */
function getQuarterMonths(quarter: number): number[] {
    switch (quarter) {
        case 1: return [1, 2, 3]
        case 2: return [4, 5, 6]
        case 3: return [7, 8, 9]
        case 4: return [10, 11, 12]
        default: return [1, 2, 3]
    }
}

/**
 * Helper: Get month name in Spanish
 */
function getMonthName(month: number): string {
    const names = ['', 'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
        'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
    return names[month] || ''
}

function getQuarterFromMonth(month: number): number {
    if (month >= 1 && month <= 3) return 1
    if (month >= 4 && month <= 6) return 2
    if (month >= 7 && month <= 9) return 3
    return 4
}

/**
 * GET /api/kpis?client_id=X&year=2026&quarter=1
 * Client-facing API: returns full KPI data with calculations
 */
export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url)
        const clientId = searchParams.get('client_id')
        const year = searchParams.get('year')
        const quarter = searchParams.get('quarter')

        if (!clientId) {
            return NextResponse.json({ error: 'client_id is required' }, { status: 400 })
        }

        // Get all quarters for navigation tabs
        const { data: allQuarters } = await supabase
            .from('client_kpi_quarters')
            .select('id, year, quarter, status, approved_by_client, approved_by_agency, created_at')
            .eq('client_id', clientId)
            .order('year', { ascending: true })
            .order('quarter', { ascending: true })

        // If no specific quarter requested, use the latest one
        let targetYear = year ? parseInt(year) : null
        let targetQuarter = quarter ? parseInt(quarter) : null

        if (!targetYear || !targetQuarter) {
            if (allQuarters && allQuarters.length > 0) {
                const now = new Date()
                const currentYear = now.getFullYear()
                const currentQuarter = getQuarterFromMonth(now.getMonth() + 1)
                const currentQuarterData = allQuarters.find((item) => item.year === currentYear && item.quarter === currentQuarter)

                if (currentQuarterData) {
                    targetYear = currentQuarterData.year
                    targetQuarter = currentQuarterData.quarter
                } else {
                    const latest = allQuarters[allQuarters.length - 1]
                    targetYear = latest.year
                    targetQuarter = latest.quarter
                }
            } else {
                return NextResponse.json({
                    success: true,
                    all_quarters: [],
                    quarter: null,
                    months: [],
                    master_kpi: 0,
                    budget: null
                })
            }
        }

        // Get the specific quarter
        const { data: quarterData } = await supabase
            .from('client_kpi_quarters')
            .select('*')
            .eq('client_id', clientId)
            .eq('year', targetYear)
            .eq('quarter', targetQuarter)
            .maybeSingle()

        if (!quarterData) {
            return NextResponse.json({
                success: true,
                all_quarters: allQuarters || [],
                quarter: null,
                months: [],
                master_kpi: 0,
                budget: null
            })
        }

        // Get all monthly metrics with KPI details
        const { data: metrics } = await supabase
            .from('client_kpi_monthly_metrics')
            .select('*, service_component_kpis(metric, kpi_class, data_type, impact, source)')
            .eq('quarter_id', quarterData.id)
            .order('month', { ascending: true })

        // Get daily snapshots for ALL metrics in this quarter at once
        const metricIds = (metrics || []).map(m => m.id)
        let allSnapshots: any[] = []
        if (metricIds.length > 0) {
            const { data: snaps } = await supabase
                .from('kpi_metric_daily_snapshots')
                .select('metric_id, snapshot_date, value')
                .in('metric_id', metricIds)
                .order('snapshot_date', { ascending: true })
            allSnapshots = snaps || []
        }

        // Build a lookup: metric_id → snapshots array
        const snapshotsByMetric: Record<string, { date: string; value: number }[]> = {}
        allSnapshots.forEach(s => {
            if (!snapshotsByMetric[s.metric_id]) snapshotsByMetric[s.metric_id] = []
            snapshotsByMetric[s.metric_id].push({ date: s.snapshot_date, value: parseFloat(s.value) })
        })

        // Get previous month data for comparison:
        // For each month in the quarter, find its "previous month" metrics + snapshots
        // Previous month of month M is M-1 (which may be in a different quarter)
        const quarterMonths = getQuarterMonths(targetQuarter!)
        const prevMonthMap: Record<number, number> = {} // month → prevMonth
        quarterMonths.forEach(m => { prevMonthMap[m] = m - 1 || 12 })

        // Find previous month metrics (could be in this quarter or previous quarter)
        const prevMonthNumbers = [...new Set(Object.values(prevMonthMap))]
        let prevMetrics: any[] = []

        // First check metrics in this same quarter
        const prevInSameQuarter = prevMonthNumbers.filter(pm => quarterMonths.includes(pm))
        // Then check metrics that would be in previous quarter
        const prevInPrevQuarter = prevMonthNumbers.filter(pm => !quarterMonths.includes(pm))

        if (prevInPrevQuarter.length > 0) {
            // Need to find the previous quarter
            const prevQ = targetQuarter! === 1 ? 4 : targetQuarter! - 1
            const prevY = targetQuarter! === 1 ? targetYear! - 1 : targetYear!
            const { data: prevQuarterData } = await supabase
                .from('client_kpi_quarters')
                .select('id')
                .eq('client_id', clientId)
                .eq('year', prevY)
                .eq('quarter', prevQ)
                .maybeSingle()

            if (prevQuarterData) {
                const { data: pMetrics } = await supabase
                    .from('client_kpi_monthly_metrics')
                    .select('*, service_component_kpis(metric, kpi_class, data_type, impact, source)')
                    .eq('quarter_id', prevQuarterData.id)
                    .in('month', prevInPrevQuarter)
                prevMetrics = pMetrics || []
            }
        }

        // Also include prev month metrics from same quarter if applicable
        if (prevInSameQuarter.length > 0) {
            const samePrev = (metrics || []).filter(m => prevInSameQuarter.includes(m.month))
            prevMetrics = [...prevMetrics, ...samePrev]
        }

        // Get daily snapshots for previous month metrics
        const prevMetricIds = prevMetrics.map((m: any) => m.id)
        let prevSnapshots: any[] = []
        if (prevMetricIds.length > 0) {
            const { data: pSnaps } = await supabase
                .from('kpi_metric_daily_snapshots')
                .select('metric_id, snapshot_date, value')
                .in('metric_id', prevMetricIds)
                .order('snapshot_date', { ascending: true })
            prevSnapshots = pSnaps || []
        }

        // Build prev snapshots lookup by component_kpi_id (to match across months)
        const prevDataByKpi: Record<string, { actual_value: number | null; snapshots: { date: string; value: number }[] }> = {}
        prevMetrics.forEach((pm: any) => {
            const snaps = prevSnapshots
                .filter((s: any) => s.metric_id === pm.id)
                .map((s: any) => ({ date: s.snapshot_date, value: parseFloat(s.value) }))
            prevDataByKpi[pm.component_kpi_id] = {
                actual_value: pm.actual_value != null ? parseFloat(pm.actual_value) : null,
                snapshots: snaps
            }
        })

        // Get client budget
        const { data: clientData } = await supabase
            .from('clients')
            .select('total_budget, remaining_budget, currency, metadata, company_name')
            .eq('id', clientId)
            .maybeSingle()

        // Organize metrics by month and calculate KPIs
        const monthlyData = quarterMonths.map(month => {
            const monthMetrics = (metrics || []).filter(m => m.month === month)

            // KPI = Σ (actual/target × coeficient) — no cap, exceeding targets is rewarded
            let monthKpi = 0
            let totalCoeficient = 0
            const metricsWithCalc = monthMetrics.map(m => {
                const kpiInfo = m.service_component_kpis || {}
                const coef = parseFloat(m.coeficient) || 0
                totalCoeficient += coef
                const prevData = prevDataByKpi[m.component_kpi_id]
                const prevActual = prevData?.actual_value ?? 0
                const metricName = kpiInfo.metric || ''
                const isCumulative = /seguidores|suscriptores|followers|audiencia|fans/i.test(metricName)
                const isInverse = /posición|posicion|cpa|cpc|cac|costo|rebote|bounce/i.test(metricName)

                let pesoEspecifico = 0
                if (m.actual_value !== null && m.actual_value !== undefined && m.target_value) {
                    const actual = parseFloat(m.actual_value)
                    const target = parseFloat(m.target_value)

                    if (target !== 0) {
                        let ratio = 0
                        if (isCumulative && prevActual > 0 && target > prevActual) {
                            // Calculate based on delta/growth
                            const deltaTarget = target - prevActual
                            const deltaActual = actual - prevActual
                            // If they lost followers, ratio is 0 for the growth goal
                            ratio = Math.max(0, deltaActual) / deltaTarget
                        } else if (isInverse && actual !== 0) {
                            // For inverse metrics (lower is better), goal met when actual <= target
                            // Example: target 10, actual 5 -> 10/5 = 200% achievement
                            // target 10, actual 20 -> 10/20 = 50% achievement
                            ratio = target / actual
                        } else {
                            // Standard absolute ratio (higher is better)
                            ratio = actual / target
                        }
                        pesoEspecifico = ratio * coef
                    }
                }
                monthKpi += pesoEspecifico

                return {
                    id: m.id,
                    metric: kpiInfo.metric || 'Unknown',
                    kpi_class: kpiInfo.kpi_class || '',
                    data_type: kpiInfo.data_type || '',
                    impact: kpiInfo.impact || '',
                    source: kpiInfo.source || '',
                    coeficient: coef,
                    target_value: m.target_value,
                    actual_value: m.actual_value,
                    peso_especifico: pesoEspecifico,
                    is_automated: m.is_automated,
                    automation_source: m.automation_source,
                    component_kpi_id: m.component_kpi_id,
                    daily_snapshots: snapshotsByMetric[m.id] || [],
                    prev_month_actual: prevData?.actual_value ?? null,
                    prev_month_snapshots: prevData?.snapshots || []
                }
            })

            return {
                month,
                month_name: getMonthName(month),
                year: targetYear,
                kpi: monthKpi,
                total_coeficient: totalCoeficient,
                metrics: metricsWithCalc
            }
        })

        // Master KPI = average of 3 monthly KPIs
        const monthsWithData = monthlyData.filter(m => m.metrics.length > 0)
        const masterKpi = monthsWithData.length > 0
            ? monthsWithData.reduce((acc, m) => acc + m.kpi, 0) / monthsWithData.length
            : 0

        return NextResponse.json({
            success: true,
            all_quarters: allQuarters || [],
            quarter: {
                ...quarterData,
                year: targetYear,
                quarter: targetQuarter
            },
            months: monthlyData,
            master_kpi: masterKpi,
            budget: {
                total_budget: clientData?.total_budget || 0,
                remaining_budget: clientData?.remaining_budget || 0,
                currency: clientData?.currency,
                ads_budget_breakdown: clientData?.metadata?.ads_budget_breakdown || [],
                company_name: clientData?.company_name
            }
        })
    } catch (err: any) {
        console.error('[KPI Client GET]', err)
        return NextResponse.json({ error: err.message }, { status: 500 })
    }
}
