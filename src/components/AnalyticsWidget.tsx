'use client'

import React, { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { BarChart3, TrendingUp, Users, MousePointerClick, Globe } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'

interface AnalyticsData {
    visitors: number
    conversions: number
    reach: number
    topChannel: string
}

interface AnalyticsWidgetProps {
    clientId?: string
}

export default function AnalyticsWidget({ clientId }: AnalyticsWidgetProps) {
    const [data, setData] = useState<AnalyticsData | null>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(false)

    useEffect(() => {
        if (!clientId) {
            setLoading(false)
            return
        }

        const fetchData = async () => {
            setLoading(true)
            setError(false)
            try {
                const res = await fetch(`/api/analytics/widget?clientId=${clientId}`)
                if (!res.ok) throw new Error(`Failed to fetch: ${res.status}`)
                const json = await res.json()
                setData(json)
            } catch {
                setError(true)
            } finally {
                setLoading(false)
            }
        }

        fetchData()
    }, [clientId])

    const formatNumber = (num: number) => {
        return new Intl.NumberFormat('es-CO', { notation: "compact", compactDisplay: "short" }).format(num)
    }

    if (error || (!loading && !data)) {
        return (
            <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.3 }}
                className="dashboard-card flex h-full min-h-[360px] flex-col items-center justify-center gap-4 p-6 text-center md:min-h-[380px] md:p-7"
            >
                {/* Icon */}
                <div
                    className="flex h-14 w-14 items-center justify-center rounded-2xl"
                    style={{ backgroundColor: 'color-mix(in srgb, var(--brand-primary) 12%, white)' }}
                >
                    <BarChart3 size={26} style={{ color: 'var(--brand-primary)' }} />
                </div>

                {/* Text */}
                <div>
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">
                        Estamos preparando tu analítica
                    </p>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500 leading-relaxed max-w-[160px] mx-auto">
                        En los próximos días tendrás aquí tus métricas de tráfico y rendimiento.
                    </p>
                </div>

                {/* Decorative dots */}
                <div className="flex gap-1.5 mt-1">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full" style={{ backgroundColor: 'var(--brand-primary)' }} />
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full [animation-delay:0.2s]" style={{ backgroundColor: 'var(--brand-secondary)' }} />
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full [animation-delay:0.4s]" style={{ backgroundColor: 'var(--brand-tertiary)' }} />
                </div>
            </motion.div>
        )
    }

    return (
        <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.3 }}
            className="dashboard-card group flex h-full min-h-[360px] flex-col justify-between p-6 md:min-h-[380px] md:p-7"
        >
            {/* Header */}
            <div className="mb-5 flex items-center gap-3 text-[10px] font-bold uppercase tracking-widest text-zinc-500 dark:text-slate-400">
                <div
                    className="rounded-xl p-2"
                    style={{
                        backgroundColor: 'color-mix(in srgb, var(--brand-primary) 16%, white)',
                        color: 'var(--brand-primary)',
                    }}
                >
                    <TrendingUp size={16} />
                </div>
                <span>Resumen Mensual</span>
            </div>

            {/* Metrics Grid */}
            <div className="grid flex-1 content-center grid-cols-2 gap-3">

                {/* Visitors */}
                <div className="dashboard-muted-surface flex flex-col rounded-2xl p-3">
                    <div className="flex items-center gap-1.5 mb-1 text-slate-400">
                        <Users size={12} />
                        <span className="text-[10px] uppercase tracking-wider">Visitantes</span>
                    </div>
                    {loading ? (
                        <Skeleton className="h-7 w-16 rounded-md" />
                    ) : (
                        <div className="flex items-baseline gap-1">
                            <span className="text-2xl font-black text-slate-800 dark:text-slate-100 tracking-tight">
                                {formatNumber(data?.visitors || 0)}
                            </span>
                        </div>
                    )}
                </div>

                {/* Conversions */}
                <div className="dashboard-muted-surface flex flex-col rounded-2xl p-3">
                    <div className="flex items-center gap-1.5 mb-1 text-slate-400">
                        <MousePointerClick size={12} />
                        <span className="text-[10px] uppercase tracking-wider">Eventos Clave</span>
                    </div>
                    {loading ? (
                        <Skeleton className="h-7 w-16 rounded-md" />
                    ) : (
                        <div className="flex items-baseline gap-1">
                            <span className="text-2xl font-black tracking-tight" style={{ color: 'var(--brand-primary)' }}>
                                {formatNumber(data?.conversions || 0)}
                            </span>
                        </div>
                    )}
                </div>

                {/* Reach */}
                <div className="dashboard-muted-surface flex flex-col rounded-2xl p-3">
                    <div className="flex items-center gap-1.5 mb-1 text-slate-400">
                        <Globe size={12} />
                        <span className="text-[10px] uppercase tracking-wider">Alcance Total</span>
                    </div>
                    {loading ? (
                        <Skeleton className="h-7 w-16 rounded-md" />
                    ) : (
                        <div className="flex items-baseline gap-1">
                            <span className="text-2xl font-black text-slate-800 dark:text-slate-100 tracking-tight">
                                {formatNumber(data?.reach || 0)}
                            </span>
                        </div>
                    )}
                </div>

                {/* Top Channel */}
                <div className="dashboard-muted-surface flex flex-col rounded-2xl p-3">
                    <div className="flex items-center gap-1.5 mb-1 text-slate-400">
                        <BarChart3 size={12} />
                        <span className="text-[10px] uppercase tracking-wider">Canal Top</span>
                    </div>
                    {loading ? (
                        <Skeleton className="h-7 w-20 rounded-md" />
                    ) : (
                        <div className="flex items-center gap-1">
                            <span className="text-sm font-bold text-slate-700 dark:text-slate-200 truncate w-full" title={data?.topChannel}>
                                {data?.topChannel || '-'}
                            </span>
                        </div>
                    )}
                </div>

            </div>

            {/* Decorative Background Graph */}
            <div className="absolute -bottom-6 -right-6 w-32 h-32 opacity-[0.03] dark:opacity-[0.05] pointer-events-none text-slate-900 dark:text-white">
                <svg viewBox="0 0 24 24" fill="currentColor" className="w-full h-full">
                    <path d="M3 3v18h18v-2H5V3H3zm4 14h2v-7H7v7zm4 0h2v-10h-2v10zm4 0h2v-4h-2v4z" />
                </svg>
            </div>

        </motion.div>
    )
}
