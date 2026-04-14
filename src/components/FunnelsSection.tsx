'use client'

import React, { useEffect, useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useTranslations, useLocale } from 'next-intl'
import { ChevronLeft, ChevronRight, Search, BarChart3, Globe, TrendingUp, Sigma, Loader2, Users, Info, ExternalLink, Youtube, X } from 'lucide-react'
import FunnelCard from './FunnelCard'
import FunnelConfigModal from './FunnelConfigModal'
import { cn } from '@/lib/utils'

// Constants extracted to avoid re-renders or legacy definitions

const CHANNEL_CONFIG = {
    googleAds: {
        key: 'google_ads' as const,
        color: '#EA4335',
        icon: <Search size={16} />,
    },
    meta: {
        key: 'meta' as const,
        color: '#0668E1',
        icon: <BarChart3 size={16} />,
    },
    seo: {
        key: 'seo' as const,
        color: '#34A853',
        icon: <Globe size={16} />,
    },
    totals: {
        key: 'totals' as const,
        color: '#6366F1',
        icon: <Sigma size={16} />,
    }
}

interface ClientOption {
    id: string
    name: string
}

interface FunnelsData {
    channels: {
        googleAds: any
        meta: any
        seo: any
    }
    totals: any
    roi: {
        ticketPromedio: number
        recurrencia: number
        duracionCliente: number
        ltv: number
        ingresosNuevos: number
        immediateRevenue: number
        adSpend: number
        agencyFee: number
        totalInvestment: number
        roi: number
        roas: number
    }
    benchmarks?: {
        leadEffectiveRate: number
        closeRate: number
        sourceSummary?: string
    } | null
}

function formatCurrency(n: number, locale: string = 'es-CO'): string {
    if (n === 0) return '$0'
    if (n >= 1000000) return `$${(n / 1000000).toFixed(1)}M`
    if (n >= 1000) return `$${(n / 1000).toFixed(1)}K`
    return `$${n.toLocaleString(locale, { maximumFractionDigits: 0 })}`
}

function formatFullCurrency(n: number, locale: string = 'es-CO'): string {
    return `$${Math.round(n).toLocaleString(locale)}`
}

function fmtNum(n: number, locale: string = 'es-CO'): string {
    if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`
    if (n >= 1000) return `${(n / 1000).toFixed(1)}K`
    return n.toLocaleString(locale, { maximumFractionDigits: 0 })
}

export default function FunnelsSection({ clientId: defaultClientId }: { clientId?: string }) {
    const t = useTranslations('funnels')
    const locale = useLocale()
    const now = new Date()
    const [year, setYear] = useState(now.getFullYear())
    const [month, setMonth] = useState(now.getMonth() + 1)

    // For boundaries
    const currentMonth = now.getMonth() + 1
    const [data, setData] = useState<FunnelsData | null>(null)
    const [loading, setLoading] = useState(true)
    const [manualData, setManualData] = useState<any[]>([])
    const [contractedServices, setContractedServices] = useState<string[]>([])

    // Admin client selector
    const [isAdmin, setIsAdmin] = useState(false)
    const [selectedClientId, setSelectedClientId] = useState<string>(defaultClientId || '')
    const [loadingClients, setLoadingClients] = useState(true)

    // Info Tooltips
    const [infoOpen, setInfoOpen] = useState<'roi' | 'roas' | null>(null)

    // Modal state
    const [modalOpen, setModalOpen] = useState(false)
    const [modalChannel, setModalChannel] = useState<'google_ads' | 'meta' | 'seo'>('google_ads')

    // Active clientId to use for API calls
    const activeClientId = selectedClientId || defaultClientId || ''

    // Init: detect role and load clients for admins
    useEffect(() => {
        async function init() {
            try {
                const res = await fetch('/api/auth/me')
                const meData = await res.json()
                const user = meData?.user

                if (!user) {
                    setLoadingClients(false)
                    return
                }

                const role = user.role?.toLowerCase()
                const adminRole = ['administrador', 'admin', 'super_admin'].includes(role)
                const agentRole = role === 'agente'
                const traffickerRole = role === 'trafficker' || (user.internalRoles || []).includes('TRAFFICKER')
                const plannerRole = role === 'planner' || (user.internalRoles || []).includes('PLANNER')

                setIsAdmin(adminRole || agentRole || traffickerRole || plannerRole)

                if (!adminRole && !agentRole && !traffickerRole && !plannerRole) {
                    // Client user: use their own ID
                    const cid = user.client_id || user.companyId || user.company_id
                    if (cid) setSelectedClientId(cid)
                }
            } catch (e) {
                console.error('[FunnelsSection] init error:', e)
            } finally {
                setLoadingClients(false)
            }
        }
        init()
    }, [])

    const fetchData = useCallback(async () => {
        if (!activeClientId) {
            setLoading(false)
            return
        }
        setLoading(true)

        // Use separate try-catch for each part to ensure resilience
        const fetchBaseData = async () => {
            try {
                const res = await fetch(`/api/funnels/data?clientId=${activeClientId}&year=${year}&month=${month}`)
                const json = await res.json()
                if (json.success) setData(json)
            } catch (e) {
                console.error('[FunnelsSection] data fetch error:', e)
            }
        }

        const fetchManualData = async () => {
            try {
                const res = await fetch(`/api/funnels/manual?clientId=${activeClientId}&year=${year}&month=${month}`)
                const json = await res.json()
                if (json.success) setManualData(json.data || [])
            } catch (e) {
                console.error('[FunnelsSection] manual fetch error:', e)
            }
        }

        const fetchServices = async () => {
            try {
                const res = await fetch(`/api/admin/clients/${activeClientId}/contracted-services`)
                const json = await res.json()
                if (json.success || json.services) {
                    const services = json.services || []
                    setContractedServices(services)
                    console.log(`[FunnelsSection] Detected services for ${activeClientId}:`, services)
                }
            } catch (e) {
                console.error('[FunnelsSection] services fetch error:', e)
            }
        }

        try {
            await Promise.all([fetchBaseData(), fetchManualData(), fetchServices()])
        } finally {
            setLoading(false)
        }
    }, [activeClientId, year, month])

    useEffect(() => {
        if (defaultClientId) {
            setSelectedClientId(defaultClientId)
        }
    }, [defaultClientId])

    useEffect(() => {
        fetchData()
    }, [fetchData])

    const canGoPrev = month > 1
    const canGoNext = month < currentMonth
    const prevMonth = () => {
        if (canGoPrev) setMonth(m => m - 1)
    }

    const nextMonth = () => {
        if (canGoNext) setMonth(m => m + 1)
    }

    const openConfig = (channel: 'google_ads' | 'meta' | 'seo') => {
        setModalChannel(channel)
        setModalOpen(true)
    }

    const getManualForChannel = (channel: string) => {
        return manualData.find(d => d.channel === channel) || {}
    }

    const emptyChannel = {
        invested: 0, reach: 0, clicks: 0, conversions: 0,
        leadsEfectivos: 0, ventas: 0,
        ctr: 0, conversionRate: 0, costPerImpression: 0, costPerClick: 0,
        costPerConversion: 0, leadQualityRate: 0, costPerLead: 0, closeRate: 0, costPerSale: 0
    }

    const hasGoogleAds = contractedServices.some(s => {
        const up = s.toUpperCase();
        return up.includes('GOOGLE ADS') || up.includes('GOOGLE SEARCH') || up.includes('GOOGLE PERFORMANCE') || up.includes('GOOGLE DISPLAY') || up.includes('GOOGLE YOUTUBE') || up.includes('GOOGLE SHOPPING') || up.includes('GOOGLE');
    })
    const hasMeta = contractedServices.some(s => {
        const up = s.toUpperCase();
        return up.includes('META ADS') || up.includes('META (DISPONIBLE)') || up.includes('SOCIAL ADS') || up.includes('FACEBOOK ADS') || up.includes('INSTAGRAM ADS') || up.includes('META') || up.includes('FACEBOOK') || up.includes('INSTAGRAM');
    })
    const hasSeo = contractedServices.some(s => {
        const up = s.toUpperCase();
        return up.includes('SEO') || up.includes('SEARCH ENGINE OPTIMIZATION');
    })
    const hasAnyFunnel = hasGoogleAds || hasMeta || hasSeo
    const activeChannelsCount = [hasGoogleAds, hasMeta, hasSeo].filter(Boolean).length

    if (!loading && activeClientId && !hasAnyFunnel && !isAdmin) {
        return null
    }

    // Admins should see the section if they have selected a client, 
    // but we can still filter the specific cards below.
    if (!loading && activeClientId && !hasAnyFunnel && isAdmin && selectedClientId) {
        // If admin has selected a client but they have no funnels, maybe show a message or null
        // However, the user said "si el cliente tiene contratado... sino no".
        // Let's stick to hiding it if no funnels are contracted even for admins looking at a client.
        return null
    }

    return (
        <div className="space-y-6">
            {/* Section Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 px-2">
                <div className="flex items-center gap-4">
                    <h2 className="text-xs font-black text-slate-400 uppercase tracking-[0.3em] font-mono">
                        {t('title')}
                    </h2>
                    <div className="h-px bg-slate-200/50 w-16"></div>
                </div>

                <div className="flex items-center gap-3">
                    {/* Month Selector */}
                    <div className="flex items-center gap-1 backdrop-blur-xl rounded-2xl px-1 py-1 shadow-sm border transition-colors bg-blue-100/90 dark:bg-blue-900/20 border-blue-200/80 dark:border-blue-700/50">
                        <button
                            onClick={prevMonth}
                            disabled={!canGoPrev}
                            className={`p-1.5 rounded-xl transition-colors ${canGoPrev ? 'hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer' : 'opacity-30 cursor-not-allowed'}`}
                        >
                            <ChevronLeft size={14} className="text-slate-700 dark:text-slate-200" />
                        </button>
                        <span className="text-xs font-black min-w-[120px] text-center tracking-wide inline-flex items-center justify-center gap-1">
                            <span className="text-slate-900 dark:text-slate-100">
                                {t(`months.${month}`)}
                            </span>
                            <span className="text-slate-900 dark:text-slate-100">{year}</span>
                        </span>
                        <button
                            onClick={nextMonth}
                            disabled={!canGoNext}
                            className={`p-1.5 rounded-xl transition-colors ${canGoNext ? 'hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer' : 'opacity-30 cursor-not-allowed'}`}
                        >
                            <ChevronRight size={14} className="text-slate-700 dark:text-slate-200" />
                        </button>
                    </div>
                </div>
            </div>

            {/* No client selected message for admins */}
            {isAdmin && !selectedClientId && !loadingClients && (
                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-white/70 dark:bg-slate-900/50 backdrop-blur-xl border border-dashed border-slate-300/60 dark:border-slate-700/60 rounded-[2rem] p-12 text-center"
                >
                    <Users size={40} className="mx-auto text-slate-300 dark:text-slate-600 mb-4" />
                    <p className="text-sm font-bold text-slate-400">
                        {t('selectClient')}
                    </p>
                </motion.div>
            )}

            {/* Loading State */}
            {loading && activeClientId && (
                <div className="flex items-center justify-center py-20">
                    <Loader2 size={32} className="animate-spin text-blue-500" />
                </div>
            )}


            {/* ROI Panel */}
            {!loading && activeClientId && data?.roi && (
                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: 0.2 }}
                    className="bg-white/70 dark:bg-slate-900/50 backdrop-blur-xl border border-slate-200/60 dark:border-slate-800/60 rounded-[2rem] p-6 shadow-sm"
                >
                    <div className="flex items-center gap-3 mb-5">
                        <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-900/30 text-amber-600 shadow-inner">
                            <TrendingUp size={16} />
                        </div>
                        <h3 className="text-xs font-black text-slate-400 uppercase tracking-[0.2em]">{t('roi.title')}</h3>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                        <div className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl p-4 text-center group transition-all hover:bg-slate-100 dark:hover:bg-slate-800">
                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block mb-1">{t('roi.ltv')}</span>
                            <span className="text-lg font-black text-emerald-600">{formatCurrency(data.roi.ltv)}</span>
                        </div>
                        <div className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl p-4 text-center">
                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block mb-1">{t('roi.newRevenue')}</span>
                            <span className="text-lg font-black text-blue-600">{formatCurrency(data.roi.ingresosNuevos)}</span>
                        </div>
                        <div className={`rounded-2xl p-4 text-center relative group ${data.roi.roi > 0 ? 'bg-emerald-50 dark:bg-emerald-900/20' : 'bg-red-50 dark:bg-red-900/20'}`}>
                            <div className="flex items-center justify-center gap-1 mb-1">
                                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block">{t('roi.roiTotal')}</span>
                                <button onClick={() => setInfoOpen('roi')} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors">
                                    <Info size={10} />
                                </button>
                            </div>
                            <span className={`text-xl font-black ${data.roi.roi > 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                                {data.roi.roi.toFixed(0)}%
                            </span>
                        </div>
                        <div className={`rounded-2xl p-4 text-center relative group ${data.roi.roas > 1 ? 'bg-emerald-50 dark:bg-emerald-900/20' : 'bg-red-50 dark:bg-red-900/20'}`}>
                            <div className="flex items-center justify-center gap-1 mb-1">
                                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block">{t('roi.roasAds')}</span>
                                <button onClick={() => setInfoOpen('roas')} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors">
                                    <Info size={10} />
                                </button>
                            </div>
                            <span className={`text-xl font-black ${data.roi.roas > 1 ? 'text-emerald-600' : 'text-red-500'}`}>
                                {data.roi.roas.toFixed(1)}x
                            </span>
                        </div>
                    </div>
                </motion.div>
            )}

            {/* TOTALS — Full Width Summary - Only show if more than 1 channel active */}
            {!loading && activeClientId && data?.totals && activeChannelsCount > 1 && (
                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: 0.15 }}
                    className="bg-gradient-to-r from-indigo-50/80 via-white/70 to-purple-50/80 dark:from-indigo-950/30 dark:via-slate-900/50 dark:to-purple-950/30 backdrop-blur-xl border border-indigo-200/40 dark:border-indigo-800/40 rounded-[2rem] p-6 shadow-sm"
                >
                    <div className="flex items-center gap-3 mb-5">
                        <div className="p-2 rounded-xl bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 shadow-inner">
                            <Sigma size={16} />
                        </div>
                        <h3 className="text-xs font-black text-slate-500 uppercase tracking-[0.2em]">{t('totals.title')}</h3>
                    </div>

                    {(() => {
                        const totalsData = data.totals
                        const steps = [
                            { label: t('totals.invested'), value: formatCurrency(totalsData.invested, locale), sub: '' },
                            { label: t('totals.reach'), value: fmtNum(totalsData.reach, locale), sub: `${t('totals.cost')}: ${formatCurrency(totalsData.costPerImpression, locale)}`, between: `${t('totals.ctrLabel')}: ${(totalsData.ctr * 100).toFixed(1)}%` },
                            { label: t('totals.clicks'), value: fmtNum(totalsData.clicks, locale), sub: `${t('totals.cost')}: ${formatCurrency(totalsData.costPerClick, locale)}`, between: `${t('totals.convRate')}: ${(totalsData.conversionRate * 100).toFixed(1)}%` },
                            { label: t('totals.conversions'), value: fmtNum(totalsData.conversions, locale), sub: `${t('totals.cost')}: ${formatCurrency(totalsData.costPerConversion, locale)}`, between: `${t('totals.qualityRate')}: ${(totalsData.leadQualityRate * 100).toFixed(1)}%` },
                            { label: t('totals.effectiveLeads'), value: fmtNum(totalsData.leadsEfectivos, locale), sub: `${t('totals.cost')}: ${formatCurrency(totalsData.costPerLead, locale)}`, between: `${t('totals.closeRate')}: ${(totalsData.closeRate * 100).toFixed(1)}%` },
                            { label: t('totals.sales'), value: fmtNum(totalsData.ventas, locale), sub: `${t('totals.cost')}: ${formatCurrency(totalsData.costPerSale, locale)}`, between: '' },
                        ]
                        const maxVal = Math.max(totalsData.reach, totalsData.clicks, totalsData.conversions, totalsData.leadsEfectivos, totalsData.ventas, 1)
                        return (
                            <>
                                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                                    {steps.map((step, i) => (
                                        <div key={i} className="relative">
                                            {step.between && (
                                                <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-10">
                                                    <span className="text-[8px] font-bold text-indigo-500 bg-indigo-50 dark:bg-indigo-900/40 dark:text-indigo-300 px-2 py-0.5 rounded-full border border-indigo-200/50 dark:border-indigo-700/50 whitespace-nowrap">
                                                        {step.between}
                                                    </span>
                                                </div>
                                            )}
                                            <div className="bg-white/80 dark:bg-slate-800/60 rounded-2xl p-4 text-center border border-slate-200/30 dark:border-slate-700/30 h-full flex flex-col justify-between">
                                                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block mb-2">{step.label}</span>
                                                <span className="text-xl font-black text-slate-900 dark:text-white block">{step.value}</span>
                                                {i > 0 && (
                                                    <div className="h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden mt-2">
                                                        <div
                                                            className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-700"
                                                            style={{ width: `${Math.max((([totalsData.reach, totalsData.clicks, totalsData.conversions, totalsData.leadsEfectivos, totalsData.ventas][i - 1] || 0) / maxVal) * 100, 2)}%` }}
                                                        />
                                                    </div>
                                                )}
                                                {step.sub && (
                                                    <span className="text-[9px] text-slate-400 font-medium mt-1 block">{step.sub}</span>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                {data.benchmarks && (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6 pt-6 border-t border-indigo-200/40">
                                        {/* Lead Quality Comparison */}
                                        <div className="bg-white/50 dark:bg-slate-800/40 rounded-2xl p-4 border border-indigo-100/50 dark:border-indigo-900/50 flex items-center justify-between gap-4">
                                            <div className="flex-1">
                                                <div className="flex items-center gap-2 mb-1">
                                                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('totals.vsMarket', { label: t('totals.effectiveLeads') })}</span>
                                                    <div className={`px-1.5 py-0.5 rounded text-[8px] font-bold uppercase ${totalsData.leadQualityRate >= data.benchmarks.leadEffectiveRate ? 'bg-emerald-100 text-emerald-600' : 'bg-amber-100 text-amber-600'}`}>
                                                        {totalsData.leadQualityRate >= data.benchmarks.leadEffectiveRate ? t('totals.aboveAverage') : t('totals.belowAverage')}
                                                    </div>
                                                </div>
                                                <div className="flex items-baseline gap-2">
                                                    <span className="text-xl font-black text-slate-900 dark:text-white">{(totalsData.leadQualityRate * 100).toFixed(1)}%</span>
                                                    <span className="text-[10px] text-slate-400 font-medium whitespace-nowrap">vs {(data.benchmarks.leadEffectiveRate * 100).toFixed(1)}% {t('totals.market')}</span>
                                                </div>
                                                <p className="text-[9px] text-slate-400 mt-1 leading-tight italic line-clamp-1">{data.benchmarks.sourceSummary}</p>
                                            </div>
                                            <div className={`p-3 rounded-2xl flex items-center justify-center ${totalsData.leadQualityRate >= data.benchmarks.leadEffectiveRate ? 'bg-emerald-500/10 text-emerald-500' : 'bg-amber-500/10 text-amber-500'}`}>
                                                <TrendingUp size={20} className={totalsData.leadQualityRate >= data.benchmarks.leadEffectiveRate ? '' : 'rotate-180'} />
                                            </div>
                                        </div>

                                        {/* Sales Comparison */}
                                        <div className="bg-white/50 dark:bg-slate-800/40 rounded-2xl p-4 border border-indigo-100/50 dark:border-indigo-900/50 flex items-center justify-between gap-4">
                                            <div className="flex-1">
                                                <div className="flex items-center gap-2 mb-1">
                                                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('totals.vsMarket', { label: t('totals.sales') })}</span>
                                                    <div className={`px-1.5 py-0.5 rounded text-[8px] font-bold uppercase ${totalsData.closeRate >= data.benchmarks.closeRate ? 'bg-emerald-100 text-emerald-600' : 'bg-amber-100 text-amber-600'}`}>
                                                        {totalsData.closeRate >= data.benchmarks.closeRate ? t('totals.aboveAverage') : t('totals.belowAverage')}
                                                    </div>
                                                </div>
                                                <div className="flex items-baseline gap-2">
                                                    <span className="text-xl font-black text-slate-900 dark:text-white">{(totalsData.closeRate * 100).toFixed(1)}%</span>
                                                    <span className="text-[11px] text-slate-400 font-medium whitespace-nowrap">vs {(data.benchmarks.closeRate * 100).toFixed(1)}% {t('totals.market')}</span>
                                                </div>
                                                <p className="text-[9px] text-slate-400 mt-1 leading-tight italic line-clamp-1">{data.benchmarks.sourceSummary}</p>
                                            </div>
                                            <div className={`p-3 rounded-2xl flex items-center justify-center ${totalsData.closeRate >= data.benchmarks.closeRate ? 'bg-emerald-500/10 text-emerald-500' : 'bg-amber-500/10 text-amber-500'}`}>
                                                <TrendingUp size={20} className={totalsData.closeRate >= data.benchmarks.closeRate ? '' : 'rotate-180'} />
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </>
                        )
                    })()}
                </motion.div>
            )}

            {/* Funnels Grid — 3 Channels */}
            {!loading && activeClientId && (
                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4 }}
                    className={cn(
                        "grid w-full gap-6",
                        activeChannelsCount === 1 ? "grid-cols-1 max-w-2xl mx-auto" :
                            activeChannelsCount === 2 ? "grid-cols-1 md:grid-cols-2" :
                                "grid-cols-1 md:grid-cols-2 xl:grid-cols-3"
                    )}
                >
                    {hasGoogleAds && (
                        <FunnelCard
                            channelKey="google_ads"
                            label={t('channels.googleAds')}
                            icon={CHANNEL_CONFIG.googleAds.icon}
                            data={data?.channels?.googleAds || emptyChannel}
                            color={CHANNEL_CONFIG.googleAds.color}
                            onConfigure={() => openConfig('google_ads')}
                        />
                    )}

                    {hasMeta && (
                        <FunnelCard
                            channelKey="meta"
                            label={t('channels.meta')}
                            icon={CHANNEL_CONFIG.meta.icon}
                            data={data?.channels?.meta || emptyChannel}
                            color={CHANNEL_CONFIG.meta.color}
                            onConfigure={() => openConfig('meta')}
                        />
                    )}

                    {hasSeo && (
                        <FunnelCard
                            channelKey="seo"
                            label={t('channels.seo')}
                            icon={CHANNEL_CONFIG.seo.icon}
                            data={data?.channels?.seo || emptyChannel}
                            color={CHANNEL_CONFIG.seo.color}
                            onConfigure={() => openConfig('seo')}
                        />
                    )}
                </motion.div>
            )}

            {/* Info Modals */}
            <AnimatePresence>
                {infoOpen && (
                    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="absolute inset-0 bg-slate-900/40 backdrop-blur-md"
                            onClick={() => setInfoOpen(null)}
                        />
                        <motion.div
                            initial={{ opacity: 0, scale: 0.9, y: 20 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.9, y: 20 }}
                            className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-2xl border border-slate-200/50 dark:border-slate-800/50 overflow-hidden"
                        >
                            <div className="p-8">
                                <div className="flex items-center justify-between mb-6">
                                    <div className="flex items-center gap-3">
                                        <div className={`p-3 rounded-2xl ${infoOpen === 'roi' ? 'bg-emerald-100 text-emerald-600' : 'bg-blue-100 text-blue-600'}`}>
                                            {infoOpen === 'roi' ? <TrendingUp size={24} /> : <BarChart3 size={24} />}
                                        </div>
                                        <h3 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight">
                                            {t('roi.whatIs', { type: infoOpen?.toUpperCase() })}
                                        </h3>
                                    </div>
                                    <button
                                        onClick={() => setInfoOpen(null)}
                                        className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-all hover:bg-slate-50 dark:hover:bg-slate-800"
                                    >
                                        <X size={18} />
                                    </button>
                                </div>

                                <div className="space-y-6">
                                    <div className="bg-slate-50 dark:bg-slate-800/50 rounded-3xl p-6 border border-slate-100 dark:border-slate-800">
                                        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed font-medium">
                                            {infoOpen === 'roi' ? t('roi.roiDesc') : t('roi.roasDesc')}
                                        </p>
                                    </div>

                                    {infoOpen === 'roi' && (
                                        <div className="space-y-4">
                                            <div className="flex items-center gap-2 mb-2">
                                                <Youtube className="text-red-500" size={16} />
                                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">{t('roi.videoExplainer')}</span>
                                            </div>
                                            <a
                                                href="https://youtu.be/Md6uzruUGLI"
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="group relative block aspect-video w-full rounded-[2rem] overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                                            >
                                                <div className="absolute inset-0 bg-black/40 group-hover:bg-black/20 transition-all flex items-center justify-center">
                                                    <div className="w-16 h-16 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center text-white group-hover:scale-110 transition-transform">
                                                        <Youtube size={32} />
                                                    </div>
                                                </div>
                                                <img
                                                    src="https://img.youtube.com/vi/Md6uzruUGLI/maxresdefault.jpg"
                                                    alt="ROI Explainer Video"
                                                    className="w-full h-full object-cover"
                                                />
                                                <div className="absolute bottom-4 left-4 right-4 bg-white/10 backdrop-blur-md p-3 rounded-2xl border border-white/20">
                                                    <div className="flex items-center justify-between">
                                                        <span className="text-[10px] font-bold text-white uppercase tracking-wider">{t('roi.watchOnYoutube')}</span>
                                                        <ExternalLink size={12} className="text-white" />
                                                    </div>
                                                </div>
                                            </a>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Config Modal */}
            <FunnelConfigModal
                isOpen={modalOpen}
                onClose={() => setModalOpen(false)}
                channel={modalChannel}
                channelLabel={
                    modalChannel === 'google_ads' ? t('channels.googleAds') :
                        modalChannel === 'meta' ? t('channels.meta') : t('channels.seo')
                }
                clientId={activeClientId}
                year={year}
                month={month}
                existingData={getManualForChannel(modalChannel)}
                onSaved={fetchData}
            />
        </div>
    )
}
