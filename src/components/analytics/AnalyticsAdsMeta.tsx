'use client'

import { useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useTranslations } from 'next-intl'
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts'
import { DollarSign, Eye, MousePointer, Target, TrendingUp, Percent, AlertTriangle, ChevronDown, ChevronUp } from 'lucide-react'

interface AnalyticsAdsMetaProps {
    dateRange: string
    companyId?: string
}

const adsTooltipStyle = {
    backgroundColor: 'white',
    border: '1px solid var(--border)',
    borderRadius: '8px',
    boxShadow: 'var(--brand-shadow-overlay)',
    fontSize: '12px',
}

const adsAxisTick = { fontSize: 10, fill: 'var(--muted-foreground)' }
const adsProgressColors = [
    'var(--brand-primary)',
    'var(--brand-secondary)',
    'var(--brand-chart-5)',
    'var(--brand-tertiary)',
    'color-mix(in srgb, var(--brand-primary) 62%, var(--brand-canvas))',
]

export default function AnalyticsAdsMeta({ dateRange, companyId }: AnalyticsAdsMetaProps) {
    const t = useTranslations('analytics')
    const [data, setData] = useState<any>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [alertsExpanded, setAlertsExpanded] = useState(false)

    useEffect(() => {
        const fetchData = async () => {
            setLoading(true)
            setError(null)

            try {
                // Map date range to API format
                let from = '30daysAgo'
                if (dateRange === 'last7Days') from = '7daysAgo'
                else if (dateRange === 'lastMonth' || dateRange === 'previous') from = '1monthAgo'
                else if (dateRange === 'last90Days' || dateRange === '90days') from = '90daysAgo'
                else if (dateRange === 'thisMonth') {
                    const now = new Date()
                    from = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
                }

                const params = new URLSearchParams({ from })
                if (companyId) params.append('clientId', companyId)

                const res = await fetch(`/api/analytics/ads?${params}`)
                const json = await res.json()

                if (json.error) {
                    setError(json.error)
                } else {
                    setData(json)
                }
            } catch (err) {
                setError('Failed to fetch ads data')
                console.error(err)
            } finally {
                setLoading(false)
            }
        }

        fetchData()
    }, [dateRange, companyId])

    if (loading) {
        return (
            <div className="flex items-center justify-center p-12">
                <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-primary" />
            </div>
        )
    }

    if (error) {
        return (
            <Card className="shadow-lg border-0">
                <CardContent className="p-8 text-center">
                    <p className="text-muted-foreground">{error}</p>
                    <p className="mt-2 text-sm text-muted-foreground">
                        {t('ads.configureAd')}
                    </p>
                </CardContent>
            </Card>
        )
    }

    if (!data?.meta) {
        return (
            <Card className="shadow-lg border-0">
                <CardContent className="p-8 text-center">
                    <p className="text-muted-foreground">{t('ads.noData')}</p>
                </CardContent>
            </Card>
        )
    }

    const { totals, daily, campaigns, alerts } = data.meta

    // Format currency
    const formatCurrency = (value: number) => {
        return new Intl.NumberFormat('es-CO', {
            style: 'currency',
            currency: 'COP',
            minimumFractionDigits: 0,
            maximumFractionDigits: 0
        }).format(value)
    }

    // Format number
    const formatNumber = (value: number) => {
        return new Intl.NumberFormat('es-CO').format(value)
    }

    const hasAlerts = alerts && alerts.length > 0
    const errorAlerts = alerts?.filter((a: any) => a.severity === 'error') || []

    return (
        <div className="space-y-6">
            {/* Campaign Alerts Banner */}
            {hasAlerts && (
                <div className={`rounded-xl border p-4 ${errorAlerts.length > 0
                    ? 'bg-red-50 border-red-200 dark:bg-red-900/10 dark:border-red-800/30'
                    : 'bg-amber-50 border-amber-200 dark:bg-amber-900/10 dark:border-amber-800/30'
                    }`}>
                    <div
                        className="flex items-center justify-between cursor-pointer"
                        onClick={() => setAlertsExpanded(!alertsExpanded)}
                    >
                        <div className="flex items-center gap-2">
                            <AlertTriangle className={`w-5 h-5 ${errorAlerts.length > 0 ? 'text-red-500' : 'text-amber-500'
                                }`} />
                            <span className={`text-sm font-semibold ${errorAlerts.length > 0 ? 'text-red-700 dark:text-red-400' : 'text-amber-700 dark:text-amber-400'
                                }`}>
                                {alerts.length} campaña{alerts.length > 1 ? 's' : ''} con alertas
                                {errorAlerts.length > 0 && ` (${errorAlerts.length} crítica${errorAlerts.length > 1 ? 's' : ''})`}
                            </span>
                        </div>
                        {alertsExpanded
                            ? <ChevronUp className="w-4 h-4 text-gray-500" />
                            : <ChevronDown className="w-4 h-4 text-gray-500" />
                        }
                    </div>

                    {alertsExpanded && (
                        <div className="mt-3 space-y-2 max-h-48 overflow-y-auto">
                            {alerts.map((alert: any) => (
                                <div
                                    key={alert.id}
                                    className="flex items-center justify-between py-2 px-3 rounded-lg bg-white/60 dark:bg-slate-800/40"
                                >
                                    <span className="text-sm text-gray-700 dark:text-gray-300 truncate max-w-[60%]">
                                        {alert.name}
                                    </span>
                                    <span className={`text-xs font-semibold px-2 py-1 rounded-full ${alert.severity === 'error'
                                        ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                                        : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                                        }`}>
                                        {alert.statusLabel}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* KPI Cards Row */}
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                <KpiCard
                    title={t('ads.totalSpend')}
                    value={formatCurrency(totals.spend)}
                    icon={DollarSign}
                    color="text-green-600"
                    bgColor="bg-green-50"
                />
                <KpiCard
                    title={t('ads.impressions')}
                    value={formatNumber(totals.impressions)}
                    icon={Eye}
                    color="text-secondary-foreground"
                    bgColor="dashboard-muted-surface"
                />
                <KpiCard
                    title={t('ads.clicks')}
                    value={formatNumber(totals.clicks)}
                    icon={MousePointer}
                    color="text-primary"
                    bgColor="dashboard-accent-surface"
                />
                <KpiCard
                    title={t('ads.ctr')}
                    value={`${totals.ctr.toFixed(2)}%`}
                    icon={Percent}
                    color="text-foreground"
                    bgColor="dashboard-muted-surface"
                />
                <KpiCard
                    title={t('ads.cpc')}
                    value={formatCurrency(totals.cpc)}
                    icon={TrendingUp}
                    color="text-primary"
                    bgColor="dashboard-accent-surface"
                />
                <KpiCard
                    title={t('ads.reach')}
                    value={formatNumber(totals.reach)}
                    icon={Target}
                    color="text-secondary-foreground"
                    bgColor="dashboard-muted-surface"
                />
            </div>

            {/* Performance Chart */}
            <Card className="shadow-lg border-0">
                <CardHeader className="pb-2">
                    <CardTitle className="text-lg font-semibold text-foreground">{t('ads.performanceOverTime')}</CardTitle>
                </CardHeader>
                <CardContent className="h-[350px]">
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={daily} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                            <defs>
                                <linearGradient id="colorSpend" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="var(--brand-primary)" stopOpacity={0.28} />
                                    <stop offset="95%" stopColor="var(--brand-primary)" stopOpacity={0} />
                                </linearGradient>
                                <linearGradient id="colorClicks" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="var(--brand-secondary)" stopOpacity={0.22} />
                                    <stop offset="95%" stopColor="var(--brand-secondary)" stopOpacity={0} />
                                </linearGradient>
                            </defs>
                            <CartesianGrid vertical={false} stroke="var(--brand-grid-line)" />
                            <XAxis
                                dataKey="date"
                                axisLine={false}
                                tickLine={false}
                                tick={adsAxisTick}
                                interval="preserveStartEnd"
                            />
                            <YAxis
                                yAxisId="left"
                                axisLine={false}
                                tickLine={false}
                                tick={adsAxisTick}
                                tickFormatter={(v) => formatCurrency(v)}
                            />
                            <YAxis
                                yAxisId="right"
                                orientation="right"
                                axisLine={false}
                                tickLine={false}
                                tick={adsAxisTick}
                            />
                            <Tooltip
                                contentStyle={adsTooltipStyle}
                                formatter={(value: number, name: string) => [
                                    name === 'spend' ? formatCurrency(value) : formatNumber(value),
                                    name === 'spend' ? t('ads.table.spend') : t('ads.clicks')
                                ]}
                            />
                            <Area
                                yAxisId="left"
                                type="monotone"
                                dataKey="spend"
                                stroke="var(--brand-primary)"
                                fill="url(#colorSpend)"
                                strokeWidth={2}
                                name="spend"
                            />
                            <Area
                                yAxisId="right"
                                type="monotone"
                                dataKey="clicks"
                                stroke="var(--brand-secondary)"
                                fill="url(#colorClicks)"
                                strokeWidth={2}
                                name="clicks"
                            />
                        </AreaChart>
                    </ResponsiveContainer>
                </CardContent>
            </Card>

            {/* Campaigns Table */}
            <Card className="shadow-lg border-0">
                <CardHeader className="pb-2">
                    <CardTitle className="text-lg font-semibold text-foreground">{t('ads.topCampaigns')}</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b text-left text-gray-500 font-medium uppercase text-xs">
                                    <th className="py-3 px-2">{t('ads.table.status')}</th>
                                    <th className="py-3 px-2">{t('ads.table.campaign')}</th>
                                    <th className="py-3 px-2 text-right">{t('ads.table.spend')}</th>
                                    <th className="py-3 px-2 text-right">{t('ads.table.results')}</th>
                                    <th className="py-3 px-2 text-right">{t('ads.table.clicks')}</th>
                                    <th className="py-3 px-2 text-right">{t('ads.table.linkCtr')}</th>
                                    <th className="py-3 px-2 text-right">{t('ads.table.roas')}</th>
                                    <th className="py-3 px-2 w-32"></th>
                                </tr>
                            </thead>
                            <tbody>
                                {campaigns?.map((campaign: any, idx: number) => {
                                    const isActive = campaign.effectiveStatus === 'ACTIVE' || campaign.status === 'ACTIVE'
                                    return (
                                        <tr key={campaign.id} className="border-b hover:bg-gray-50">
                                            <td className="py-3 px-2">
                                                <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-semibold ${isActive
                                                    ? 'bg-green-100 text-green-700'
                                                    : 'bg-gray-100 text-gray-500'
                                                    }`}>
                                                    <span className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-green-500' : 'bg-gray-400'}`} />
                                                    {isActive ? t('ads.active') : t('ads.inactive')}
                                                </span>
                                            </td>
                                            <td className="py-3 px-2">
                                                <span className="font-medium text-gray-800 truncate max-w-[200px] block">
                                                    {campaign.name}
                                                </span>
                                            </td>
                                            <td className="py-3 px-2 text-right font-semibold text-gray-800">
                                                {formatCurrency(campaign.spend)}
                                            </td>
                                            <td className="py-3 px-2 text-right">
                                                <div className="flex flex-col items-end">
                                                    <span className="font-semibold text-primary">
                                                        {formatNumber(campaign.results || 0)}
                                                    </span>
                                                    {campaign.resultType && (
                                                        <span className="text-xs text-gray-400 truncate max-w-[180px]">
                                                            {campaign.resultType}
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="py-3 px-2 text-right text-gray-600">
                                                {formatNumber(campaign.clicks)}
                                            </td>
                                            <td className="py-3 px-2 text-right text-gray-600">
                                                {(campaign.outboundCtr || 0).toFixed(2)}%
                                            </td>
                                            <td className="py-3 px-2 text-right">
                                                <span className={`font-semibold ${campaign.roas >= 1 ? 'text-green-600' : 'text-red-500'}`}>
                                                    {(campaign.roas || 0).toFixed(2)}x
                                                </span>
                                            </td>
                                            <td className="py-3 px-2">
                                                <div className="w-full bg-gray-100 rounded-full h-2">
                                                    <div
                                                        className="h-2 rounded-full"
                                                        style={{
                                                            width: `${campaign.spendPercent}%`,
                                                            backgroundColor: adsProgressColors[idx % adsProgressColors.length]
                                                        }}
                                                    />
                                                </div>
                                            </td>
                                        </tr>
                                    )
                                })}
                            </tbody>
                        </table>
                    </div>
                </CardContent>
            </Card>
        </div>
    )
}

function KpiCard({ title, value, icon: Icon, color, bgColor }: any) {
    return (
        <Card className="border-0 shadow-md">
            <CardContent className="p-4">
                <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg ${bgColor}`}>
                        <Icon className={`w-4 h-4 ${color}`} />
                    </div>
                    <div>
                        <p className="text-xs text-muted-foreground">{title}</p>
                        <p className="text-lg font-bold text-foreground">{value}</p>
                    </div>
                </div>
            </CardContent>
        </Card>
    )
}
