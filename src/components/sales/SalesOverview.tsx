'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell } from 'recharts'
import { TrendingUp, TrendingDown, ArrowRight, Users, UserCheck, Target, DollarSign, Loader2, RefreshCcw, Trophy, ThumbsDown, Percent } from 'lucide-react'
import { cn } from '@/lib/utils'

interface SalesOverviewProps {
  clientId: string
  isAdmin: boolean
}

interface KPIData {
  label: string
  value: number | string
  conversion: number | null
  delta: number
  deltaLabel: string
  color: string
  bgColor: string
  tooltip?: string
  salesValue?: number
}

interface ChartPoint {
  day: string
  leads: number
  leads_calificados: number
  oportunidades: number
  ventas: number
  prev_leads: number
  won: number
  lost: number
}

interface OutcomeSummary {
  won: number
  lost: number
  active: number
  totalValue: number
  avgValue: number
  closeRate: number
}

interface SourceData {
  channel: string
  count: number
}

const MONTHS = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre']

const CHANNEL_LABELS: Record<string, string> = {
  whatsapp: 'WhatsApp', messenger: 'Messenger', instagram: 'Instagram',
  manual: 'Manual', web_form: 'Formulario Web', meta_form: 'Meta Ads',
  unknown: 'Otros',
}

const CHANNEL_COLORS: Record<string, string> = {
  whatsapp: '#25D366', messenger: '#0084FF', instagram: '#E4405F',
  manual: '#6B7280', web_form: '#3B82F6', meta_form: '#1877F2',
  unknown: '#9CA3AF',
}

const PIE_COLORS = ['#22c55e', '#ef4444', '#e5e7eb']

function KPICard({
  label, value, conversion, delta, deltaLabel, color, bgColor, showArrow = true, tooltip, salesValue
}: KPIData & { showArrow?: boolean }) {
  const isPositive = delta >= 0
  const [showTooltip, setShowTooltip] = useState(false)

  return (
    <div
      className={cn('relative flex-1 min-w-[140px] rounded-xl border bg-white p-4 shadow-sm transition hover:shadow-md', bgColor)}
      onMouseEnter={() => setShowTooltip(true)}
      onMouseLeave={() => setShowTooltip(false)}
    >
      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">{label}</p>
      <p className={cn('text-3xl font-bold', color)}>{value}</p>
      {salesValue !== undefined && salesValue > 0 && (
        <p className="text-sm font-semibold text-green-600 mt-0.5">${salesValue.toLocaleString()}</p>
      )}
      <div className="flex items-center gap-1 mt-1">
        {isPositive
          ? <TrendingUp className="w-3.5 h-3.5 text-green-500" />
          : <TrendingDown className="w-3.5 h-3.5 text-red-500" />
        }
        <span className={cn('text-xs font-medium', isPositive ? 'text-green-600' : 'text-red-500')}>
          {isPositive ? '+' : ''}{delta.toFixed(1)}% ({deltaLabel})
        </span>
      </div>

      {/* Tooltip on hover */}
      {tooltip && showTooltip && (
        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 bg-gray-900 text-white text-[11px] px-3 py-1.5 rounded-lg whitespace-nowrap z-10 shadow-lg">
          {tooltip}
          <div className="absolute top-full left-1/2 -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-gray-900" />
        </div>
      )}

      {conversion !== null && showArrow && (
        <div className="absolute -right-6 top-1/2 -translate-y-1/2 z-10 flex flex-col items-center gap-0.5">
          <span className="bg-gray-900 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full leading-none">
            {conversion}%
          </span>
          <ArrowRight className="w-4 h-4 text-gray-700" />
        </div>
      )}
    </div>
  )
}

export default function SalesOverview({ clientId }: SalesOverviewProps) {
  const now = new Date()
  const [month, setMonth] = useState(now.getMonth())
  const [year, setYear] = useState(now.getFullYear())
  const [loading, setLoading] = useState(true)
  const [kpis, setKpis] = useState<KPIData[]>([])
  const [chartData, setChartData] = useState<ChartPoint[]>([])
  const [outcomeSummary, setOutcomeSummary] = useState<OutcomeSummary | null>(null)
  const [sources, setSources] = useState<SourceData[]>([])

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/sales/overview?client_id=${clientId}&month=${month + 1}&year=${year}`)
      if (!res.ok) throw new Error('Failed to fetch')
      const data = await res.json()
      setKpis(data.kpis || [])
      setChartData(data.chart || [])
      setOutcomeSummary(data.outcomeSummary || null)
      setSources(data.sources || [])
    } catch {
      // Mock data for UI development
      const daysInMonth = new Date(year, month + 1, 0).getDate()
      const mockChart: ChartPoint[] = Array.from({ length: daysInMonth }, (_, i) => ({
        day: String(i + 1).padStart(2, '0'),
        leads: Math.floor(Math.random() * 3) + (i > 5 ? Math.floor(i / 3) : 0),
        leads_calificados: Math.floor(Math.random() * 2) + (i > 8 ? Math.floor(i / 5) : 0),
        oportunidades: i > 10 ? Math.floor(Math.random() * 2) + Math.floor(i / 8) : 0,
        ventas: i > 15 ? Math.floor(Math.random() * 1) : 0,
        prev_leads: Math.floor(Math.random() * 2) + (i > 3 ? Math.floor(i / 4) : 0),
        won: i > 15 ? Math.floor(Math.random() * 1) : 0,
        lost: i > 10 ? Math.floor(Math.random() * 1) : 0,
      }))
      setChartData(mockChart)
      setKpis([
        { label: 'Visitantes + Alcance', value: 583, conversion: 2, delta: -23.39, deltaLabel: '-178', color: 'text-gray-800', bgColor: '', tooltip: 'Web: 412 visitantes | Redes: 171 alcance' },
        { label: 'Leads', value: 14, conversion: 7, delta: 16.87, deltaLabel: '+2', color: 'text-sky-600', bgColor: 'bg-sky-50 border-sky-200' },
        { label: 'Leads Calificados', value: 1, conversion: 100, delta: -50, deltaLabel: '-1', color: 'text-purple-600', bgColor: '' },
        { label: 'Oportunidades', value: 10, conversion: 30, delta: -9.09, deltaLabel: '-1', color: 'text-orange-600', bgColor: '' },
        { label: 'Ventas', value: 3, conversion: null, delta: 50, deltaLabel: '+1', color: 'text-green-600', bgColor: '', salesValue: 15000 },
      ])
      setOutcomeSummary({ won: 3, lost: 5, active: 6, totalValue: 15000, avgValue: 5000, closeRate: 38 })
      setSources([
        { channel: 'whatsapp', count: 6 },
        { channel: 'instagram', count: 4 },
        { channel: 'web_form', count: 2 },
        { channel: 'manual', count: 2 },
      ])
    } finally {
      setLoading(false)
    }
  }, [clientId, month, year])

  useEffect(() => { fetchData() }, [fetchData])

  const years = [year - 1, year, year + 1]

  const pieData = outcomeSummary ? [
    { name: 'Ganados', value: outcomeSummary.won },
    { name: 'Perdidos', value: outcomeSummary.lost },
    { name: 'En proceso', value: outcomeSummary.active },
  ] : []

  return (
    <div className="space-y-6">
      {/* Period Selector */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <span className="text-sm font-medium text-gray-600">Período</span>
          <div className="flex items-center gap-2 border border-gray-200 rounded-lg px-3 py-1.5 bg-white shadow-sm">
            <select
              className="text-sm text-gray-700 bg-transparent border-none outline-none"
              value={month}
              onChange={e => setMonth(Number(e.target.value))}
            >
              {MONTHS.map((m, i) => <option key={i} value={i}>{m}</option>)}
            </select>
            <select
              className="text-sm text-gray-700 bg-transparent border-none outline-none"
              value={year}
              onChange={e => setYear(Number(e.target.value))}
            >
              {years.map(y => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
          <span className="text-xs text-gray-400">Última actualización: {new Date().toLocaleDateString('es-CO')}</span>
        </div>
        <button
          onClick={fetchData}
          className="flex items-center gap-1.5 text-sm text-sky-600 hover:text-sky-700 font-medium"
        >
          <RefreshCcw className="w-4 h-4" />
          Actualizar
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-16"><Loader2 className="w-8 h-8 animate-spin text-gray-300" /></div>
      ) : (
        <>
          {/* KPI Cards — Unified Funnel */}
          <div className="flex gap-8 overflow-x-auto pb-2">
            {kpis.map((kpi, i) => (
              <KPICard key={kpi.label} {...kpi} showArrow={i < kpis.length - 1} />
            ))}
          </div>

          {/* Second Row: Outcome Cards + Source Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Outcome Summary */}
            {outcomeSummary && (
              <div className="lg:col-span-2 bg-white border border-gray-200 rounded-xl shadow-sm p-6">
                <h3 className="text-sm font-semibold text-gray-800 mb-4">Resultados del mes</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="text-center p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                    <Trophy className="w-5 h-5 text-emerald-600 mx-auto mb-1" />
                    <p className="text-2xl font-bold text-emerald-700">{outcomeSummary.won}</p>
                    <p className="text-[11px] font-medium text-emerald-600 uppercase">Ganados</p>
                  </div>
                  <div className="text-center p-3 rounded-xl bg-red-50 border border-red-200">
                    <ThumbsDown className="w-5 h-5 text-red-500 mx-auto mb-1" />
                    <p className="text-2xl font-bold text-red-600">{outcomeSummary.lost}</p>
                    <p className="text-[11px] font-medium text-red-500 uppercase">Perdidos</p>
                  </div>
                  <div className="text-center p-3 rounded-xl bg-sky-50 border border-sky-200">
                    <Percent className="w-5 h-5 text-sky-600 mx-auto mb-1" />
                    <p className="text-2xl font-bold text-sky-700">{outcomeSummary.closeRate}%</p>
                    <p className="text-[11px] font-medium text-sky-600 uppercase">Tasa de cierre</p>
                  </div>
                  <div className="text-center p-3 rounded-xl bg-green-50 border border-green-200">
                    <DollarSign className="w-5 h-5 text-green-600 mx-auto mb-1" />
                    <p className="text-2xl font-bold text-green-700">${outcomeSummary.totalValue.toLocaleString()}</p>
                    <p className="text-[11px] font-medium text-green-600 uppercase">Valor total</p>
                    {outcomeSummary.avgValue > 0 && (
                      <p className="text-[10px] text-green-500 mt-0.5">Promedio: ${outcomeSummary.avgValue.toLocaleString()}</p>
                    )}
                  </div>
                </div>

                {/* Pie chart */}
                {(outcomeSummary.won > 0 || outcomeSummary.lost > 0) && (
                  <div className="flex items-center justify-center mt-5 gap-8">
                    <div className="w-28 h-28">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={pieData} dataKey="value" cx="50%" cy="50%" innerRadius={30} outerRadius={50} paddingAngle={3}>
                            {pieData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i]} />)}
                          </Pie>
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="space-y-1.5">
                      {pieData.map((entry, i) => (
                        <div key={entry.name} className="flex items-center gap-2 text-xs">
                          <div className="w-3 h-3 rounded-full" style={{ backgroundColor: PIE_COLORS[i] }} />
                          <span className="text-gray-600">{entry.name}:</span>
                          <span className="font-bold text-gray-800">{entry.value}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Source Breakdown */}
            {sources.length > 0 && (
              <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-6">
                <h3 className="text-sm font-semibold text-gray-800 mb-4">Origen de leads</h3>
                <div className="space-y-3">
                  {sources.map(src => {
                    const total = sources.reduce((s, c) => s + c.count, 0)
                    const pct = total > 0 ? Math.round((src.count / total) * 100) : 0
                    return (
                      <div key={src.channel}>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-medium text-gray-700">{CHANNEL_LABELS[src.channel] || src.channel}</span>
                          <span className="text-xs text-gray-500">{src.count} ({pct}%)</span>
                        </div>
                        <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{ width: `${pct}%`, backgroundColor: CHANNEL_COLORS[src.channel] || '#6B7280' }}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Main Chart */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
            <div className="flex items-center justify-between mb-4">
              <p className="font-semibold text-gray-800">
                Evolución de leads — {MONTHS[month]} {year}
              </p>
            </div>
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={chartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                <defs>
                  <linearGradient id="leadGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22c55e" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="prevGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#a855f7" stopOpacity={0.1} />
                    <stop offset="95%" stopColor="#a855f7" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="wonGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{ borderRadius: '8px', border: '1px solid #e5e7eb', fontSize: 12 }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area type="monotone" dataKey="leads" stroke="#22c55e" strokeWidth={2} fill="url(#leadGrad)" dot={false} name={`Leads (${MONTHS[month]})`} />
                <Area type="monotone" dataKey="prev_leads" stroke="#a855f7" strokeWidth={2} fill="url(#prevGrad)" strokeDasharray="4 2" dot={false} name={MONTHS[month === 0 ? 11 : month - 1]} />
                <Area type="monotone" dataKey="won" stroke="#10b981" strokeWidth={2} fill="url(#wonGrad)" dot={false} name="Ganados" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </div>
  )
}
