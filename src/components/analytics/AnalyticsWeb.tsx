'use client'

import React, { useEffect, useState } from 'react'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell, Legend } from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Activity, AlertCircle } from 'lucide-react'
import { useTranslations } from 'next-intl'

interface AnalyticsWebProps {
    dateRange: string
    companyId?: string
}

const webTooltipStyle = {
    backgroundColor: 'var(--popover)',
    border: '1px solid var(--border)',
    borderRadius: '12px',
    boxShadow: 'var(--brand-shadow-overlay)',
    padding: '12px 16px',
}

const webTooltipCompactStyle = {
    backgroundColor: 'var(--popover)',
    border: '1px solid var(--border)',
    borderRadius: '8px',
    boxShadow: 'var(--brand-shadow-soft)',
    fontSize: '12px',
    padding: '8px 12px',
}

const webAxisTick = { fontSize: 11, fill: 'var(--muted-foreground)' }
const webAxisTickSmall = { fontSize: 10, fill: 'var(--muted-foreground)' }
const webPalette = [
    'var(--brand-primary)',
    'var(--brand-secondary)',
    'var(--brand-chart-5)',
    'var(--brand-tertiary)',
    'color-mix(in srgb, var(--brand-primary) 62%, var(--brand-canvas))',
    'color-mix(in srgb, var(--brand-secondary) 42%, white)',
]
const webLegendStyle = { fontSize: '12px', color: 'var(--muted-foreground)' }
const webFunnelPalette = [
    'var(--brand-secondary)',
    'color-mix(in srgb, var(--brand-secondary) 68%, var(--brand-primary))',
    'var(--brand-primary)',
    'color-mix(in srgb, var(--brand-primary) 72%, var(--brand-tertiary))',
    'var(--brand-tertiary)',
    'color-mix(in srgb, var(--brand-secondary) 40%, var(--brand-canvas))',
    'color-mix(in srgb, var(--brand-primary) 50%, var(--brand-canvas))',
    'color-mix(in srgb, var(--brand-tertiary) 72%, var(--brand-secondary))',
]

export default function AnalyticsWeb({ dateRange, companyId }: AnalyticsWebProps) {
    const t = useTranslations('analytics')
    const [data, setData] = useState<any>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
        async function fetchData() {
            try {
                setLoading(true)
                setError(null)

                // Map dateRange to API params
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
                    // Specific handling for "No client assigned" which Admins get by default
                    if (json.error === 'No client assigned to this user' || json.error === 'No client assigned') {
                        setLoading(false)
                        return // Just return, parent component should show the list
                    }

                    if (res.status === 404) throw new Error('NOT_CONFIGURED')
                    throw new Error(json.error || 'Error fetching data')
                }

                setData(json)
            } catch (err: any) {
                console.error("Analytics Fetch Error:", err)
                setError(err.message)
            } finally {
                setLoading(false)
            }
        }

        fetchData()
    }, [dateRange, companyId])

    if (loading) {
        return (
            <div className="space-y-6 animate-pulse">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="h-32 rounded-xl bg-muted" />
                    <div className="h-32 rounded-xl bg-muted" />
                    <div className="h-32 rounded-xl bg-muted" />
                </div>
                <div className="h-96 rounded-xl bg-muted" />
            </div>
        )
    }

    if (error === 'NOT_CONFIGURED') {
        return (
            <Card className="border-2 border-dashed bg-card/60 brand-shadow-soft">
                <CardContent className="flex flex-col items-center justify-center py-20 text-center">
                    <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full brand-icon-chip-soft">
                        <Activity className="h-8 w-8" />
                    </div>
                    <h3 className="mb-2 text-xl font-semibold text-foreground">
                        {t('web.errors.notConfigured.title')}
                    </h3>
                    <p className="mx-auto mb-6 max-w-md text-muted-foreground">
                        {t('web.errors.notConfigured.description')}
                    </p>
                </CardContent>
            </Card>
        )
    }

    if (error) {
        return (
            <div className="p-6 bg-red-50 text-red-700 rounded-lg flex items-center gap-2">
                <AlertCircle className="w-5 h-5" />
                <span>{t('web.errors.generic')}: {error}</span>
            </div>
        )
    }

    if (!data) return null // Or a specific empty state if needed

    return (
        <div className="space-y-6">
            {/* KPI Cards Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card className="border-0 bg-card brand-shadow-soft">
                    <CardContent className="p-5">
                        <p className="mb-1 text-sm text-muted-foreground">{t('web.kpi.sessions')}</p>
                        <div className="flex items-baseline gap-2">
                            <span className="text-3xl font-bold text-foreground">
                                {data.ga4?.totals?.sessions?.toLocaleString() || '0'}
                            </span>
                        </div>
                        <div className="flex items-center gap-1 mt-2">
                            <span className="text-xs font-medium text-green-600">↑ 6.1%</span>
                        </div>
                    </CardContent>
                </Card>
                <Card className="border-0 bg-card brand-shadow-soft">
                    <CardContent className="p-5">
                        <p className="mb-1 text-sm text-muted-foreground">{t('web.kpi.totalUsers')}</p>
                        <div className="flex items-baseline gap-2">
                            <span className="text-3xl font-bold text-foreground">
                                {data.ga4?.totals?.totalUsers?.toLocaleString() || '0'}
                            </span>
                        </div>
                        <div className="flex items-center gap-1 mt-2">
                            <span className="text-xs text-red-500 font-medium">↓ 1.8%</span>
                        </div>
                    </CardContent>
                </Card>
                <Card className="border-0 bg-card brand-shadow-soft">
                    <CardContent className="p-5">
                        <p className="mb-1 text-sm text-muted-foreground">{t('web.kpi.activeUsers')}</p>
                        <div className="flex items-baseline gap-2">
                            <span className="text-3xl font-bold text-foreground">
                                {data.ga4?.totals?.users?.toLocaleString() || '0'}
                            </span>
                        </div>
                        <div className="flex items-center gap-1 mt-2">
                            <span className="text-xs font-medium text-green-600">↑ 6.3%</span>
                        </div>
                    </CardContent>
                </Card>
                <Card className="border-0 bg-card brand-shadow-soft">
                    <CardContent className="p-5">
                        <p className="mb-1 text-sm text-muted-foreground">{t('web.kpi.newUsers')}</p>
                        <div className="flex items-baseline gap-2">
                            <span className="text-3xl font-bold text-foreground">
                                {data.ga4?.totals?.newUsers?.toLocaleString() || '0'}
                            </span>
                        </div>
                        <div className="flex items-center gap-1 mt-2">
                            <span className="text-xs font-medium text-green-600">↑ 7.4%</span>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Performance over time Chart */}
            <Card className="border-0 bg-card brand-shadow-soft">
                <CardHeader className="pb-2">
                    <CardTitle className="text-lg font-semibold text-foreground">{t('web.performance.title')}</CardTitle>
                </CardHeader>
                <CardContent className="h-[350px]">
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={data.ga4?.data || []} margin={{ top: 20, right: 20, left: 0, bottom: 0 }}>
                            <defs>
                                <linearGradient id="colorSessions" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="var(--brand-primary)" stopOpacity={0.3} />
                                    <stop offset="95%" stopColor="var(--brand-primary)" stopOpacity={0} />
                                </linearGradient>
                            </defs>
                            <CartesianGrid vertical={false} stroke="var(--brand-grid-line)" />
                            <XAxis
                                dataKey="date"
                                axisLine={false}
                                tickLine={false}
                                tick={webAxisTick}
                            />
                            <YAxis
                                axisLine={false}
                                tickLine={false}
                                tick={webAxisTick}
                                tickFormatter={(v) => v >= 1000 ? `${(v / 1000).toFixed(1)}K` : v}
                            />
                            <Tooltip
                                contentStyle={webTooltipStyle}
                                formatter={(value: number) => [value.toLocaleString(), 'Sessions']}
                            />
                            <Legend verticalAlign="top" height={36} wrapperStyle={webLegendStyle} />
                            <Area
                                type="monotone"
                                dataKey="sessions"
                                stroke="var(--brand-primary)"
                                fill="url(#colorSessions)"
                                strokeWidth={2}
                                name={t('web.kpi.sessions')}
                            />
                        </AreaChart>
                    </ResponsiveContainer>
                </CardContent>
            </Card>

            {/* Content Performance Table */}
            <Card className="border-0 bg-card brand-shadow-soft">
                <CardHeader className="pb-2">
                    <CardTitle className="text-lg font-semibold text-foreground">{t('web.contentPerformance.title')}</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b border-border">
                                    <th className="px-2 py-3 text-left font-medium text-muted-foreground">#</th>
                                    <th className="px-2 py-3 text-left font-medium text-muted-foreground">{t('web.contentPerformance.pageTitle')}</th>
                                    <th className="px-2 py-3 text-left font-medium text-muted-foreground">{t('web.contentPerformance.fullUrl')}</th>
                                    <th className="px-2 py-3 text-left font-medium text-muted-foreground">{t('web.kpi.sessions')}</th>
                                    <th className="px-2 py-3 text-left font-medium text-muted-foreground">{t('web.contentPerformance.engagedSessions')}</th>
                                    <th className="px-2 py-3 text-left font-medium text-muted-foreground">{t('web.contentPerformance.engagementRate')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.ga4?.contentPerformance?.slice(0, 10).map((page: any, idx: number) => (
                                    <tr key={idx} className="border-b border-border/60 transition-colors hover:bg-muted/60">
                                        <td className="px-2 py-3 text-muted-foreground">{idx + 1}.</td>
                                        <td className="max-w-[200px] truncate px-2 py-3 text-foreground" title={page.title}>{page.title}</td>
                                        <td className="max-w-[200px] truncate px-2 py-3 text-muted-foreground" title={page.url}>{page.url}</td>
                                        <td className="px-2 py-3">
                                            <div className="flex items-center gap-2">
                                                <span className="w-12 text-foreground">{page.sessions.toLocaleString()}</span>
                                                <div className="h-2 max-w-[100px] flex-1 overflow-hidden rounded-full bg-muted">
                                                    <div
                                                        className="h-full rounded-full"
                                                        style={{ width: `${page.sessionsPercent}%`, backgroundColor: 'var(--brand-secondary)' }}
                                                    />
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-2 py-3">
                                            <div className="flex items-center gap-2">
                                                <span className="w-12 text-foreground">{page.engagedSessions.toLocaleString()}</span>
                                                <div className="h-2 max-w-[100px] flex-1 overflow-hidden rounded-full bg-muted">
                                                    <div
                                                        className="h-full rounded-full"
                                                        style={{ width: `${page.engagedPercent}%`, backgroundColor: 'var(--brand-primary)' }}
                                                    />
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-2 py-3">
                                            <div className="flex items-center gap-2">
                                                <span className="w-14 text-foreground">{page.engagementRatePercent}%</span>
                                                <div className="h-2 max-w-[100px] flex-1 overflow-hidden rounded-full bg-muted">
                                                    <div
                                                        className="h-full rounded-full"
                                                        style={{ width: `${page.engagementRatePercent}%`, backgroundColor: 'var(--brand-tertiary)' }}
                                                    />
                                                </div>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </CardContent>
            </Card>

            {/* Events, Engagement, Acquisition Row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Events Card */}
                <Card className="border-0 bg-card brand-shadow-soft">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg font-semibold text-foreground">{t('web.events.title')}</CardTitle>
                    </CardHeader>
                    <CardContent>
                        {/* Event Count Header */}
                        <div className="brand-accent-gradient mb-4 rounded-xl border p-4">
                            <p className="mb-1 text-sm text-muted-foreground">{t('web.events.eventCount')}</p>
                            <div className="flex items-baseline gap-2">
                                <span className="text-3xl font-bold text-foreground">
                                    {data.ga4?.events?.total?.toLocaleString() || '0'}
                                </span>
                            </div>
                        </div>

                        {/* Events Bar Chart */}
                        <div className="h-[120px] mb-4">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={data.ga4?.events?.daily?.slice(-15) || []} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
                                    <Bar dataKey="count" fill="var(--brand-primary)" radius={[2, 2, 0, 0]} name={t('web.events.title')} />
                                    <Tooltip
                                        contentStyle={webTooltipCompactStyle}
                                        formatter={(value: number) => [value.toLocaleString(), t('web.events.title')]}
                                    />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>

                        {/* Events Table */}
                        <div className="space-y-1 max-h-[200px] overflow-y-auto">
                            <div className="flex justify-between border-b border-border px-2 py-1 text-xs font-medium uppercase text-muted-foreground">
                                <span>{t('web.events.eventName')}</span>
                                <span>{t('web.events.eventCount')}</span>
                            </div>
                            {data.ga4?.events?.list?.slice(0, 7).map((event: any) => (
                                <div key={event.name} className="flex items-center justify-between rounded px-2 py-2 text-sm transition-colors hover:bg-muted/60">
                                    <span className="max-w-[150px] truncate text-foreground">{event.name}</span>
                                    <span className="font-semibold text-foreground">{event.count.toLocaleString()}</span>
                                </div>
                            ))}
                        </div>
                    </CardContent>
                </Card>

                {/* Engagement Card */}
                <Card className="border-0 bg-card brand-shadow-soft">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg font-semibold text-foreground">{t('web.engagement.title')}</CardTitle>
                    </CardHeader>
                    <CardContent>
                        {/* Sessions Header */}
                        <div className="brand-surface-soft mb-4 rounded-xl border p-4">
                            <p className="mb-1 text-sm text-muted-foreground">{t('web.kpi.sessions')}</p>
                            <div className="flex items-baseline gap-2">
                                <span className="text-3xl font-bold text-foreground">
                                    {data.ga4?.totals?.sessions?.toLocaleString() || '0'}
                                </span>
                            </div>
                        </div>

                        {/* Sessions Bar Chart */}
                        <div className="h-[120px] mb-4">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={data.ga4?.data?.slice(-15) || []} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
                                    <Bar dataKey="sessions" fill="var(--brand-secondary)" radius={[2, 2, 0, 0]} name={t('web.kpi.sessions')} />
                                    <Tooltip
                                        contentStyle={webTooltipCompactStyle}
                                        formatter={(value: number) => [value.toLocaleString(), t('web.kpi.sessions')]}
                                    />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>

                        {/* Pages Table */}
                        <div className="space-y-1 max-h-[200px] overflow-y-auto">
                            <div className="flex justify-between border-b border-border px-2 py-1 text-xs font-medium uppercase text-muted-foreground">
                                <span>{t('web.engagement.pageTitle')}</span>
                                <span>{t('web.kpi.sessions')}</span>
                            </div>
                            {data.ga4?.pages?.list?.slice(0, 7).map((page: any, idx: number) => (
                                <div key={idx} className="flex items-center justify-between rounded px-2 py-2 text-sm transition-colors hover:bg-muted/60">
                                    <span className="max-w-[150px] truncate text-foreground" title={page.title}>{page.title}</span>
                                    <span className="font-semibold text-foreground">{page.sessions.toLocaleString()}</span>
                                </div>
                            ))}
                        </div>
                    </CardContent>
                </Card>

                {/* Acquisition Card */}
                <Card className="border-0 bg-card brand-shadow-soft">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg font-semibold text-foreground">{t('web.acquisition.title')}</CardTitle>
                    </CardHeader>
                    <CardContent>
                        {/* Total Users Header with Donut */}
                        <div className="brand-surface-muted mb-4 rounded-xl border p-4">
                            <div className="flex items-center gap-4">
                                <div className="flex-1">
                                    <p className="mb-1 text-sm text-muted-foreground">{t('web.acquisition.totalUsers')}</p>
                                    <span className="text-3xl font-bold text-foreground">
                                        {data.ga4?.acquisition?.totalUsers?.toLocaleString() || '0'}
                                    </span>
                                </div>
                                {/* Mini Donut Chart */}
                                <div className="w-[100px] h-[100px]">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <PieChart>
                                            <Pie
                                                data={data.ga4?.acquisition?.sources?.slice(0, 4) || []}
                                                cx="50%"
                                                cy="50%"
                                                innerRadius={30}
                                                outerRadius={45}
                                                dataKey="sessions"
                                                stroke="none"
                                                nameKey="source"
                                            >
                                                {(data.ga4?.acquisition?.sources?.slice(0, 4) || []).map((_: any, index: number) => (
                                                    <Cell key={index} fill={webPalette[index % 4]} />
                                                ))}
                                            </Pie>
                                            <Tooltip
                                                contentStyle={webTooltipCompactStyle}
                                                formatter={(value: number, name: string) => [value.toLocaleString(), name]}
                                            />
                                        </PieChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>
                        </div>

                        {/* Sources Table */}
                        <div className="space-y-1 max-h-[200px] overflow-y-auto">
                            <div className="flex justify-between border-b border-border px-2 py-1 text-xs font-medium uppercase text-muted-foreground">
                                <span>{t('web.acquisition.sessionSource')}</span>
                                <span>{t('web.kpi.sessions')}</span>
                            </div>
                            {data.ga4?.acquisition?.sources?.slice(0, 8).map((source: any, idx: number) => (
                                <div key={idx} className="flex items-center justify-between rounded px-2 py-2 text-sm transition-colors hover:bg-muted/60">
                                    <span className="max-w-[150px] truncate text-foreground">{source.source}</span>
                                    <span className="font-semibold text-foreground">{source.sessions.toLocaleString()}</span>
                                </div>
                            ))}
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Funnel & Performance Row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Funnel Card - Visual Funnel Shape */}
                <Card className="border-0 bg-card brand-shadow-soft">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg font-semibold text-foreground">{t('web.funnel.title')}</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="flex items-center justify-center p-4">
                            <div className="relative w-full max-w-[500px] h-[580px]">
                                <svg className="w-full h-full" viewBox="0 0 500 580">
                                    <defs>
                                        <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
                                            <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="var(--brand-secondary)" floodOpacity="0.1" />
                                        </filter>
                                    </defs>
                                    {data.ga4?.funnel?.map((item: any, idx: number, arr: any[]) => {
                                        // Calculate dimensions
                                        const totalSteps = arr.length || 1
                                        const gap = 4
                                        const availableHeight = 580
                                        const stepHeight = availableHeight / totalSteps

                                        const centerX = 300 // Shifted right to make room for labels
                                        const maxHalfWidth = 180

                                        // Parse percent to value 0-1
                                        const currentVal = (parseFloat(item.percent) || 0) / 100
                                        const nextVal = idx < arr.length - 1
                                            ? (parseFloat(arr[idx + 1].percent) || 0) / 100
                                            : currentVal * 0.5 // Taper last one a bit

                                        // Widths
                                        const topHalfWidth = maxHalfWidth * currentVal
                                        // For visual continuity, bottom width of current should point towards top width of next
                                        const bottomHalfWidth = maxHalfWidth * nextVal

                                        // Y coordinates
                                        const yOffset = 10 // top padding
                                        const y1 = (idx * stepHeight) + yOffset
                                        const y2 = ((idx + 1) * stepHeight) - gap + yOffset
                                        const midY = (y1 + y2) / 2

                                        // Polygon points
                                        const points = [
                                            `${centerX - topHalfWidth},${y1}`, // Top Left
                                            `${centerX + topHalfWidth},${y1}`, // Top Right
                                            `${centerX + bottomHalfWidth},${y2}`, // Bottom Right
                                            `${centerX - bottomHalfWidth},${y2}`  // Bottom Left
                                        ].join(' ')

                                        // Line coordinates
                                        // Line starts from label area (x=120) to the left edge of the trapezoid at mid height
                                        // Approximate left edge X at mid height
                                        const leftEdgeX = centerX - ((topHalfWidth + bottomHalfWidth) / 2)

                                        const color = webFunnelPalette[idx % webFunnelPalette.length]

                                        return (
                                            <g key={idx}>
                                                {/* Connecting Line */}
                                                <line
                                                    x1="120"
                                                    y1={midY}
                                                    x2={leftEdgeX - 5}
                                                    y2={midY}
                                                    stroke={color}
                                                    strokeWidth="1"
                                                    opacity="0.6"
                                                />
                                                <circle cx={leftEdgeX} cy={midY} r="2" fill={color} />

                                                {/* Label Text */}
                                                <text x="110" y={midY + 4} textAnchor="end" fill="var(--muted-foreground)" className="text-xs font-medium">
                                                    {item.name}
                                                </text>
                                                <text x="110" y={midY - 10} textAnchor="end" fill="color-mix(in srgb, var(--muted-foreground) 78%, white)" className="text-[10px]">
                                                    ({item.percent}%)
                                                </text>

                                                {/* Trapezoid */}
                                                <polygon
                                                    points={points}
                                                    fill={color}
                                                    filter="url(#shadow)"
                                                    className="transition-all duration-300 hover:opacity-90"
                                                />
                                            </g>
                                        )
                                    })}
                                </svg>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* Performance over time Card */}
                <Card className="border-0 bg-card brand-shadow-soft">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg font-semibold text-foreground">{t('web.performance.title')}</CardTitle>
                    </CardHeader>
                    <CardContent className="h-[350px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={data.ga4?.sourcePerformance || []} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                                <defs>
                                    <linearGradient id="colorGoogle" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor={webPalette[0]} stopOpacity={0.3} />
                                        <stop offset="95%" stopColor={webPalette[0]} stopOpacity={0} />
                                    </linearGradient>
                                    <linearGradient id="colorDirect" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor={webPalette[1]} stopOpacity={0.3} />
                                        <stop offset="95%" stopColor={webPalette[1]} stopOpacity={0} />
                                    </linearGradient>
                                    <linearGradient id="colorAccounts" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor={webPalette[2]} stopOpacity={0.3} />
                                        <stop offset="95%" stopColor={webPalette[2]} stopOpacity={0} />
                                    </linearGradient>
                                    <linearGradient id="colorBing" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor={webPalette[3]} stopOpacity={0.3} />
                                        <stop offset="95%" stopColor={webPalette[3]} stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid vertical={false} stroke="var(--brand-grid-line)" />
                                <XAxis
                                    dataKey="date"
                                    axisLine={false}
                                    tickLine={false}
                                    tick={webAxisTickSmall}
                                    interval="preserveStartEnd"
                                />
                                <YAxis
                                    axisLine={false}
                                    tickLine={false}
                                    tick={webAxisTickSmall}
                                    tickFormatter={(v) => v >= 1000 ? `${(v / 1000).toFixed(1)}K` : v}
                                />
                                <Tooltip contentStyle={webTooltipCompactStyle} />
                                <Legend
                                    verticalAlign="top"
                                    height={36}
                                    wrapperStyle={webLegendStyle}
                                />
                                {data.ga4?.acquisition?.topSources?.[0] && (
                                    <Area type="monotone" dataKey={data.ga4.acquisition.topSources[0]} stroke={webPalette[0]} fill="url(#colorGoogle)" strokeWidth={2} />
                                )}
                                {data.ga4?.acquisition?.topSources?.[1] && (
                                    <Area type="monotone" dataKey={data.ga4.acquisition.topSources[1]} stroke={webPalette[1]} fill="url(#colorDirect)" strokeWidth={2} />
                                )}
                                {data.ga4?.acquisition?.topSources?.[2] && (
                                    <Area type="monotone" dataKey={data.ga4.acquisition.topSources[2]} stroke={webPalette[2]} fill="url(#colorAccounts)" strokeWidth={2} />
                                )}
                                {data.ga4?.acquisition?.topSources?.[3] && (
                                    <Area type="monotone" dataKey={data.ga4.acquisition.topSources[3]} stroke={webPalette[3]} fill="url(#colorBing)" strokeWidth={2} />
                                )}
                            </AreaChart>
                        </ResponsiveContainer>
                    </CardContent>
                </Card>
            </div>





            {/* Demographics Row (Gender & Age) */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Gender - Donut */}
                <Card className="border-0 bg-card brand-shadow-soft lg:col-span-1">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg font-semibold text-foreground">{t('web.demographics.gender')}</CardTitle>
                    </CardHeader>
                    <CardContent className="h-[250px] relative">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={data.ga4?.demographics?.gender || []}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={60}
                                    outerRadius={80}
                                    dataKey="value"
                                    nameKey="name"
                                    stroke="none"
                                >
                                    {(data.ga4?.demographics?.gender || []).map((entry: any, index: number) => (
                                        <Cell
                                            key={index}
                                            fill={entry.name === 'male'
                                                ? webPalette[1]
                                                : entry.name === 'female'
                                                    ? webPalette[0]
                                                    : 'color-mix(in srgb, var(--muted-foreground) 70%, white)'}
                                        />
                                    ))}
                                </Pie>
                                <Tooltip contentStyle={webTooltipCompactStyle} />
                                <Legend
                                    verticalAlign="bottom"
                                    height={36}
                                    iconType="circle"
                                    wrapperStyle={webLegendStyle}
                                    formatter={(value: string) => <span className="capitalize text-muted-foreground">{value}</span>}
                                />
                            </PieChart>
                        </ResponsiveContainer>
                    </CardContent>
                </Card>

                {/* Age - Bar Horizontal */}
                <Card className="border-0 bg-card brand-shadow-soft lg:col-span-2">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg font-semibold text-foreground">{t('web.demographics.age')}</CardTitle>
                    </CardHeader>
                    <CardContent className="h-[250px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart
                                data={data.ga4?.demographics?.age || []}
                                layout="vertical"
                                margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                            >
                                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--brand-grid-line)" />
                                <XAxis type="number" hide />
                                <YAxis
                                    dataKey="name"
                                    type="category"
                                    width={60}
                                    tick={webAxisTick}
                                    axisLine={false}
                                    tickLine={false}
                                />
                                <Tooltip
                                    cursor={{ fill: 'var(--muted)' }}
                                    contentStyle={webTooltipCompactStyle}
                                />
                                <Bar dataKey="value" fill={webPalette[0]} radius={[0, 4, 4, 0]} barSize={20} name={t('web.kpi.users')}>
                                    {(data.ga4?.demographics?.age || []).map((_: any, index: number) => (
                                        <Cell key={index} fill={webPalette[index % webPalette.length]} />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </CardContent>
                </Card>
            </div>

            {/* Geography & Acquisition Flow */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Geography */}
                <Card className="border-0 bg-card brand-shadow-soft">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg font-semibold text-foreground">{t('web.geography.title')}</CardTitle>
                    </CardHeader>
                    <CardContent className="h-[300px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart
                                data={data.ga4?.geography || []}
                                layout="vertical"
                                margin={{ top: 5, right: 30, left: 40, bottom: 5 }}
                            >
                                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--brand-grid-line)" />
                                <XAxis type="number" hide />
                                <YAxis
                                    dataKey="name"
                                    type="category"
                                    width={100}
                                    tick={webAxisTick}
                                    axisLine={false}
                                    tickLine={false}
                                />
                                <Tooltip
                                    cursor={{ fill: 'var(--muted)' }}
                                    contentStyle={webTooltipCompactStyle}
                                />
                                <Bar dataKey="value" fill={webPalette[1]} radius={[0, 4, 4, 0]} barSize={16} name={t('web.kpi.users')} />
                            </BarChart>
                        </ResponsiveContainer>
                    </CardContent>
                </Card>

                {/* User Acquisition Flow */}
                <Card className="border-0 bg-card brand-shadow-soft">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg font-semibold text-foreground">{t('web.acquisitionFlow.title')}</CardTitle>
                    </CardHeader>
                    <CardContent className="h-[300px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart
                                data={data.ga4?.acquisitionFlow || []}
                                layout="vertical"
                                margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                            >
                                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--brand-grid-line)" />
                                <XAxis type="number" hide />
                                <YAxis
                                    dataKey="name"
                                    type="category"
                                    width={110}
                                    tick={webAxisTick}
                                    axisLine={false}
                                    tickLine={false}
                                />
                                <Tooltip
                                    cursor={{ fill: 'var(--muted)' }}
                                    contentStyle={webTooltipCompactStyle}
                                />
                                <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={24} name={t('web.kpi.sessions')}>
                                    {(data.ga4?.acquisitionFlow || []).map((_: any, index: number) => (
                                        <Cell key={index} fill={webPalette[index % webPalette.length]} />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </CardContent>
                </Card>
            </div>
        </div>
    )
}
