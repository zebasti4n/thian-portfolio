'use client'

import React, { useState, useEffect, useMemo } from 'react'
import { useTranslations } from 'next-intl'
import { useSearchParams } from 'next/navigation'
import DashboardLayout from '@/components/DashboardLayout'
import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { motion } from 'framer-motion'
import {
    TrendingUp, Loader2, AlertCircle, CheckCircle2, Clock, XCircle,
    ChevronDown, Target, BarChart3, ArrowUp, ArrowDown, Calendar, Plus, Pencil
} from 'lucide-react'
import toast from 'react-hot-toast'
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts'

/* ───────────────────────────── Types ───────────────────────────── */

interface QuarterInfo {
    id: string
    year: number
    quarter: number
    status: string
    approved_by_client: boolean
    approved_by_agency: boolean
}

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

interface KPIData {
    all_quarters: QuarterInfo[]
    quarter: (QuarterInfo & { rejection_comment?: string }) | null
    months: MonthData[]
    master_kpi: number
    budget: {
        total_budget: number
        remaining_budget: number
        currency: string
        ads_budget_breakdown: any[]
        company_name: string
    } | null
}

interface ClientOption {
    id: string
    name: string
    company_name?: string
}

/* ───────────────────────────── Helpers ───────────────────────────── */

const QUARTER_LABELS: Record<number, string> = { 1: 'Q1', 2: 'Q2', 3: 'Q3', 4: 'Q4' }

function getStatusBadge(status: string, approvedClient: boolean, approvedAgency: boolean) {
    if (status === 'approved') {
        return (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <CheckCircle2 className="w-3.5 h-3.5" /> Aprobado
            </span>
        )
    }
    if (status === 'rejected') {
        return (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-red-50 text-red-700 border border-red-200">
                <XCircle className="w-3.5 h-3.5" /> Rechazado
            </span>
        )
    }
    if (status === 'proposed') {
        return (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                <Clock className="w-3.5 h-3.5" /> Propuesto
                {approvedClient && <span className="text-[10px]">• Cliente ✓</span>}
                {approvedAgency && <span className="text-[10px]">• Agencia ✓</span>}
            </span>
        )
    }
    return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-600 border border-gray-200">
            <Clock className="w-3.5 h-3.5" /> Borrador
        </span>
    )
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

/* ───────────────────────────── Component ───────────────────────────── */

export default function KPIPage() {
    const t = useTranslations('dashboard.navigation')
    const searchParams = useSearchParams()
    const initialClientIdFromQuery = searchParams.get('client_id') || ''

    // Auth & role
    const [isAdmin, setIsAdmin] = useState(false)
    const [isClient, setIsClient] = useState(false)
    const [loading, setLoading] = useState(true)
    const [userId, setUserId] = useState<string | null>(null)

    // Client selection (admin/agent)
    const [clients, setClients] = useState<ClientOption[]>([])
    const [selectedClientId, setSelectedClientId] = useState<string>('')

    // KPI data
    const [kpiData, setKpiData] = useState<KPIData | null>(null)
    const [selectedQuarter, setSelectedQuarter] = useState<{ year: number; quarter: number } | null>(null)
    const [expandedMonths, setExpandedMonths] = useState<Record<number, boolean>>({})
    const [loadingKpis, setLoadingKpis] = useState(false)
    const [selectedMonth, setSelectedMonth] = useState<number | null>(null)
    const [selectedMetricId, setSelectedMetricId] = useState<string | null>(null)

    // Daily data entry (admin)
    const [showDailyEntry, setShowDailyEntry] = useState(false)
    const [entryDate, setEntryDate] = useState(() => {
        const now = new Date()
        return now.toISOString().split('T')[0]
    })
    const [entryValue, setEntryValue] = useState('')
    const [savingEntry, setSavingEntry] = useState(false)

    // Current year
    const currentYear = new Date().getFullYear()
    const [selectedYear, setSelectedYear] = useState(currentYear)

    // ── Init: check role, load clients ──
    useEffect(() => {
        async function init() {
            try {
                setLoading(true)
                const resMe = await fetch('/api/auth/me')
                const meData = await resMe.json()
                const user = meData?.user
                if (!user) return

                setUserId(user.id)
                const role = user.role?.toLowerCase()
                const isAdminRole = ['administrador', 'admin', 'super_admin'].includes(role)
                const isClientRole = ['cliente', 'customer'].includes(role)

                setIsAdmin(isAdminRole)
                setIsClient(isClientRole)

                if (isClientRole) {
                    const clientId = user.client_id || user.companyId
                    if (clientId) setSelectedClientId(clientId)
                } else {
                    if (initialClientIdFromQuery) {
                        setSelectedClientId(initialClientIdFromQuery)
                    }
                    const resClients = await fetch('/api/admin/clients')
                    const dataClients = await resClients.json()
                    if (dataClients.clients) {
                        setClients(dataClients.clients.map((c: any) => ({
                            id: c.id,
                            name: c.company_name || c.name || c.id
                        })))
                    }
                }
            } catch (e) {
                console.error('Error initializing KPIs:', e)
            } finally {
                setLoading(false)
            }
        }
        init()
    }, [initialClientIdFromQuery])

    // ── Reusable load function ──
    async function loadKpis() {
        if (!selectedClientId) return
        setLoadingKpis(true)
        try {
            let url = `/api/kpis?client_id=${selectedClientId}`
            if (selectedQuarter) {
                url += `&year=${selectedQuarter.year}&quarter=${selectedQuarter.quarter}`
            }
            const res = await fetch(url)
            const data = await res.json()
            if (data.success) {
                setKpiData(data)
                const expanded: Record<number, boolean> = {}
                    ; (data.months || []).forEach((m: MonthData) => {
                        expanded[m.month] = true
                    })
                setExpandedMonths(expanded)
                const now = new Date()
                const currentMonth = now.getMonth() + 1
                const months = (data.months || []).map((m: MonthData) => m.month)
                if (months.includes(currentMonth)) {
                    setSelectedMonth(currentMonth)
                } else if (months.length > 0) {
                    setSelectedMonth(months[0])
                }
            }
        } catch (e) {
            console.error('Error loading KPIs:', e)
        } finally {
            setLoadingKpis(false)
        }
    }

    // ── Fetch KPI data when client or quarter selection changes ──
    useEffect(() => {
        loadKpis()
    }, [selectedClientId, selectedQuarter])

    // ── Save daily snapshot ──
    async function handleSaveDailyEntry(metricId: string) {
        if (!entryValue) {
            toast.error('Ingresa un valor')
            return
        }
        setSavingEntry(true)
        try {
            const res = await fetch('/api/kpis/daily-snapshots', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    metricId,
                    date: entryDate,
                    value: parseFloat(entryValue)
                })
            })
            const data = await res.json()
            if (!res.ok) throw new Error(data.error || 'Error')
            toast.success('Dato registrado correctamente')
            setEntryValue('')
            setShowDailyEntry(false)
            // Refresh KPI data
            await loadKpis()
        } catch (err: any) {
            toast.error(err.message || 'Error al guardar')
        } finally {
            setSavingEntry(false)
        }
    }

    // ── Build chart data for cumulative progress ──
    const chartData = useMemo(() => {
        if (!kpiData?.months || kpiData.months.length === 0) return []

        // For each month, show the KPI % and the target (100%)
        // m.kpi is a fraction (0–1), so multiply by 100 for display
        return kpiData.months.map((m) => ({
            name: m.month_name,
            'Real': Number((m.kpi * 100).toFixed(1)),
            'Meta': 100,
        }))
    }, [kpiData])

    // Month line colors
    const monthColors = ['#8b5cf6', '#a78bfa', '#c4b5fd'] // purple shades

    // ── Tab data for Q1-Q4 ──
    const quarterTabs = useMemo(() => {
        const tabs = [1, 2, 3, 4].map(q => {
            const existing = kpiData?.all_quarters?.find(aq => aq.year === selectedYear && aq.quarter === q)
            return {
                quarter: q,
                year: selectedYear,
                label: `KPIS ${QUARTER_LABELS[q]} ${selectedYear}`,
                exists: !!existing,
                status: existing?.status || 'none',
                id: existing?.id
            }
        })
        return tabs
    }, [kpiData?.all_quarters, selectedYear])

    const activeQ = selectedQuarter?.quarter || kpiData?.quarter?.quarter || null

    // ── Toggle month accordion ──
    const toggleMonth = (month: number) => {
        setExpandedMonths(prev => ({ ...prev, [month]: !prev[month] }))
    }

    /* ───────────────────────────── Render ───────────────────────────── */

    if (loading) {
        return (
            <DashboardLayout>
                <div className="flex items-center justify-center min-h-[400px]">
                    <Loader2 className="w-8 h-8 animate-spin text-gray-400" />
                </div>
            </DashboardLayout>
        )
    }

    return (
        <DashboardLayout>
            <div className="space-y-6">

                {/* ── Header ── */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
                            <TrendingUp className="w-8 h-8 text-violet-500" />
                            KPIs
                        </h1>
                        <p className="text-gray-500 mt-1">
                            Seguimiento de indicadores y metas por trimestre
                        </p>
                    </div>

                    {/* Year selector */}
                    <div className="flex items-center gap-3">
                        <select
                            className="bg-white border border-gray-300 text-gray-700 text-sm rounded-lg focus:ring-violet-500 focus:border-violet-500 block p-2.5"
                            value={selectedYear}
                            onChange={(e) => {
                                setSelectedYear(parseInt(e.target.value))
                                setSelectedQuarter(null)
                            }}
                        >
                            {[currentYear - 1, currentYear, currentYear + 1].map(y => (
                                <option key={y} value={y}>{y}</option>
                            ))}
                        </select>
                    </div>
                </div>

                {/* ── Client Selector (Admin/Agent) ── */}
                {!isClient && clients.length > 0 && (
                    <div className="w-full md:w-1/3">
                        <select
                            className="w-full bg-white border border-gray-300 text-gray-700 text-sm rounded-lg focus:ring-violet-500 focus:border-violet-500 block p-2.5"
                            value={selectedClientId}
                            onChange={(e) => {
                                setSelectedClientId(e.target.value)
                                setSelectedQuarter(null)
                                setKpiData(null)
                            }}
                        >
                            <option value="">Selecciona un cliente...</option>
                            {clients.map((c) => (
                                <option key={c.id} value={c.id}>{c.name}</option>
                            ))}
                        </select>
                    </div>
                )}

                {/* ── No client selected ── */}
                {!selectedClientId && (
                    <Card className="border-dashed border-2 border-gray-200">
                        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                            <Target className="w-12 h-12 text-gray-300 mb-4" />
                            <p className="text-gray-500">
                                {isClient
                                    ? 'Cargando tus KPIs...'
                                    : 'Selecciona un cliente para ver sus KPIs'
                                }
                            </p>
                        </CardContent>
                    </Card>
                )}

                {/* ── Quarter Tabs ── */}
                {selectedClientId && (
                    <>
                        <div className="flex overflow-x-auto pb-4 gap-4 px-2 scrollbar-none snap-x snap-mandatory">
                            {quarterTabs.map((tab) => {
                                const isActive = activeQ === tab.quarter && selectedYear === (selectedQuarter?.year || kpiData?.quarter?.year || selectedYear)
                                return (
                                    <button
                                        key={`${tab.year}-${tab.quarter}`}
                                        onClick={() => setSelectedQuarter({ year: tab.year, quarter: tab.quarter })}
                                        title={`Trimestre ${tab.quarter}: ${tab.quarter === 1 ? 'Enero – Marzo' :
                                            tab.quarter === 2 ? 'Abril – Junio' :
                                                tab.quarter === 3 ? 'Julio – Septiembre' :
                                                    'Octubre – Diciembre'
                                            } ${tab.year}`}
                                        className={`flex items-center h-12 px-5 rounded-2xl font-black transition-all whitespace-nowrap snap-start relative group ${isActive
                                            ? 'bg-blue-600 text-white shadow-xl shadow-blue-500/30 scale-105 z-10'
                                            : tab.exists
                                                ? 'bg-white text-slate-400 hover:text-blue-600 hover:shadow-lg border border-slate-100'
                                                : 'bg-white text-slate-300 hover:text-slate-400 hover:shadow-md border border-slate-50'
                                            }`}
                                    >
                                        <Calendar className={`w-3.5 h-3.5 mr-3 transition-colors ${isActive ? 'text-white' : 'text-slate-300 group-hover:text-blue-600'}`} />
                                        <div className="flex flex-col items-start leading-[1.1]">
                                            <span className={`text-[10px] tracking-[0.2em] font-black uppercase ${isActive ? 'text-blue-100' : 'text-slate-300'}`}>
                                                {tab.year}
                                            </span>
                                            <span className="text-[14px] uppercase tracking-wider font-extrabold">
                                                {tab.label}
                                            </span>
                                        </div>
                                        {tab.exists && (
                                            <span className={cn(
                                                "w-2 h-2 rounded-full ml-2",
                                                tab.status === 'approved' ? "bg-emerald-400" :
                                                    tab.status === 'proposed' ? "bg-amber-400" :
                                                        tab.status === 'rejected' ? "bg-red-400" :
                                                            isActive ? "bg-blue-200" : "bg-gray-300"
                                            )} />
                                        )}
                                        {isActive && (
                                            <motion.div
                                                layoutId="activeQuarterTab"
                                                className="absolute inset-0 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-700 -z-10"
                                                transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                                            />
                                        )}
                                    </button>
                                )
                            })}
                        </div>

                        {/* ── Loading state ── */}
                        {loadingKpis && (
                            <div className="flex items-center justify-center py-16">
                                <Loader2 className="w-8 h-8 animate-spin text-violet-400" />
                            </div>
                        )}

                        {/* ── No data for this quarter ── */}
                        {!loadingKpis && !kpiData?.quarter && selectedClientId && (
                            <Card className="border-dashed border-2 border-violet-100">
                                <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                                    <BarChart3 className="w-16 h-16 text-violet-200 mb-4" />
                                    <h3 className="text-lg font-semibold text-gray-700 mb-2">
                                        No hay KPIs configurados
                                    </h3>
                                    <p className="text-gray-400 text-sm max-w-md">
                                        Aún no se han configurado KPIs para este trimestre. Un administrador debe crear la configuración desde el panel de gestión.
                                    </p>
                                </CardContent>
                            </Card>
                        )}

                        {/* ── Quarter Data ── */}
                        {!loadingKpis && kpiData?.quarter && (
                            <div className="space-y-6">

                                {/* Status & Budget Bar */}
                                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-violet-50 to-indigo-50 rounded-2xl p-5 border border-violet-100">
                                    <div className="flex items-center gap-4">
                                        {getStatusBadge(
                                            kpiData.quarter.status,
                                            kpiData.quarter.approved_by_client,
                                            kpiData.quarter.approved_by_agency
                                        )}
                                        {kpiData.quarter.rejection_comment && (
                                            <span className="text-xs text-red-500 italic max-w-xs truncate">
                                                "{kpiData.quarter.rejection_comment}"
                                            </span>
                                        )}
                                    </div>
                                    {kpiData.budget && (
                                        <div className="flex items-center gap-6 text-sm">
                                            <div>
                                                <span className="text-gray-500">Presupuesto ADS:</span>
                                                <span className="ml-2 font-bold text-gray-800">
                                                    ${kpiData.budget.total_budget?.toLocaleString()} {kpiData.budget.currency || 'USD'}
                                                </span>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* ── Month Selector Pills ── */}
                                <div className="flex gap-3">
                                    {kpiData.months.map((m) => {
                                        const isActive = selectedMonth === m.month
                                        return (
                                            <button
                                                key={m.month}
                                                onClick={() => setSelectedMonth(m.month)}
                                                className={`flex items-center h-10 px-5 rounded-2xl font-black transition-all relative group ${isActive
                                                    ? 'bg-blue-600 text-white shadow-xl shadow-blue-500/30 scale-105 z-10'
                                                    : 'bg-white text-slate-400 hover:text-blue-600 hover:shadow-lg border border-slate-100'
                                                    }`}
                                            >
                                                <Calendar className={`w-3 h-3 mr-2 transition-colors ${isActive ? 'text-white' : 'text-slate-300 group-hover:text-blue-600'}`} />
                                                <span className="text-[12px] uppercase tracking-wider font-extrabold">
                                                    {m.month_name}
                                                </span>
                                                {isActive && (
                                                    <motion.div
                                                        layoutId="activeMonthPill"
                                                        className="absolute inset-0 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-700 -z-10"
                                                        transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                                                    />
                                                )}
                                            </button>
                                        )
                                    })}
                                </div>

                                {/* ── Per-Metric Cards + Charts for selected month ── */}
                                {(() => {
                                    const activeMonth = kpiData.months.find(m => m.month === selectedMonth)
                                    if (!activeMonth || activeMonth.metrics.length === 0) return null

                                    const today = new Date()
                                    const daysInMonth = new Date(activeMonth.year!, activeMonth.month, 0).getDate()
                                    const dayOfMonth = activeMonth.month === (today.getMonth() + 1) && activeMonth.year === today.getFullYear()
                                        ? today.getDate()
                                        : daysInMonth // past month = full
                                    const monthProgress = dayOfMonth / daysInMonth // 0..1

                                    return (
                                        <>
                                            {/* Metric Summary Cards */}
                                            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
                                                {activeMonth.metrics.map((metric, idx) => {
                                                    const actual = metric.actual_value ?? 0
                                                    const target = metric.target_value ?? 0
                                                    const expectedByToday = target * monthProgress
                                                    const pctOfExpected = expectedByToday > 0 ? ((actual / expectedByToday) * 100) : 0
                                                    const prevActual = metric.prev_month_actual
                                                    const diffFromPrev = prevActual != null && prevActual > 0
                                                        ? ((actual - prevActual) / prevActual * 100)
                                                        : null
                                                    const isSelected = (selectedMetricId || activeMonth.metrics[0]?.id) === metric.id

                                                    return (
                                                        <div
                                                            key={metric.id}
                                                            onClick={() => setSelectedMetricId(metric.id)}
                                                            className={cn(
                                                                "rounded-2xl p-4 transition-all cursor-pointer",
                                                                isSelected
                                                                    ? "bg-gradient-to-br from-blue-50 to-indigo-50 border-2 border-blue-200 shadow-md"
                                                                    : "bg-white border border-slate-100 hover:shadow-md hover:border-slate-200"
                                                            )}
                                                        >
                                                            <p className={cn(
                                                                "text-[12px] font-black uppercase tracking-[0.15em] mb-1",
                                                                isSelected ? "text-blue-600" : "text-slate-400"
                                                            )}>
                                                                {metric.metric}
                                                            </p>
                                                            <p className="text-2xl font-black text-gray-900">
                                                                {formatValue(actual, metric.data_type)}
                                                            </p>
                                                            <div className="flex items-center gap-1 mt-1">
                                                                {pctOfExpected >= 100 ? (
                                                                    <ArrowUp className="w-3 h-3 text-emerald-500" />
                                                                ) : (
                                                                    <ArrowDown className="w-3 h-3 text-red-500" />
                                                                )}
                                                                <span className={cn(
                                                                    "text-[12px] font-bold",
                                                                    pctOfExpected >= 100 ? "text-emerald-600" : "text-red-500"
                                                                )}>
                                                                    {pctOfExpected.toFixed(1)}%
                                                                </span>
                                                                {diffFromPrev !== null && (
                                                                    <span className="text-[10px] text-slate-400 ml-1">
                                                                        ({diffFromPrev >= 0 ? '+' : ''}{diffFromPrev.toFixed(0)})
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    )
                                                })}
                                            </div>

                                            {/* Monthly Master KPI Progress */}
                                            <Card className="overflow-hidden">
                                                <CardContent className="py-4 px-6">
                                                    <div className="flex items-center justify-between mb-3">
                                                        <h3 className="text-sm font-bold text-gray-700">KPI del Mes – {activeMonth.month_name}</h3>
                                                        <span className={cn(
                                                            "text-2xl font-black",
                                                            activeMonth.kpi >= 0.8 ? "text-emerald-600" :
                                                                activeMonth.kpi >= 0.5 ? "text-amber-600" :
                                                                    "text-red-600"
                                                        )}>
                                                            {(activeMonth.kpi * 100).toFixed(1)}%
                                                        </span>
                                                    </div>
                                                    <div className="w-full bg-gray-100 rounded-full h-3 overflow-hidden">
                                                        <div
                                                            className={cn(
                                                                "h-full rounded-full transition-all duration-700 ease-out",
                                                                activeMonth.kpi >= 0.8 ? "bg-gradient-to-r from-emerald-400 to-emerald-500" :
                                                                    activeMonth.kpi >= 0.5 ? "bg-gradient-to-r from-amber-400 to-amber-500" :
                                                                        "bg-gradient-to-r from-red-400 to-red-500"
                                                            )}
                                                            style={{ width: `${Math.min(100, activeMonth.kpi * 100)}%` }}
                                                        />
                                                    </div>
                                                    <div className="flex justify-between mt-1.5 text-[10px] text-gray-400">
                                                        <span>0%</span>
                                                        <span>50%</span>
                                                        <span>100%</span>
                                                    </div>
                                                </CardContent>
                                            </Card>
                                            {(() => {
                                                const metric = activeMonth.metrics.find(m => m.id === selectedMetricId) || activeMonth.metrics[0]
                                                if (!metric) return null

                                                const target = metric.target_value ?? 0
                                                const prevMonthName = (() => {
                                                    const pm = activeMonth.month - 1 || 12
                                                    const names = ['', 'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
                                                    return names[pm]
                                                })()

                                                // Build chart data: one point per day
                                                // Current month only shows up to today, past months show fully
                                                const isCurrentMonth = activeMonth.month === (today.getMonth() + 1) && activeMonth.year === today.getFullYear()
                                                const chartPoints: any[] = []

                                                // If no daily snapshots but actual_value exists, distribute linearly
                                                const hasSnapshots = metric.daily_snapshots.length > 0
                                                const actualVal = metric.actual_value != null ? Number(metric.actual_value) : null
                                                const hasPrevSnapshots = metric.prev_month_snapshots.length > 0
                                                const prevActualVal = metric.prev_month_actual != null ? Number(metric.prev_month_actual) : null

                                                // Determine if metric is cumulative to set the meta baseline
                                                const isCumulative = metric.metric && /seguidores|suscriptores|followers|audiencia|fans/i.test(metric.metric)
                                                let metaStartBase = 0
                                                if (isCumulative && prevActualVal != null && prevActualVal > 0 && target > prevActualVal) {
                                                    metaStartBase = prevActualVal
                                                }

                                                // Figure out how many days the prev month had
                                                const prevMonthNum = activeMonth.month - 1 || 12
                                                const prevMonthYear = activeMonth.month === 1 ? (activeMonth.year! - 1) : activeMonth.year!
                                                const daysInPrevMonth = new Date(prevMonthYear, prevMonthNum, 0).getDate()

                                                for (let d = 1; d <= daysInMonth; d++) {
                                                    // Current month value
                                                    let currentValue: number | null = null
                                                    if (hasSnapshots) {
                                                        const snap = metric.daily_snapshots.find(s => new Date(s.date + 'T12:00:00').getDate() === d)
                                                        currentValue = snap?.value ?? null
                                                    } else if (actualVal != null && actualVal > 0) {
                                                        // Distribute actual_value linearly across the month
                                                        // For cumulative metrics, start from metaStartBase (if available) to distribute growth
                                                        if (isCumulative && metaStartBase > 0) {
                                                            currentValue = Math.round(metaStartBase + ((actualVal - metaStartBase) / daysInMonth) * d)
                                                        } else {
                                                            currentValue = Math.round((actualVal / daysInMonth) * d)
                                                        }
                                                    }

                                                    // Previous month value
                                                    let prevValue: number | null = null
                                                    if (hasPrevSnapshots) {
                                                        const prevSnap = metric.prev_month_snapshots.find(s => new Date(s.date + 'T12:00:00').getDate() === d)
                                                        prevValue = prevSnap?.value ?? null
                                                    } else if (prevActualVal != null && prevActualVal > 0 && d <= daysInPrevMonth) {
                                                        // Distribute prev actual_value linearly (assume 0 to prevActualVal for the prev month graph)
                                                        prevValue = Math.round((prevActualVal / daysInPrevMonth) * d)
                                                    }

                                                    const metaAtDay = Math.round(metaStartBase + ((target - metaStartBase) / daysInMonth) * d)

                                                    // For current month: only show data up to today
                                                    const showCurrentData = isCurrentMonth ? d <= dayOfMonth : true

                                                    chartPoints.push({
                                                        day: String(d),
                                                        date: `${String(d).padStart(2, '0')}/${String(activeMonth.month).padStart(2, '0')}/${activeMonth.year}`,
                                                        Meta: metaAtDay, // always show full month
                                                        [activeMonth.month_name]: showCurrentData ? currentValue : null,
                                                        [prevMonthName]: prevValue,
                                                    })
                                                }

                                                // Custom tooltip matching reference design
                                                const CustomTooltip = ({ active, payload, label }: any) => {
                                                    if (!active || !payload?.length) return null
                                                    const dayData = chartPoints[parseInt(label) - 1]
                                                    if (!dayData) return null

                                                    const currentVal = dayData[activeMonth.month_name]
                                                    const metaVal = dayData.Meta
                                                    const prevVal = dayData[prevMonthName]
                                                    const pctVsMeta = metaVal > 0 && currentVal != null
                                                        ? ((currentVal - metaVal) / metaVal * 100)
                                                        : null

                                                    return (
                                                        <div className="bg-white border border-slate-200 rounded-xl shadow-lg p-3 text-xs min-w-[200px]">
                                                            <p className="text-slate-500 font-medium mb-2">Fecha: {dayData.date}</p>
                                                            {currentVal != null && (
                                                                <div className="flex items-center gap-2 mb-1">
                                                                    <span className="w-2.5 h-2.5 rounded-sm bg-violet-500" />
                                                                    <span className="font-bold text-gray-800">{currentVal.toLocaleString()}</span>
                                                                    {pctVsMeta !== null && (
                                                                        <span className={cn("font-bold", pctVsMeta >= 0 ? "text-emerald-600" : "text-red-500")}>
                                                                            {pctVsMeta >= 0 ? '↑' : '↓'} {Math.abs(pctVsMeta).toFixed(2)}% {pctVsMeta >= 0 ? 'por encima' : 'por debajo'} de la meta
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            )}
                                                            <div className="flex items-center gap-2 mb-1">
                                                                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
                                                                <span className="text-gray-600">{metaVal?.toLocaleString()}</span>
                                                                <span className="text-slate-400">Meta</span>
                                                            </div>
                                                            {prevVal != null && (
                                                                <div className="flex items-center gap-2">
                                                                    <span className="w-2.5 h-2.5 rounded-sm bg-slate-400" />
                                                                    <span className="text-gray-600">{prevVal.toLocaleString()}</span>
                                                                    <span className="text-slate-400">el {String(label).padStart(2, '0')}/{String(activeMonth.month - 1 || 12).padStart(2, '0')}</span>
                                                                </div>
                                                            )}
                                                        </div>
                                                    )
                                                }

                                                return (
                                                    <Card>
                                                        <CardContent className="p-5">
                                                            <div className="flex items-center justify-between mb-4">
                                                                <h4 className="text-sm font-bold text-gray-700">{metric.metric}</h4>
                                                                <div className="flex items-center gap-3">
                                                                    {isAdmin && (
                                                                        <button
                                                                            onClick={() => {
                                                                                setShowDailyEntry(!showDailyEntry)
                                                                                setEntryValue('')
                                                                            }}
                                                                            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg transition"
                                                                        >
                                                                            <Plus className="w-3.5 h-3.5" />
                                                                            Registrar dato
                                                                        </button>
                                                                    )}
                                                                    <span className="text-[11px] text-slate-400">
                                                                        {metric.daily_snapshots.length > 0
                                                                            ? `Última act: ${new Date(metric.daily_snapshots[metric.daily_snapshots.length - 1].date + 'T12:00:00').toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}`
                                                                            : 'Sin datos'
                                                                        }
                                                                    </span>
                                                                </div>
                                                            </div>

                                                            {/* Admin daily data entry form */}
                                                            {isAdmin && showDailyEntry && (
                                                                <div className="mb-4 p-4 bg-blue-50 border border-blue-200 rounded-xl">
                                                                    <div className="flex items-center gap-2 mb-3">
                                                                        <Pencil className="w-4 h-4 text-blue-600" />
                                                                        <span className="text-sm font-semibold text-blue-800">Registrar dato diario</span>
                                                                    </div>
                                                                    <div className="flex items-end gap-3">
                                                                        <div className="flex-1">
                                                                            <label className="text-xs text-gray-600 mb-1 block">Fecha</label>
                                                                            <input
                                                                                type="date"
                                                                                value={entryDate}
                                                                                onChange={(e) => setEntryDate(e.target.value)}
                                                                                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                                            />
                                                                        </div>
                                                                        <div className="flex-1">
                                                                            <label className="text-xs text-gray-600 mb-1 block">Valor acumulado</label>
                                                                            <input
                                                                                type="number"
                                                                                value={entryValue}
                                                                                onChange={(e) => setEntryValue(e.target.value)}
                                                                                placeholder="Ej: 150"
                                                                                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                                            />
                                                                        </div>
                                                                        <button
                                                                            onClick={() => handleSaveDailyEntry(metric.id)}
                                                                            disabled={savingEntry}
                                                                            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition disabled:opacity-50 flex items-center gap-2"
                                                                        >
                                                                            {savingEntry ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                                                                            Guardar
                                                                        </button>
                                                                        <button
                                                                            onClick={() => setShowDailyEntry(false)}
                                                                            className="px-3 py-2 text-sm text-gray-500 hover:text-gray-700"
                                                                        >
                                                                            Cancelar
                                                                        </button>
                                                                    </div>
                                                                </div>
                                                            )}

                                                            {metric.daily_snapshots.length === 0 && !isAdmin ? (
                                                                <div className="h-[300px] flex items-center justify-center text-gray-400 text-sm">
                                                                    No hay datos registrados para esta métrica
                                                                </div>
                                                            ) : (
                                                                <div className="h-[300px]">
                                                                    <ResponsiveContainer width="100%" height="100%">
                                                                        <AreaChart data={chartPoints} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                                                                            <defs>
                                                                                <linearGradient id="gradMeta" x1="0" y1="0" x2="0" y2="1">
                                                                                    <stop offset="5%" stopColor="#22c55e" stopOpacity={0.1} />
                                                                                    <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                                                                                </linearGradient>
                                                                                <linearGradient id="gradCurr" x1="0" y1="0" x2="0" y2="1">
                                                                                    <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.15} />
                                                                                    <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                                                                                </linearGradient>
                                                                                <linearGradient id="gradPrev" x1="0" y1="0" x2="0" y2="1">
                                                                                    <stop offset="5%" stopColor="#94a3b8" stopOpacity={0.08} />
                                                                                    <stop offset="95%" stopColor="#94a3b8" stopOpacity={0} />
                                                                                </linearGradient>
                                                                            </defs>
                                                                            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                                                            <XAxis dataKey="day" tick={{ fontSize: 10, fill: '#94a3b8' }} tickLine={false} axisLine={{ stroke: '#e2e8f0' }} />
                                                                            <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} tickLine={false} axisLine={false} />
                                                                            <Tooltip content={<CustomTooltip />} />
                                                                            <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                                                                            {/* Meta - green */}
                                                                            <Area type="monotone" dataKey="Meta" stroke="#22c55e" strokeWidth={2} fill="url(#gradMeta)" dot={false} />
                                                                            {/* Previous month - gray dashed */}
                                                                            <Area type="monotone" dataKey={prevMonthName} stroke="#94a3b8" strokeWidth={1.5} strokeDasharray="5 5" fill="url(#gradPrev)" dot={false} connectNulls />
                                                                            {/* Current month - purple */}
                                                                            <Area type="monotone" dataKey={activeMonth.month_name} stroke="#8b5cf6" strokeWidth={2.5} fill="url(#gradCurr)" dot={false} connectNulls />
                                                                        </AreaChart>
                                                                    </ResponsiveContainer>
                                                                </div>
                                                            )}
                                                        </CardContent>
                                                    </Card>
                                                )
                                            })()}
                                        </>
                                    )
                                })()}

                                {/* Master KPI Progress */}
                                <Card className="overflow-hidden">
                                    <CardContent className="p-6">
                                        <div className="flex items-center justify-between mb-4">
                                            <h3 className="text-lg font-bold text-gray-800">Master KPI del Trimestre</h3>
                                            <span className={cn(
                                                "text-3xl font-black",
                                                kpiData.master_kpi >= 0.8 ? "text-emerald-600" :
                                                    kpiData.master_kpi >= 0.5 ? "text-amber-600" :
                                                        "text-red-600"
                                            )}>
                                                {formatPercent(kpiData.master_kpi)}
                                            </span>
                                        </div>
                                        <div className="w-full bg-gray-100 rounded-full h-4 overflow-hidden">
                                            <div
                                                className={cn(
                                                    "h-full rounded-full transition-all duration-700 ease-out",
                                                    kpiData.master_kpi >= 0.8 ? "bg-gradient-to-r from-emerald-400 to-emerald-500" :
                                                        kpiData.master_kpi >= 0.5 ? "bg-gradient-to-r from-amber-400 to-amber-500" :
                                                            "bg-gradient-to-r from-red-400 to-red-500"
                                                )}
                                                style={{ width: `${Math.min(100, kpiData.master_kpi * 100)}%` }}
                                            />
                                        </div>
                                        <div className="flex justify-between mt-2 text-xs text-gray-400">
                                            <span>0%</span>
                                            <span>50%</span>
                                            <span>100%</span>
                                        </div>
                                    </CardContent>
                                </Card>

                                {/* ── Monthly Metrics Accordion ── */}
                                <div className="space-y-4">
                                    {kpiData.months.map((monthData, monthIdx) => {
                                        const isExpanded = expandedMonths[monthData.month] !== false
                                        const monthKpiPercent = monthData.kpi * 100

                                        return (
                                            <Card key={monthData.month} className="overflow-hidden border border-gray-200 hover:border-violet-200 transition-colors">
                                                {/* Month Header */}
                                                <button
                                                    onClick={() => toggleMonth(monthData.month)}
                                                    className="w-full flex items-center justify-between p-5 text-left hover:bg-gray-50/50 transition-colors"
                                                >
                                                    <div className="flex items-center gap-4">
                                                        <div className={cn(
                                                            "w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold text-sm",
                                                            monthIdx === 0 ? "bg-violet-500" :
                                                                monthIdx === 1 ? "bg-indigo-500" :
                                                                    "bg-purple-500"
                                                        )}>
                                                            {monthData.month_name.slice(0, 3).toUpperCase()}
                                                        </div>
                                                        <div>
                                                            <h4 className="font-bold text-gray-800 text-base">
                                                                {monthData.month_name} {monthData.year}
                                                            </h4>
                                                            <p className="text-xs text-gray-400">
                                                                {monthData.metrics.length} métricas • Coeficiente total: {formatPercent(monthData.total_coeficient)}
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-4">
                                                        <div className="text-right">
                                                            <div className="text-xs text-gray-400 uppercase tracking-wider">KPI</div>
                                                            <div className={cn(
                                                                "text-xl font-black",
                                                                monthKpiPercent >= 80 ? "text-emerald-600" :
                                                                    monthKpiPercent >= 50 ? "text-amber-600" :
                                                                        "text-red-600"
                                                            )}>
                                                                {monthKpiPercent.toFixed(1)}%
                                                            </div>
                                                        </div>
                                                        <ChevronDown className={cn(
                                                            "w-5 h-5 text-gray-400 transition-transform duration-200",
                                                            isExpanded && "rotate-180"
                                                        )} />
                                                    </div>
                                                </button>

                                                {/* Metrics Table */}
                                                {isExpanded && (
                                                    <div className="border-t border-gray-100">
                                                        <div className="overflow-x-auto">
                                                            <table className="w-full text-sm">
                                                                <thead>
                                                                    <tr className="bg-gray-50/80">
                                                                        <th className="text-left px-5 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">#</th>
                                                                        <th className="text-left px-5 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">Métrica</th>
                                                                        <th className="text-center px-5 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">Coef.</th>
                                                                        <th className="text-center px-5 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">Tipo</th>
                                                                        <th className="text-center px-5 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">Meta</th>
                                                                        <th className="text-center px-5 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">Real</th>
                                                                        <th className="text-center px-5 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">Peso Esp.</th>
                                                                        <th className="text-center px-5 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">Fuente</th>
                                                                    </tr>
                                                                </thead>
                                                                <tbody className="divide-y divide-gray-50">
                                                                    {monthData.metrics.map((metric, idx) => {
                                                                        const isInverse = metric.metric && /posición|posicion|cpa|cpc|cac|costo|rebote|bounce/i.test(metric.metric)

                                                                        let progress = 0
                                                                        if (metric.target_value && metric.actual_value !== null) {
                                                                            if (isInverse && metric.actual_value > 0) {
                                                                                progress = metric.target_value / metric.actual_value
                                                                            } else if (!isInverse && metric.target_value > 0) {
                                                                                progress = metric.actual_value / metric.target_value
                                                                            }
                                                                        }

                                                                        const isAbove = progress >= 1
                                                                        const isBelow = progress < 0.5 && progress > 0

                                                                        return (
                                                                            <tr
                                                                                key={metric.id}
                                                                                className="hover:bg-violet-50/30 transition-colors"
                                                                            >
                                                                                <td className="px-5 py-3 text-gray-400 font-mono text-xs">
                                                                                    {idx + 1}
                                                                                </td>
                                                                                <td className="px-5 py-3">
                                                                                    <div className="font-medium text-gray-800">{metric.metric}</div>
                                                                                    {metric.kpi_class && (
                                                                                        <span className={cn(
                                                                                            "inline-block mt-1 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase",
                                                                                            metric.kpi_class === 'GROWTH'
                                                                                                ? "bg-emerald-50 text-emerald-600"
                                                                                                : "bg-blue-50 text-blue-600"
                                                                                        )}>
                                                                                            {metric.kpi_class}
                                                                                        </span>
                                                                                    )}
                                                                                </td>
                                                                                <td className="px-5 py-3 text-center">
                                                                                    <span className="font-bold text-violet-600">
                                                                                        {formatPercent(metric.coeficient)}
                                                                                    </span>
                                                                                </td>
                                                                                <td className="px-5 py-3 text-center text-xs text-gray-500">
                                                                                    {metric.data_type}
                                                                                </td>
                                                                                <td className="px-5 py-3 text-center font-semibold text-gray-700">
                                                                                    {formatValue(metric.target_value, metric.data_type)}
                                                                                </td>
                                                                                <td className="px-5 py-3 text-center">
                                                                                    <div className="flex items-center justify-center gap-1">
                                                                                        <span className={cn(
                                                                                            "font-bold",
                                                                                            metric.actual_value === null ? "text-gray-300" :
                                                                                                isAbove ? "text-emerald-600" :
                                                                                                    isBelow ? "text-red-600" :
                                                                                                        "text-amber-600"
                                                                                        )}>
                                                                                            {formatValue(metric.actual_value, metric.data_type)}
                                                                                        </span>
                                                                                        {metric.actual_value !== null && metric.target_value && (
                                                                                            (() => {
                                                                                                const isHigher = metric.actual_value > metric.target_value
                                                                                                const isLower = metric.actual_value < metric.target_value

                                                                                                if (!isHigher && !isLower) return null

                                                                                                if (isInverse) {
                                                                                                    // Lower is better
                                                                                                    return isLower
                                                                                                        ? <ArrowDown className="w-3.5 h-3.5 text-emerald-500" />
                                                                                                        : <ArrowUp className="w-3.5 h-3.5 text-red-500" />
                                                                                                } else {
                                                                                                    // Higher is better
                                                                                                    return isHigher
                                                                                                        ? <ArrowUp className="w-3.5 h-3.5 text-emerald-500" />
                                                                                                        : <ArrowDown className="w-3.5 h-3.5 text-red-500" />
                                                                                                }
                                                                                            })()
                                                                                        )}
                                                                                    </div>
                                                                                    {metric.is_automated && (
                                                                                        <span className="text-[10px] text-violet-400 font-medium">AUTO</span>
                                                                                    )}
                                                                                </td>
                                                                                <td className="px-5 py-3 text-center">
                                                                                    <span className={cn(
                                                                                        "font-bold",
                                                                                        metric.peso_especifico >= metric.coeficient * 0.8 ? "text-emerald-600" :
                                                                                            metric.peso_especifico >= metric.coeficient * 0.5 ? "text-amber-600" :
                                                                                                metric.peso_especifico > 0 ? "text-red-600" :
                                                                                                    "text-gray-300"
                                                                                    )}>
                                                                                        {metric.peso_especifico > 0 ? formatPercent(metric.peso_especifico) : '—'}
                                                                                    </span>
                                                                                </td>
                                                                                <td className="px-5 py-3 text-center text-xs text-gray-400">
                                                                                    {metric.source || '—'}
                                                                                </td>
                                                                            </tr>
                                                                        )
                                                                    })}
                                                                </tbody>
                                                                {/* Summary row */}
                                                                <tfoot>
                                                                    <tr className="bg-gray-50/80 border-t-2 border-gray-200">
                                                                        <td colSpan={2} className="px-5 py-3 text-right font-bold text-gray-600 text-xs uppercase tracking-wider">
                                                                            Total
                                                                        </td>
                                                                        <td className="px-5 py-3 text-center font-black text-violet-700">
                                                                            {formatPercent(monthData.total_coeficient)}
                                                                        </td>
                                                                        <td colSpan={3} />
                                                                        <td className="px-5 py-3 text-center">
                                                                            <span className="text-xs text-gray-400 mr-1">KPI =</span>
                                                                            <span className={cn(
                                                                                "font-black text-base",
                                                                                monthKpiPercent >= 80 ? "text-emerald-600" :
                                                                                    monthKpiPercent >= 50 ? "text-amber-600" :
                                                                                        "text-red-600"
                                                                            )}>
                                                                                {monthKpiPercent.toFixed(1)}%
                                                                            </span>
                                                                        </td>
                                                                        <td />
                                                                    </tr>
                                                                </tfoot>
                                                            </table>
                                                        </div>
                                                    </div>
                                                )}
                                            </Card>
                                        )
                                    })}
                                </div>

                                {/* ── Chart: Monthly Totals ── */}
                                {chartData.length > 0 && kpiData.months.length > 0 && (
                                    <Card>
                                        <CardContent className="p-6">
                                            <h3 className="text-lg font-bold text-gray-800 mb-6">Progreso por Mes</h3>
                                            <div className="h-[350px]">
                                                <ResponsiveContainer width="100%" height="100%">
                                                    <AreaChart
                                                        data={chartData}
                                                        margin={{ top: 5, right: 30, left: 0, bottom: 5 }}
                                                    >
                                                        <defs>
                                                            <linearGradient id="colorMeta" x1="0" y1="0" x2="0" y2="1">
                                                                <stop offset="5%" stopColor="#22c55e" stopOpacity={0.15} />
                                                                <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                                                            </linearGradient>
                                                            <linearGradient id="colorReal" x1="0" y1="0" x2="0" y2="1">
                                                                <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.2} />
                                                                <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                                                            </linearGradient>
                                                        </defs>
                                                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                                        <XAxis
                                                            dataKey="name"
                                                            tick={{ fontSize: 13, fill: '#475569', fontWeight: 600 }}
                                                            tickLine={false}
                                                            axisLine={{ stroke: '#e2e8f0' }}
                                                        />
                                                        <YAxis
                                                            tick={{ fontSize: 11, fill: '#94a3b8' }}
                                                            tickLine={false}
                                                            axisLine={false}
                                                            domain={[0, (dataMax: number) => Math.max(dataMax + 10, 110)]}
                                                            tickFormatter={(v) => `${v}%`}
                                                        />
                                                        <Tooltip
                                                            contentStyle={{
                                                                backgroundColor: '#fff',
                                                                border: '1px solid #e2e8f0',
                                                                borderRadius: '12px',
                                                                boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                                                                fontSize: '12px'
                                                            }}
                                                            formatter={(value: number, name: string) => [`${value}%`, name]}
                                                        />
                                                        <Legend
                                                            wrapperStyle={{ fontSize: '12px', paddingTop: '16px' }}
                                                        />
                                                        {/* Meta line - green */}
                                                        <Area
                                                            type="monotone"
                                                            dataKey="Meta"
                                                            stroke="#22c55e"
                                                            strokeWidth={2.5}
                                                            fill="url(#colorMeta)"
                                                            dot={{ r: 5, fill: '#22c55e', stroke: '#fff', strokeWidth: 2 }}
                                                        />
                                                        {/* Real values line - purple */}
                                                        <Area
                                                            type="monotone"
                                                            dataKey="Real"
                                                            stroke="#8b5cf6"
                                                            strokeWidth={2.5}
                                                            fill="url(#colorReal)"
                                                            dot={{ r: 5, fill: '#8b5cf6', stroke: '#fff', strokeWidth: 2 }}
                                                        />
                                                    </AreaChart>
                                                </ResponsiveContainer>
                                            </div>
                                        </CardContent>
                                    </Card>
                                )}

                            </div>
                        )}
                    </>
                )}
            </div>
        </DashboardLayout>
    )
}
