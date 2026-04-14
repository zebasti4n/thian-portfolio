'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { useLocale } from 'next-intl'
import { motion } from 'framer-motion'
import { BarChart3, ChevronRight, Target, TrendingUp } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

interface DailySnapshot {
  date: string
  value: number
}

interface MetricItem {
  id: string
  metric: string
  kpi_class: string
  data_type: string
  impact: string
  source: string
  coeficient: number
  target_value: number | null
  actual_value: number | null
  peso_especifico: number
  is_automated: boolean
  automation_source: string | null
  component_kpi_id: string
  daily_snapshots: DailySnapshot[]
  prev_month_actual: number | null
  prev_month_snapshots: DailySnapshot[]
}

interface MonthData {
  month: number
  month_name: string
  year: number
  kpi: number
  total_coeficient: number
  metrics: MetricItem[]
}

interface KPIResponse {
  success: boolean
  months: MonthData[]
}

function formatValue(value: number | null | undefined, dataType?: string): string {
  if (value === null || value === undefined) return '—'
  if (dataType?.toUpperCase() === 'PORCENTUAL') return `${(value * 100).toFixed(1)}%`
  if (dataType?.toUpperCase() === 'MONTO $') return `$${value.toLocaleString()}`
  return value.toLocaleString(undefined, { maximumFractionDigits: 2 })
}

function formatPercent(value: number): string {
  return `${(value * 100).toFixed(1)}%`
}

export default function KpiCurrentMonthWidget({ clientId }: { clientId?: string }) {
  const locale = useLocale()
  const [data, setData] = useState<KPIResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    if (!clientId) {
      setData(null)
      setLoading(false)
      return
    }

    const fetchData = async () => {
      setLoading(true)
      setError(false)
      try {
        const res = await fetch(`/api/kpis?client_id=${encodeURIComponent(clientId)}`)
        if (!res.ok) throw new Error(`Failed to fetch KPIs: ${res.status}`)
        const json = await res.json()
        setData(json)
      } catch (err) {
        console.error('Error loading KPI section:', err)
        setError(true)
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [clientId])

  const currentMonth = useMemo(() => {
    const months = data?.months || []
    if (months.length === 0) return null

    const now = new Date()
    const matchCurrent = months.find((month) => month.month === (now.getMonth() + 1) && month.year === now.getFullYear())
    if (matchCurrent) return matchCurrent

    const withMetrics = months.find((month) => month.metrics.length > 0)
    return withMetrics || months[0]
  }, [data])

  if (!clientId) return null

  if (loading) {
    return (
      <div className="dashboard-card p-6 md:p-7">
        <div className="flex items-center gap-3 mb-5">
          <div
            className="rounded-xl p-2"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--brand-primary) 12%, white)',
              color: 'var(--brand-primary)',
            }}
          >
            <TrendingUp size={16} />
          </div>
          <Skeleton className="h-4 w-56" />
        </div>
        <Skeleton className="h-16 w-full mb-4" />
        <Skeleton className="h-10 w-full mb-3" />
        <Skeleton className="h-40 w-full" />
      </div>
    )
  }

  if (error || !currentMonth || currentMonth.metrics.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.35 }}
        className="dashboard-card flex flex-col items-center justify-center gap-4 p-8 text-center"
      >
        <div
          className="flex h-14 w-14 items-center justify-center rounded-2xl"
          style={{ backgroundColor: 'color-mix(in srgb, var(--brand-primary) 12%, white)' }}
        >
          <BarChart3 size={26} style={{ color: 'var(--brand-primary)' }} />
        </div>
        <div>
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">
            Aun no hay KPIs del mes actual
          </p>
          <p className="text-[11px] text-slate-400 dark:text-slate-500 leading-relaxed max-w-[240px] mx-auto">
            Cuando esta empresa tenga metricas configuradas, la sesion aparecera aqui.
          </p>
        </div>
      </motion.div>
    )
  }

  const monthDate = new Date(currentMonth.year, currentMonth.month - 1, 1)
  const monthLabel = monthDate.toLocaleDateString(locale, { month: 'short' }).replace('.', '').toUpperCase()

  return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.35 }}
      className="dashboard-card group p-6 md:p-7"
    >
      <div
        className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full blur-3xl"
        style={{ backgroundColor: 'color-mix(in srgb, var(--brand-primary) 10%, white)' }}
      />

      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 mb-5 relative z-10">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="rounded-xl p-2 shadow-inner"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--brand-primary) 12%, white)',
              color: 'var(--brand-primary)',
            }}
          >
            <TrendingUp size={16} />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.25em]">KPIs</p>
            <p className="text-lg font-black text-slate-900 dark:text-slate-100 truncate">Sesion KPI del mes actual</p>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Atajo rapido con la misma informacion clave del mes para esta empresa.
            </p>
          </div>
        </div>
        <div className="dashboard-muted-surface rounded-2xl px-4 py-3 text-right">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">{monthLabel}</p>
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">{currentMonth.month_name} {currentMonth.year}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-5 relative z-10">
        <div className="dashboard-muted-surface rounded-2xl p-4">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-1">Metricas</p>
          <p className="text-2xl font-black text-slate-900 dark:text-white">{currentMonth.metrics.length}</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Coeficiente total: {formatPercent(currentMonth.total_coeficient)}
          </p>
        </div>
        <div
          className="dashboard-accent-surface rounded-2xl p-4"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--brand-primary) 10%, white)',
            borderColor: 'color-mix(in srgb, var(--brand-secondary) 14%, white)',
          }}
        >
          <p className="mb-1 text-[10px] font-black uppercase tracking-[0.2em]" style={{ color: 'var(--brand-primary)' }}>KPI</p>
          <p className={cn(
            "text-2xl font-black",
            currentMonth.kpi >= 0.8 ? "text-emerald-600 dark:text-emerald-400" :
              currentMonth.kpi >= 0.5 ? "text-amber-600 dark:text-amber-400" :
                "text-red-600 dark:text-red-400"
          )}>
            {formatPercent(currentMonth.kpi)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Resultado del mes actual</p>
        </div>
      </div>

      <div className="relative z-10 overflow-hidden rounded-[1.75rem] border border-slate-100 dark:border-slate-800">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 dark:bg-slate-900/70">
              <tr className="text-left">
                <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.18em] text-slate-400">#</th>
                <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.18em] text-slate-400">Metrica</th>
                <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.18em] text-slate-400">Coef.</th>
                <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.18em] text-slate-400">Tipo</th>
                <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.18em] text-slate-400">Meta</th>
                <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.18em] text-slate-400">Real</th>
                <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.18em] text-slate-400">Peso Esp.</th>
                <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.18em] text-slate-400">Fuente</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {currentMonth.metrics.map((metric, index) => (
                <tr key={metric.id} className="bg-white/80 dark:bg-slate-950/20">
                  <td className="px-4 py-3 text-slate-400 font-semibold">{index + 1}</td>
                  <td className="px-4 py-3">
                    <div className="font-bold text-slate-900 dark:text-white">{metric.metric}</div>
                    <div className="text-xs text-slate-400">{metric.kpi_class || 'KPI'}</div>
                  </td>
                  <td className="px-4 py-3 font-bold text-slate-700 dark:text-slate-200">{formatPercent(metric.coeficient)}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{metric.data_type || '—'}</td>
                  <td className="px-4 py-3 text-slate-700 dark:text-slate-200">{formatValue(metric.target_value, metric.data_type)}</td>
                  <td className="px-4 py-3 text-slate-900 dark:text-white font-bold">{formatValue(metric.actual_value, metric.data_type)}</td>
                  <td className="px-4 py-3 text-slate-700 dark:text-slate-200">{formatPercent(metric.peso_especifico)}</td>
                  <td className="px-4 py-3 text-slate-500 dark:text-slate-400">{metric.source || 'Sin fuente'}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-slate-50 dark:bg-slate-900/70">
              <tr>
                <td colSpan={2} className="px-4 py-3 font-black text-slate-900 dark:text-white">Total</td>
                <td className="px-4 py-3 font-black text-slate-900 dark:text-white">{formatPercent(currentMonth.total_coeficient)}</td>
                <td className="px-4 py-3" />
                <td className="px-4 py-3" />
                <td className="px-4 py-3" />
                <td className="px-4 py-3 font-black text-slate-900 dark:text-white">{formatPercent(currentMonth.kpi)}</td>
                <td className="px-4 py-3 text-slate-400">KPI del mes</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <Link
        href={`/${locale}/dashboard/kpis${clientId ? `?client_id=${encodeURIComponent(clientId)}` : ''}`}
        className="mt-5 inline-flex items-center justify-center gap-2 rounded-2xl bg-slate-900 text-white px-4 py-3 text-sm font-bold hover:bg-slate-800 transition-colors relative z-10"
      >
        <Target size={16} />
        Abrir modulo de KPIs
        <ChevronRight size={16} />
      </Link>
    </motion.div>
  )
}
