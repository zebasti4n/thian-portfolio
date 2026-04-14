'use client'

import React from 'react'
import { useTranslations, useLocale } from 'next-intl'
import FunnelChart from './FunnelChart'

interface ChannelMetrics {
    invested: number
    reach: number
    clicks: number
    conversions: number
    leadsEfectivos: number
    ventas: number
    ctr: number
    conversionRate: number
    costPerImpression: number
    costPerClick: number
    costPerConversion: number
    leadQualityRate: number
    costPerLead: number
    closeRate: number
    costPerSale: number
    leadsEfectivosEstimated?: boolean
    ventasEstimated?: boolean
}

interface FunnelCardProps {
    channelKey: 'google_ads' | 'meta' | 'seo' | 'totals'
    label: string
    icon: React.ReactNode
    data: ChannelMetrics
    color: string
    onConfigure?: () => void
    isTotals?: boolean
}

function formatNumber(n: number, locale: string = 'es-CO'): string {
    if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`
    if (n >= 1000) return `${(n / 1000).toFixed(1)}K`
    return n.toLocaleString(locale, { maximumFractionDigits: 0 })
}

function formatCurrency(n: number, locale: string = 'es-CO'): string {
    if (n === 0) return '$0'
    if (n >= 1000000) return `$${(n / 1000000).toFixed(1)}M`
    if (n >= 1000) return `$${(n / 1000).toFixed(1)}K`
    return `$${n.toLocaleString(locale, { maximumFractionDigits: 0 })}`
}

export default function FunnelCard({ channelKey, label, icon, data, color, isTotals }: FunnelCardProps) {
    const t = useTranslations('funnels')
    const locale = useLocale()
    // Calculate max for relative bar widths (reach is usually the largest)
    const maxVal = Math.max(data.reach, data.clicks, data.conversions, data.leadsEfectivos, data.ventas, 1)

    const isSeo = channelKey === 'seo'

    return (
        <div className={`brand-surface rounded-[2rem] p-5 shadow-sm backdrop-blur-xl transition-all duration-500 flex flex-col h-full ${isTotals ? 'ring-1 ring-primary/20' : ''}`}>
            {/* Header */}
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2.5">
                    <div
                        className="p-2 rounded-xl shadow-inner"
                        style={{ backgroundColor: `${color}15`, color }}
                    >
                        {icon}
                    </div>
                    <div>
                        <h4 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider">{label}</h4>
                    </div>
                </div>
            </div>

            {/* Summary Metrics (Invested, ROI, etc) */}
            <div className="grid grid-cols-2 gap-2 mb-2 px-2">
                <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-2 text-center">
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">{t('totals.invested')}</span>
                    <span className="text-sm font-black text-slate-900 dark:text-white">{formatCurrency(data.invested, locale)}</span>
                </div>
                {!isSeo && (
                    <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-2 text-center">
                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">{t('costPerConv')}</span>
                        <span className="text-sm font-black text-slate-900 dark:text-white">{formatCurrency(data.costPerConversion, locale)}</span>
                    </div>
                )}
                {isSeo && (
                    <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-2 text-center">
                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">{t('steps.clicks')}</span>
                        <span className="text-sm font-black text-slate-900 dark:text-white">{formatNumber(data.clicks, locale)}</span>
                    </div>
                )}
            </div>

            {/* Funnel Chart */}
            <div className="flex-1 min-h-[460px] flex flex-col relative">
                <FunnelChart
                    maxVal={maxVal}
                    id={channelKey}
                    data={[
                        {
                            id: 'reach',
                            label: t('steps.reach'),
                            sublabel: isSeo ? t('steps.impressions') : t('steps.impressions'),
                            value: data.reach,
                            formattedValue: formatNumber(data.reach, locale),
                            color: color,
                            percentageOfTop: 100
                        },
                        {
                            id: 'clicks',
                            label: t('steps.clicks'),
                            sublabel: t('steps.visits'),
                            value: data.clicks,
                            formattedValue: formatNumber(data.clicks, locale),
                            color: color,
                            percentageOfTop: data.reach > 0 ? Number(((data.clicks / data.reach) * 100).toFixed(1)) : 0
                        },
                        {
                            id: 'conversions',
                            label: t('steps.conversions'),
                            sublabel: t('steps.leads'),
                            value: data.conversions,
                            formattedValue: formatNumber(data.conversions, locale),
                            color: color,
                            percentageOfTop: data.clicks > 0 ? Number(((data.conversions / data.clicks) * 100).toFixed(1)) : 0
                        },
                        {
                            id: 'leads',
                            label: t('steps.effectiveLeads'),
                            sublabel: t('steps.qualified'),
                            value: data.leadsEfectivos,
                            formattedValue: formatNumber(data.leadsEfectivos, locale),
                            color: color,
                            percentageOfTop: data.conversions > 0 ? Number(((data.leadsEfectivos / data.conversions) * 100).toFixed(1)) : 0,
                            estimated: data.leadsEfectivosEstimated
                        },
                        {
                            id: 'sales',
                            label: t('steps.sales'),
                            sublabel: t('steps.closed'),
                            value: data.ventas,
                            formattedValue: formatNumber(data.ventas, locale),
                            color: color,
                            percentageOfTop: data.leadsEfectivos > 0 ? Number(((data.ventas / data.leadsEfectivos) * 100).toFixed(1)) : 0,
                            estimated: data.ventasEstimated
                        }
                    ]}
                />
            </div>
        </div>
    )
}
