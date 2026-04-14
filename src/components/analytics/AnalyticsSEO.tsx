'use client'

import React, { useEffect, useState } from 'react'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, ComposedChart, Bar, PieChart, Pie, Cell } from 'recharts'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Search, AlertCircle, Plus, Trash2, Sparkles, Loader2, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { useTranslations } from 'next-intl'

interface SeoKeyword {
    id: string
    keyword: string
    source: 'manual' | 'ai_suggested'
    status: 'active' | 'inactive'
    notes: string | null
    created_at: string
    period_year: number
    period_month: number
}

interface Period {
    year: number
    month: number
}

interface AnalyticsSEOProps {
    dateRange: string
    companyId?: string
    isAdmin?: boolean
}

const MONTH_NAMES_ES = [
    'Enero','Febrero','Marzo','Abril','Mayo','Junio',
    'Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'
]

function getPreviousMonthPeriod(): Period {
    const now = new Date()
    const d = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    return { year: d.getFullYear(), month: d.getMonth() + 1 }
}

function formatPeriod(period: Period): string {
    return `${MONTH_NAMES_ES[period.month - 1]} ${period.year}`
}

export default function AnalyticsSEO({ dateRange, companyId, isAdmin = false }: AnalyticsSEOProps) {
    const t = useTranslations('analytics')
    const [data, setData] = useState<any>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)

    // SEO Keywords state
    const [seoKeywords, setSeoKeywords] = useState<SeoKeyword[]>([])
    const [loadingKeywords, setLoadingKeywords] = useState(false)
    const [newKeyword, setNewKeyword] = useState('')
    const [showAddForm, setShowAddForm] = useState(false)
    const [addingKeyword, setAddingKeyword] = useState(false)
    const [generatingAI, setGeneratingAI] = useState(false)
    const [selectedPeriod, setSelectedPeriod] = useState<Period>(getPreviousMonthPeriod)
    const [availablePeriods, setAvailablePeriods] = useState<Period[]>(() => [getPreviousMonthPeriod()])
    // GSC data scoped to the selected period month (separate from global date-range data)
    const [periodGscData, setPeriodGscData] = useState<any>(null)

    useEffect(() => {
        async function fetchData() {
            try {
                setLoading(true)
                setError(null)

                let from = '30daysAgo'
                if (dateRange === 'last7Days') from = '7daysAgo'
                if (dateRange === 'last30Days') from = '30daysAgo'
                if (dateRange === 'lastMonth') from = '1monthAgo'
                if (dateRange === 'last90Days') from = '90daysAgo'
                if (dateRange === 'thisMonth') {
                    const now = new Date()
                    from = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
                }

                let url = `/api/analytics/web?from=${from}`
                if (companyId) url += `&cid=${companyId}`

                const res = await fetch(url)
                const json = await res.json()

                if (!res.ok) {
                    if (json.error === 'No client assigned to this user' || json.error === 'No client assigned') {
                        setLoading(false)
                        return
                    }
                    if (res.status === 404) throw new Error('NOT_CONFIGURED')
                    throw new Error(json.error || 'Error fetching data')
                }

                setData(json)
            } catch (err: any) {
                console.error("SEO Analytics Fetch Error:", err)
                setError(err.message)
            } finally {
                setLoading(false)
            }
        }

        fetchData()
    }, [dateRange, companyId])

    // Fetch GSC data scoped to the exact period month for the keywords table
    useEffect(() => {
        async function fetchPeriodGsc() {
            if (!companyId) return
            try {
                // Build exact month date range: YYYY-MM-01 to YYYY-MM-lastDay
                const lastDay = new Date(selectedPeriod.year, selectedPeriod.month, 0).getDate()
                const from = `${selectedPeriod.year}-${String(selectedPeriod.month).padStart(2, '0')}-01`
                const to = `${selectedPeriod.year}-${String(selectedPeriod.month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`
                const res = await fetch(`/api/analytics/web?cid=${companyId}&from=${from}&to=${to}`)
                if (!res.ok) return
                const json = await res.json()
                setPeriodGscData(json?.gsc || null)
            } catch (err) {
                console.error('[SEO Keywords] Error fetching period GSC data:', err)
            }
        }
        fetchPeriodGsc()
    }, [selectedPeriod, companyId])

    // Fetch SEO keywords for the selected period
    async function fetchKeywords(period?: Period) {
        if (!companyId) return
        setLoadingKeywords(true)
        const p = period || selectedPeriod
        try {
            const res = await fetch(
                `/api/seo-keywords?client_id=${companyId}&period_year=${p.year}&period_month=${p.month}`
            )
            const json = await res.json()
            if (json.success) {
                setSeoKeywords(json.keywords)
                if (json.availablePeriods) {
                    // Always ensure the previous month is in the list
                    const prev = getPreviousMonthPeriod()
                    const merged = [...json.availablePeriods]
                    const hasPrev = merged.some(ap => ap.year === prev.year && ap.month === prev.month)
                    if (!hasPrev) merged.unshift(prev)
                    setAvailablePeriods(merged)
                }
            }
        } catch (err) {
            console.error('Error fetching SEO keywords:', err)
        } finally {
            setLoadingKeywords(false)
        }
    }

    useEffect(() => {
        fetchKeywords(selectedPeriod)
    }, [companyId, selectedPeriod])

    async function handleAddKeyword() {
        if (!newKeyword.trim() || !companyId) return
        setAddingKeyword(true)
        try {
            const res = await fetch('/api/seo-keywords', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    client_id: companyId,
                    keyword: newKeyword.trim(),
                    period_year: selectedPeriod.year,
                    period_month: selectedPeriod.month,
                })
            })
            const json = await res.json()
            if (!res.ok) throw new Error(json.error)
            toast.success('Palabra clave agregada')
            setNewKeyword('')
            setShowAddForm(false)
            await fetchKeywords()
        } catch (err: any) {
            toast.error(err.message || 'Error al agregar')
        } finally {
            setAddingKeyword(false)
        }
    }

    async function handleDeleteKeyword(id: string) {
        try {
            const res = await fetch(`/api/seo-keywords?id=${id}`, { method: 'DELETE' })
            const json = await res.json()
            if (!res.ok) throw new Error(json.error)
            toast.success('Palabra clave eliminada')
            await fetchKeywords()
        } catch (err: any) {
            toast.error(err.message || 'Error al eliminar')
        }
    }

    async function handleGenerateAI() {
        if (!companyId) return
        setGeneratingAI(true)
        try {
            const res = await fetch('/api/seo-keywords/ai-suggest', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    client_id: companyId,
                    period_year: selectedPeriod.year,
                    period_month: selectedPeriod.month,
                })
            })
            const json = await res.json()
            if (!res.ok) throw new Error(json.error)
            toast.success(`${json.suggested?.length || 0} sugerencias generadas para ${formatPeriod(selectedPeriod)}`)
            setSeoKeywords(json.keywords)
        } catch (err: any) {
            toast.error(err.message || 'Error al generar sugerencias')
        } finally {
            setGeneratingAI(false)
        }
    }

    const manualCount = seoKeywords.filter(k => k.source === 'manual').length

    if (loading) {
        return (
            <div className="space-y-6 animate-pulse">
                <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                    {[...Array(5)].map((_, i) => (
                        <div key={i} className="h-36 bg-gray-200 rounded-xl" />
                    ))}
                </div>
                <div className="h-96 bg-gray-200 rounded-xl" />
            </div>
        )
    }

    if (error === 'NOT_CONFIGURED') {
        return (
            <Card className="border-dashed border-2 shadow-sm bg-gray-50/50">
                <CardContent className="flex flex-col items-center justify-center py-20 text-center">
                    <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-4">
                        <Search className="w-8 h-8 text-green-600" />
                    </div>
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">
                        {t('seo.errors.notConfigured.title')}
                    </h3>
                    <p className="text-gray-500 max-w-md mx-auto mb-6">
                        {t('seo.errors.notConfigured.description')}
                    </p>
                </CardContent>
            </Card>
        )
    }

    if (error) {
        return (
            <div className="p-6 bg-red-50 text-red-700 rounded-lg flex items-center gap-2">
                <AlertCircle className="w-5 h-5" />
                <span>{t('seo.errors.generic')}: {error}</span>
            </div>
        )
    }

    if (!data || !data.gsc) {
        return (
            <Card className="border-dashed border-2 shadow-sm bg-gray-50/50">
                <CardContent className="flex flex-col items-center justify-center py-20 text-center">
                    <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-4">
                        <Search className="w-8 h-8 text-green-600" />
                    </div>
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">
                        {t('seo.errors.notConfigured.title')}
                    </h3>
                    <p className="text-gray-500 max-w-md mx-auto mb-6">
                        {t('seo.errors.notConfigured.description')}
                    </p>
                </CardContent>
            </Card>
        )
    }

    const gscData = data.gsc

    return (
        <div className="space-y-6">
            {/* KPI Cards with Sparklines */}
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
                <SparklineCard
                    title={t('seo.kpi.clicks')}
                    value={gscData?.totals?.clicks?.toLocaleString() || '0'}
                    change="+12%"
                    data={gscData?.data || []}
                    dataKey="clicks"
                    color="var(--brand-primary)"
                />
                <SparklineCard
                    title={t('seo.kpi.impressions')}
                    value={gscData?.totals?.impressions?.toLocaleString() || '0'}
                    change="+8%"
                    data={gscData?.data || []}
                    dataKey="impressions"
                    color="var(--brand-secondary)"
                />
                <SparklineCard
                    title={t('seo.kpi.ctr')}
                    value={`${gscData?.totals?.ctr || '0'}%`}
                    change="+2%"
                    data={gscData?.data || []}
                    dataKey="ctr"
                    color="var(--brand-tertiary)"
                />
                <SparklineCard
                    title={t('seo.kpi.queries')}
                    value={gscData?.totals?.queries?.toLocaleString() || '0'}
                    change="+15%"
                    data={gscData?.data || []}
                    dataKey="clicks"
                    color="var(--brand-chart-4)"
                />
                <SparklineCard
                    title={t('seo.kpi.position')}
                    value={gscData?.totals?.position || '0'}
                    change="-0.5"
                    data={gscData?.data || []}
                    dataKey="position"
                    color="var(--brand-chart-5)"
                    invertColor
                />
            </div>

            {/* Main Chart - Clicks & Impressions over time */}
            <Card className="shadow-lg border-0">
                <CardHeader className="pb-2">
                    <CardTitle className="text-lg font-semibold text-foreground">{t('seo.chart.title')}</CardTitle>
                    <CardDescription className="text-muted-foreground">{t('seo.chart.description')}</CardDescription>
                </CardHeader>
                <CardContent className="h-[400px] pt-0">
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={gscData?.data || []} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
                            <defs>
                                <linearGradient id="colorClicks" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor="var(--brand-primary)" stopOpacity={0.26} />
                                    <stop offset="100%" stopColor="var(--brand-primary)" stopOpacity={0.02} />
                                </linearGradient>
                                <linearGradient id="colorImpressions" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor="var(--brand-secondary)" stopOpacity={0.2} />
                                    <stop offset="100%" stopColor="var(--brand-secondary)" stopOpacity={0.02} />
                                </linearGradient>
                            </defs>
                            <XAxis
                                dataKey="date"
                                axisLine={false}
                                tickLine={false}
                                tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }}
                                dy={10}
                            />
                            <YAxis
                                yAxisId="left"
                                axisLine={false}
                                tickLine={false}
                                tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }}
                                tickFormatter={(value) => value >= 1000 ? `${(value / 1000).toFixed(0)}k` : value}
                            />
                            <YAxis
                                yAxisId="right"
                                orientation="right"
                                axisLine={false}
                                tickLine={false}
                                tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }}
                                tickFormatter={(value) => value >= 1000 ? `${(value / 1000).toFixed(0)}k` : value}
                            />
                            <CartesianGrid
                                horizontal={true}
                                vertical={false}
                                stroke="var(--border)"
                                strokeDasharray="0"
                            />
                            <Tooltip
                                contentStyle={{
                                    backgroundColor: 'white',
                                    border: 'none',
                                    borderRadius: '12px',
                                    boxShadow: 'var(--brand-shadow-overlay)',
                                    padding: '12px 16px'
                                }}
                                labelStyle={{ color: 'var(--foreground)', fontWeight: 600, marginBottom: '8px' }}
                                itemStyle={{ color: 'var(--muted-foreground)', fontSize: '13px' }}
                                cursor={{ stroke: 'var(--brand-primary)', strokeWidth: 1, strokeDasharray: '5 5' }}
                            />
                            <Area
                                yAxisId="left"
                                type="natural"
                                dataKey="clicks"
                                stroke="var(--brand-primary)"
                                fillOpacity={1}
                                fill="url(#colorClicks)"
                                strokeWidth={3}
                                name={t('seo.chart.legend.clicks')}
                                dot={false}
                                activeDot={{ r: 6, fill: 'var(--brand-primary)', stroke: 'white', strokeWidth: 3 }}
                            />
                            <Area
                                yAxisId="right"
                                type="natural"
                                dataKey="impressions"
                                stroke="var(--brand-secondary)"
                                fillOpacity={1}
                                fill="url(#colorImpressions)"
                                strokeWidth={3}
                                name={t('seo.chart.legend.impressions')}
                                dot={false}
                                activeDot={{ r: 6, fill: 'var(--brand-secondary)', stroke: 'white', strokeWidth: 3 }}
                            />
                        </AreaChart>
                    </ResponsiveContainer>
                </CardContent>
            </Card>

            {/* Year-over-Year Comparison Card */}
            {gscData?.yearOverYear && (
                <Card className="shadow-lg border-0 overflow-hidden">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg font-semibold text-foreground">{t('seo.yearOverYear.title')}</CardTitle>
                        <CardDescription className="text-muted-foreground">{t('seo.yearOverYear.description')}</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {/* Current Month */}
                            <div
                                className="rounded-xl p-6"
                                style={{
                                    background: 'linear-gradient(135deg, color-mix(in srgb, var(--brand-primary) 16%, white), color-mix(in srgb, var(--brand-tertiary) 26%, white))',
                                }}
                            >
                                <p className="mb-1 text-sm font-medium uppercase tracking-wide text-primary">
                                    {gscData.yearOverYear.currentMonth.label}
                                </p>
                                <p className="text-4xl font-bold text-foreground">
                                    {gscData.yearOverYear.currentMonth.clicks.toLocaleString()}
                                </p>
                                <p className="mt-1 text-sm text-muted-foreground">{t('seo.yearOverYear.clicks')}</p>
                            </div>

                            {/* Last Year Same Month */}
                            <div className="dashboard-muted-surface rounded-xl p-6">
                                <p className="mb-1 text-sm font-medium uppercase tracking-wide text-muted-foreground">
                                    {gscData.yearOverYear.lastYearMonth.label}
                                </p>
                                <p className="text-4xl font-bold text-foreground">
                                    {gscData.yearOverYear.lastYearMonth.clicks.toLocaleString()}
                                </p>
                                <p className="mt-1 text-sm text-muted-foreground">{t('seo.yearOverYear.clicks')}</p>
                            </div>
                        </div>

                        {/* YoY Daily Comparison Chart */}
                        {gscData.yearOverYear.chartData && gscData.yearOverYear.chartData.length > 0 && (
                            <div className="mt-6">
                                <p className="mb-3 text-sm font-medium text-muted-foreground">{t('seo.yearOverYear.chartTitle')}</p>
                                <ResponsiveContainer width="100%" height={250}>
                                    <LineChart data={gscData.yearOverYear.chartData}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                                        <XAxis
                                            dataKey="day"
                                            tick={{ fontSize: 11 }}
                                            stroke="var(--muted-foreground)"
                                            tickFormatter={(value) => `${value}`}
                                        />
                                        <YAxis tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
                                        <Tooltip
                                            contentStyle={{
                                                backgroundColor: 'white',
                                                border: '1px solid var(--border)',
                                                borderRadius: '8px',
                                                boxShadow: 'var(--brand-shadow-soft)'
                                            }}
                                            formatter={(value: number, name: string) => [
                                                value.toLocaleString(),
                                                name === 'current' ? gscData.yearOverYear.currentMonth.label : gscData.yearOverYear.lastYearMonth.label
                                            ]}
                                            labelFormatter={(label) => `${t('seo.yearOverYear.day')} ${label}`}
                                        />
                                        <Line
                                            type="monotone"
                                            dataKey="current"
                                            stroke="var(--brand-primary)"
                                            strokeWidth={2}
                                            dot={false}
                                            name="current"
                                        />
                                        <Line
                                            type="monotone"
                                            dataKey="lastYear"
                                            stroke="var(--brand-chart-7)"
                                            strokeWidth={2}
                                            strokeDasharray="5 5"
                                            dot={false}
                                            name="lastYear"
                                        />
                                    </LineChart>
                                </ResponsiveContainer>
                                <div className="flex justify-center gap-6 mt-2">
                                    <div className="flex items-center gap-2">
                                        <div className="h-0.5 w-4 bg-primary"></div>
                                        <span className="text-xs text-muted-foreground">{gscData.yearOverYear.currentMonth.label}</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <div className="h-0.5 w-4 bg-muted-foreground" style={{ borderTop: '2px dashed color-mix(in srgb, var(--brand-secondary) 38%, white)' }}></div>
                                        <span className="text-xs text-muted-foreground">{gscData.yearOverYear.lastYearMonth.label}</span>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Change Indicator */}
                        {gscData.yearOverYear.clicksChange !== null && (
                            <div className="mt-6 flex items-center justify-center">
                                <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold ${parseFloat(gscData.yearOverYear.clicksChange) >= 0
                                    ? 'bg-green-100 text-green-700'
                                    : 'bg-red-100 text-red-700'
                                    }`}>
                                    {parseFloat(gscData.yearOverYear.clicksChange) >= 0 ? (
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 10l7-7m0 0l7 7m-7-7v18" />
                                        </svg>
                                    ) : (
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
                                        </svg>
                                    )}
                                    {parseFloat(gscData.yearOverYear.clicksChange) >= 0 ? '+' : ''}{gscData.yearOverYear.clicksChange}% {t('seo.yearOverYear.vsLastYear')}
                                </div>
                            </div>
                        )}

                        {gscData.yearOverYear.clicksChange === null && (
                            <div className="mt-6 text-center text-sm text-muted-foreground">
                                {t('seo.yearOverYear.noDataLastYear')}
                            </div>
                        )}
                    </CardContent>
                </Card>
            )}

            {/* Query Performance Table */}
            {gscData?.queryPerformance && gscData.queryPerformance.length > 0 && (
                <Card className="shadow-lg border-0 overflow-hidden">
                    <CardHeader className="border-b border-border bg-card pb-4">
                        <CardTitle className="text-lg font-semibold text-foreground">{t('seo.tables.queryPerformance.title')}</CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="border-b border-border bg-muted/60 text-xs uppercase text-muted-foreground">
                                    <tr>
                                        <th className="px-4 py-3 text-left font-medium">{t('seo.tables.queryPerformance.columns.query')}</th>
                                        <th className="px-4 py-3 text-right font-medium">{t('seo.tables.queryPerformance.columns.clicks')}</th>
                                        <th className="px-4 py-3 text-right font-medium">% Clicks</th>
                                        <th className="px-4 py-3 text-right font-medium">{t('seo.tables.queryPerformance.columns.impressions')}</th>
                                        <th className="px-4 py-3 text-right font-medium">CTR</th>
                                        <th className="px-4 py-3 text-right font-medium">{t('seo.tables.queryPerformance.columns.position')}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border bg-card">
                                    {gscData.queryPerformance.map((row: any) => (
                                        <tr key={row.query} className="transition-colors hover:bg-accent/40">
                                            <td className="max-w-[300px] truncate px-4 py-3 font-medium text-foreground">{row.query}</td>
                                            <td className="px-4 py-3 text-right">
                                                <div className="flex items-center justify-end gap-2">
                                                        <div className="h-2 w-16 overflow-hidden rounded-full bg-muted">
                                                            <div
                                                                className="h-full rounded-full"
                                                                style={{
                                                                    backgroundColor: 'var(--brand-primary)',
                                                                    width: `${Math.min(parseFloat(row.clicksPercent), 100)}%`,
                                                                }}
                                                            />
                                                        </div>
                                                    <span className="w-12 text-right font-semibold text-foreground">{row.clicks}</span>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 text-right text-muted-foreground">{row.clicksPercent}%</td>
                                            <td className="px-4 py-3 text-right text-foreground">{row.impressions.toLocaleString()}</td>
                                            <td className="px-4 py-3 text-right text-foreground">{row.ctr}%</td>
                                            <td className="px-4 py-3 text-right text-foreground">{row.position}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Landing Page Performance Table */}
            {gscData?.pagePerformance && gscData.pagePerformance.length > 0 && (
                <Card className="shadow-lg border-0 overflow-hidden">
                    <CardHeader className="border-b border-border bg-card pb-4">
                        <CardTitle className="text-lg font-semibold text-foreground">{t('seo.tables.pagePerformance.title')}</CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="border-b border-border bg-muted/60 text-xs uppercase text-muted-foreground">
                                    <tr>
                                        <th className="px-4 py-3 text-left font-medium">{t('seo.tables.pagePerformance.columns.page')}</th>
                                        <th className="px-4 py-3 text-right font-medium">{t('seo.tables.pagePerformance.columns.clicks')}</th>
                                        <th className="px-4 py-3 text-right font-medium">% Clicks</th>
                                        <th className="px-4 py-3 text-right font-medium">{t('seo.tables.pagePerformance.columns.impressions')}</th>
                                        <th className="px-4 py-3 text-right font-medium">CTR</th>
                                        <th className="px-4 py-3 text-right font-medium">{t('seo.tables.pagePerformance.columns.position')}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border bg-card">
                                    {gscData.pagePerformance.map((row: any) => (
                                        <tr key={row.page} className="transition-colors hover:bg-accent/40">
                                            <td className="max-w-[400px] truncate px-4 py-3 font-medium text-primary" title={row.page}>
                                                {row.page.replace(/^https?:\/\/[^\/]+/, '')}
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <div className="flex items-center justify-end gap-2">
                                                    <div className="h-2 w-16 overflow-hidden rounded-full bg-muted">
                                                        <div
                                                            className="h-full rounded-full"
                                                            style={{
                                                                backgroundColor: 'var(--brand-primary)',
                                                                width: `${Math.min(parseFloat(row.clicksPercent), 100)}%`,
                                                            }}
                                                        />
                                                    </div>
                                                    <span className="w-12 text-right font-semibold text-foreground">{row.clicks}</span>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 text-right text-muted-foreground">{row.clicksPercent}%</td>
                                            <td className="px-4 py-3 text-right text-foreground">{row.impressions.toLocaleString()}</td>
                                            <td className="px-4 py-3 text-right text-foreground">{row.ctr}%</td>
                                            <td className="px-4 py-3 text-right text-foreground">{row.position}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* 16-Month Performance Chart */}
            {gscData?.monthlyPerformance && gscData.monthlyPerformance.length > 0 && (
                <Card className="shadow-lg border-0">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg font-semibold text-foreground">{t('seo.chart.monthly.title')}</CardTitle>
                        <CardDescription className="text-muted-foreground">{t('seo.chart.monthly.description')}</CardDescription>
                    </CardHeader>
                    <CardContent className="h-[400px] pt-0">
                        <ResponsiveContainer width="100%" height="100%">
                            <ComposedChart data={gscData.monthlyPerformance} margin={{ top: 20, right: 30, left: 0, bottom: 20 }}>
                                <defs>
                                    <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stopColor="var(--brand-secondary)" stopOpacity={1} />
                                        <stop offset="100%" stopColor="var(--brand-primary)" stopOpacity={1} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid
                                    horizontal={true}
                                    vertical={false}
                                    stroke="var(--border)"
                                    strokeDasharray="0"
                                />
                                <XAxis
                                    dataKey="month"
                                    axisLine={false}
                                    tickLine={false}
                                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                                    dy={10}
                                    interval={0}
                                    angle={-45}
                                    textAnchor="end"
                                    height={60}
                                />
                                <YAxis
                                    yAxisId="left"
                                    axisLine={false}
                                    tickLine={false}
                                    tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }}
                                    tickFormatter={(value) => value >= 1000 ? `${(value / 1000).toFixed(0)} mil` : value}
                                    orientation="left"
                                />
                                <YAxis
                                    yAxisId="right"
                                    axisLine={false}
                                    tickLine={false}
                                    tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }}
                                    tickFormatter={(value) => value >= 1000 ? `${(value / 1000).toFixed(0)} mil` : value}
                                    orientation="right"
                                />
                                <Tooltip
                                    contentStyle={{
                                        backgroundColor: 'white',
                                        border: 'none',
                                        borderRadius: '12px',
                                        boxShadow: 'var(--brand-shadow-overlay)',
                                        padding: '12px 16px'
                                    }}
                                    labelStyle={{ color: 'var(--foreground)', fontWeight: 600, marginBottom: '8px' }}
                                    formatter={(value: number, name: string) => [
                                        value.toLocaleString(),
                                        name === 'impressions' ? t('seo.chart.legend.impressions') : t('seo.chart.legend.clicks')
                                    ]}
                                />
                                <Bar
                                    yAxisId="right"
                                    dataKey="impressions"
                                    fill="url(#barGradient)"
                                    radius={[4, 4, 0, 0]}
                                    name="impressions"
                                />
                                <Line
                                    yAxisId="left"
                                    type="natural"
                                    dataKey="clicks"
                                    stroke="var(--brand-chart-5)"
                                    strokeWidth={3}
                                    dot={false}
                                    activeDot={{ r: 6, fill: 'var(--brand-chart-5)', stroke: 'white', strokeWidth: 3 }}
                                    name="clicks"
                                />
                            </ComposedChart>
                        </ResponsiveContainer>
                    </CardContent>
                </Card>
            )}

            {/* Device Distribution & Top Countries Row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Device Distribution */}
                {gscData?.deviceDistribution && gscData.deviceDistribution.length > 0 && (
                    <Card className="shadow-lg border-0">
                        <CardHeader className="pb-2">
                            <CardTitle className="text-lg font-semibold text-foreground">{t('seo.device.title')}</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="flex gap-4">
                                {/* Stacked Bar Chart */}
                                <div className="flex-1 h-[250px]">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <ComposedChart data={gscData.deviceDistribution} margin={{ top: 10, right: 10, left: 0, bottom: 20 }}>
                                            <CartesianGrid horizontal={true} vertical={false} stroke="var(--border)" />
                                            <XAxis
                                                dataKey="month"
                                                axisLine={false}
                                                tickLine={false}
                                                tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }}
                                                angle={-45}
                                                textAnchor="end"
                                                height={50}
                                            />
                                            <YAxis
                                                axisLine={false}
                                                tickLine={false}
                                                tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }}
                                                tickFormatter={(v) => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}
                                            />
                                            <Tooltip
                                                contentStyle={{
                                                    backgroundColor: 'white',
                                                    border: 'none',
                                                    borderRadius: '8px',
                                                    boxShadow: 'var(--brand-shadow-soft)',
                                                    padding: '8px 12px',
                                                    fontSize: '12px'
                                                }}
                                            />
                                            <Bar dataKey="desktop" stackId="a" fill="var(--brand-secondary)" name={t('seo.devices.desktop')} />
                                            <Bar dataKey="mobile" stackId="a" fill="var(--brand-primary)" name={t('seo.devices.mobile')} />
                                            <Bar dataKey="tablet" stackId="a" fill="var(--brand-chart-5)" name={t('seo.devices.tablet')} radius={[4, 4, 0, 0]} />
                                        </ComposedChart>
                                    </ResponsiveContainer>
                                </div>

                                {/* Donut Chart */}
                                <div className="w-[180px] flex flex-col items-center justify-center">
                                    <div className="relative h-[150px] w-[150px]">
                                        <ResponsiveContainer width="100%" height="100%">
                                            <PieChart>
                                                <Pie
                                                    data={[
                                                        { name: t('seo.devices.desktop'), value: parseFloat(gscData.deviceDonut?.desktop || '0'), color: 'var(--brand-secondary)' },
                                                        { name: t('seo.devices.mobile'), value: parseFloat(gscData.deviceDonut?.mobile || '0'), color: 'var(--brand-primary)' },
                                                        { name: t('seo.devices.tablet'), value: parseFloat(gscData.deviceDonut?.tablet || '0'), color: 'var(--brand-chart-5)' }
                                                    ]}
                                                    cx="50%"
                                                    cy="50%"
                                                    innerRadius={45}
                                                    outerRadius={65}
                                                    dataKey="value"
                                                    stroke="none"
                                                >
                                                    <Cell fill="var(--brand-secondary)" />
                                                    <Cell fill="var(--brand-primary)" />
                                                    <Cell fill="var(--brand-chart-5)" />
                                                </Pie>
                                            </PieChart>
                                        </ResponsiveContainer>
                                        <div className="absolute inset-0 flex flex-col items-center justify-center">
                                            <span className="text-xs text-muted-foreground">{t('seo.devices.device')}</span>
                                            <span className="text-xs text-muted-foreground">{t('seo.devices.distribution')}</span>
                                            <span className="text-[10px] text-muted-foreground">{t('seo.devices.lastMonth')}</span>
                                        </div>
                                    </div>
                                    <div className="flex gap-3 mt-3 text-xs">
                                        <div className="flex items-center gap-1">
                                            <div className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--brand-secondary)' }} />
                                            <span className="text-muted-foreground">{t('seo.devices.desktop')}</span>
                                        </div>
                                        <div className="flex items-center gap-1">
                                            <div className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--brand-primary)' }} />
                                            <span className="text-muted-foreground">{t('seo.devices.mobile')}</span>
                                        </div>
                                        <div className="flex items-center gap-1">
                                            <div className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--brand-chart-5)' }} />
                                            <span className="text-muted-foreground">{t('seo.devices.tablet')}</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                )}

                {/* Top Countries */}
                {gscData?.topCountries && gscData.topCountries.length > 0 && (
                    <Card className="shadow-lg border-0 overflow-hidden">
                    <CardHeader className="border-b border-border bg-card pb-4">
                        <CardTitle className="text-lg font-semibold text-foreground">{t('seo.countries.title')}</CardTitle>
                    </CardHeader>
                        <CardContent className="p-0">
                            <div className="overflow-x-auto max-h-[300px] overflow-y-auto">
                                <table className="w-full text-sm">
                                    <thead className="sticky top-0 border-b border-border bg-muted/70 text-xs uppercase text-muted-foreground">
                                        <tr>
                                            <th className="px-3 py-2 text-left font-medium">{t('seo.countries.columns.country')}</th>
                                            <th className="px-3 py-2 text-right font-medium">{t('seo.countries.columns.clicks')}</th>
                                            <th className="px-3 py-2 text-right font-medium">% Clicks</th>
                                            <th className="px-3 py-2 text-right font-medium">Queries</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border bg-card">
                                        {gscData.topCountries.slice(0, 10).map((row: any) => (
                                            <tr key={row.country} className="transition-colors hover:bg-accent/40">
                                                <td className="px-3 py-2 font-medium text-foreground">{row.country}</td>
                                                <td className="px-3 py-2 text-right">
                                                    <div className="flex items-center justify-end gap-2">
                                                        <div className="h-1.5 w-12 overflow-hidden rounded-full bg-muted">
                                                            <div
                                                                className="h-full rounded-full"
                                                                style={{
                                                                    backgroundColor: 'var(--brand-primary)',
                                                                    width: `${Math.min(parseInt(row.clicksPercent), 100)}%`,
                                                                }}
                                                            />
                                                        </div>
                                                        <span className="w-8 text-right font-semibold text-foreground">{row.clicks}</span>
                                                    </div>
                                                </td>
                                                <td className="px-3 py-2 text-right">
                                                    <span className="rounded px-2 py-0.5 text-xs font-medium brand-surface-soft">{row.clicksPercent}%</span>
                                                </td>
                                                <td className="px-3 py-2 text-right font-semibold text-primary">{row.impressions.toLocaleString()}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </CardContent>
                    </Card>
                )}
            </div>

            {/* SEO Keywords Table */}
            <Card className="shadow-lg border-0 overflow-hidden">
                <CardHeader className="border-b border-border bg-card pb-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        {/* Title + period selector */}
                        <div className="flex flex-col gap-1">
                            <CardTitle className="text-lg font-semibold text-foreground">
                                Palabras Clave SEO Trabajadas
                            </CardTitle>
                            <div className="flex items-center gap-2 mt-1 flex-wrap">
                                <select
                                    value={`${selectedPeriod.year}-${selectedPeriod.month}`}
                                    onChange={(e) => {
                                        const [y, m] = e.target.value.split('-').map(Number)
                                        setSelectedPeriod({ year: y, month: m })
                                    }}
                                    className="cursor-pointer rounded-md border border-border bg-accent/70 px-2 py-1 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
                                >
                                    {availablePeriods.map(p => (
                                        <option key={`${p.year}-${p.month}`} value={`${p.year}-${p.month}`}>
                                            {formatPeriod(p)}
                                        </option>
                                    ))}
                                </select>
                                <CardDescription className="text-xs text-muted-foreground">
                                    {manualCount}/10 manuales · {seoKeywords.filter(k => k.source === 'ai_suggested').length} sugeridas por IA
                                </CardDescription>
                            </div>
                        </div>
                        {isAdmin && (
                            <div className="flex items-center gap-2 shrink-0">
                                <button
                                    onClick={() => { setShowAddForm(!showAddForm); setNewKeyword('') }}
                                    disabled={manualCount >= 10}
                                    className="flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    <Plus className="w-4 h-4" />
                                    Agregar
                                </button>
                                <button
                                    onClick={handleGenerateAI}
                                    disabled={generatingAI}
                                    className="flex items-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-sm font-medium text-foreground transition hover:bg-accent/80 disabled:opacity-50"
                                >
                                    {generatingAI ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                                    {generatingAI ? 'Generando...' : 'Sugerir con IA'}
                                </button>
                            </div>
                        )}
                    </div>
                </CardHeader>
                <CardContent className="p-0">
                    {/* Add keyword form (admin only) */}
                    {isAdmin && showAddForm && (
                        <div className="flex items-center gap-3 border-b border-border bg-accent/50 px-4 py-3">
                            <input
                                type="text"
                                value={newKeyword}
                                onChange={(e) => setNewKeyword(e.target.value)}
                                onKeyDown={(e) => { if (e.key === 'Enter') handleAddKeyword() }}
                                placeholder="Escribe una palabra clave..."
                                className="flex-1 rounded-lg border border-input bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                                autoFocus
                            />
                            <button
                                onClick={handleAddKeyword}
                                disabled={addingKeyword || !newKeyword.trim()}
                                className="flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
                            >
                                {addingKeyword ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                                Guardar
                            </button>
                            <button
                                onClick={() => { setShowAddForm(false); setNewKeyword('') }}
                                className="p-2 text-muted-foreground hover:text-foreground"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                    )}

                    {loadingKeywords ? (
                        <div className="flex items-center justify-center py-12">
                            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                        </div>
                    ) : seoKeywords.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-12 text-center">
                            <Search className="mb-3 h-10 w-10 text-muted-foreground" />
                            <p className="text-sm text-muted-foreground">No hay palabras clave registradas</p>
                            {isAdmin && (
                                <p className="mt-1 text-xs text-muted-foreground">Agrega hasta 10 palabras clave o genera sugerencias con IA</p>
                            )}
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="border-b border-border bg-muted/60 text-xs uppercase text-muted-foreground">
                                    <tr>
                                        <th className="px-4 py-3 text-left font-medium w-10">#</th>
                                        <th className="px-4 py-3 text-left font-medium">Palabra Clave</th>
                                        <th className="px-4 py-3 text-center font-medium">Fuente</th>
                                        <th className="px-4 py-3 text-right font-medium">Clicks</th>
                                        <th className="px-4 py-3 text-right font-medium">% Clicks</th>
                                        <th className="px-4 py-3 text-right font-medium">Impresiones</th>
                                        <th className="px-4 py-3 text-right font-medium">CTR</th>
                                        <th className="px-4 py-3 text-right font-medium">Posición</th>
                                        {isAdmin && (
                                            <th className="px-4 py-3 text-center font-medium">Acciones</th>
                                        )}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border bg-card">
                                    {seoKeywords.map((kw, idx) => {
                                        // Match keyword against period-specific GSC queryPerformance
                                        // (uses data from the exact period month, not the global date range)
                                        const kwLower = kw.keyword.toLowerCase()
                                        const matchedQuery = periodGscData?.queryPerformance?.find((q: any) =>
                                            q.query.toLowerCase() === kwLower ||
                                            q.query.toLowerCase().includes(kwLower) ||
                                            kwLower.includes(q.query.toLowerCase())
                                        )

                                        return (
                                            <tr key={kw.id} className="transition-colors hover:bg-accent/40">
                                                <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{idx + 1}</td>
                                                <td className="px-4 py-3 font-medium text-foreground">{kw.keyword}</td>
                                                <td className="px-4 py-3 text-center">
                                                    <span
                                                        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase"
                                                        style={kw.source === 'ai_suggested'
                                                            ? {
                                                                backgroundColor: 'color-mix(in srgb, var(--brand-tertiary) 32%, white)',
                                                                color: 'var(--brand-secondary)',
                                                            }
                                                            : {
                                                                backgroundColor: 'color-mix(in srgb, var(--brand-primary) 16%, white)',
                                                                color: 'var(--brand-secondary)',
                                                            }}
                                                    >
                                                        {kw.source === 'ai_suggested' && <Sparkles className="w-3 h-3" />}
                                                        {kw.source === 'ai_suggested' ? 'IA' : 'Manual'}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3 text-right">
                                                    {matchedQuery ? (
                                                        <div className="flex items-center justify-end gap-2">
                                                            <div className="h-2 w-16 overflow-hidden rounded-full bg-muted">
                                                                <div
                                                                    className="h-full rounded-full"
                                                                    style={{
                                                                        backgroundColor: 'var(--brand-primary)',
                                                                        width: `${Math.min(parseFloat(matchedQuery.clicksPercent), 100)}%`,
                                                                    }}
                                                                />
                                                            </div>
                                                            <span className="w-12 text-right font-semibold text-foreground">{matchedQuery.clicks}</span>
                                                        </div>
                                                    ) : (
                                                        <span className="text-muted-foreground">—</span>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3 text-right text-muted-foreground">
                                                    {matchedQuery ? `${matchedQuery.clicksPercent}%` : '—'}
                                                </td>
                                                <td className="px-4 py-3 text-right text-foreground">
                                                    {matchedQuery ? matchedQuery.impressions.toLocaleString() : '—'}
                                                </td>
                                                <td className="px-4 py-3 text-right text-foreground">
                                                    {matchedQuery ? `${matchedQuery.ctr}%` : '—'}
                                                </td>
                                                <td className="px-4 py-3 text-right text-foreground">
                                                    {matchedQuery ? matchedQuery.position : '—'}
                                                </td>
                                                {isAdmin && (
                                                    <td className="px-4 py-3 text-center">
                                                        <button
                                                            onClick={() => handleDeleteKeyword(kw.id)}
                                                            className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                                                            title="Eliminar"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </td>
                                                )}
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    )
}

interface SparklineCardProps {
    title: string
    value: string
    change: string
    data: any[]
    dataKey: string
    color: string
    invertColor?: boolean
}

function SparklineCard({ title, value, change, data, dataKey, color, invertColor }: SparklineCardProps) {
    const isPositive = change.startsWith('+') || change.startsWith('-0')
    const displayColor = invertColor ? (isPositive ? '#ef4444' : '#10b981') : (isPositive ? '#10b981' : '#ef4444')

    return (
        <Card className="overflow-hidden shadow-md border-0 hover:shadow-lg transition-shadow duration-200">
            <CardContent className="p-4">
                {/* Metric Name */}
                <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">{title}</p>

                {/* Value + Change */}
                <div className="flex items-baseline gap-2 mb-3">
                    <span className="text-2xl font-bold text-foreground">{value}</span>
                    <span
                        className="text-xs font-semibold px-1.5 py-0.5 rounded"
                        style={{
                            color: displayColor,
                            backgroundColor: isPositive ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)'
                        }}
                    >
                        {change}
                    </span>
                </div>

                {/* Mini Sparkline at bottom */}
                <div className="h-12 -mx-1">
                    <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={data.slice(-14)}>
                            <Line
                                type="natural"
                                dataKey={dataKey}
                                stroke={color}
                                strokeWidth={2}
                                dot={false}
                            />
                        </LineChart>
                    </ResponsiveContainer>
                </div>
            </CardContent>
        </Card>
    )
}
