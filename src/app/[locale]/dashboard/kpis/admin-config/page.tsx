'use client'

import React, { useState, useEffect, useMemo, useCallback } from 'react'
import DashboardLayout from '@/components/DashboardLayout'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import {
    Search, Loader2, Save, Download, RefreshCw, Send, CheckCircle2, XCircle, Clock, History,
    Target, BarChart3, AlertCircle, Sparkles, ChevronDown, Settings, Users
} from 'lucide-react'
import { toast } from 'react-hot-toast'
import { motion, AnimatePresence } from 'framer-motion'

/* ───────────────────────────── Types ───────────────────────────── */

interface AvailableKpi {
    id: string
    component_id: string
    metric: string
    kpi_class: string
    data_type: string
    impact: string | number
    source: string
    service_components?: { id: string; name: string }
}

interface QuarterInfo {
    id: string
    year: number
    quarter: number
    status: string
    approved_by_client: boolean
    approved_by_agency: boolean
}

interface AuditLog {
    id: string
    quarter_id: string
    action: string
    user_id: string | null
    user_email: string | null
    details: any
    created_at: string
}

interface MonthMetric {
    id?: string
    component_kpi_id: string
    month: number
    coeficient: number
    target_value: number | string
    actual_value?: number | null
    is_automated: boolean
    automation_source: string | null
    // from join
    service_component_kpis?: {
        metric: string
        kpi_class: string
        data_type: string
        impact: string
        source: string
    }
}

interface ClientOption {
    id: string
    name: string
    company_name?: string
}

/* ───────────────────────────── Helpers ───────────────────────────── */

const QUARTER_LABELS: Record<number, string> = { 1: 'Q1', 2: 'Q2', 3: 'Q3', 4: 'Q4' }

function getQuarterMonths(quarter: number): number[] {
    switch (quarter) {
        case 1: return [1, 2, 3]
        case 2: return [4, 5, 6]
        case 3: return [7, 8, 9]
        case 4: return [10, 11, 12]
        default: return [1, 2, 3]
    }
}

const MONTH_NAMES: Record<number, string> = {
    1: 'Enero', 2: 'Febrero', 3: 'Marzo', 4: 'Abril', 5: 'Mayo', 6: 'Junio',
    7: 'Julio', 8: 'Agosto', 9: 'Septiembre', 10: 'Octubre', 11: 'Noviembre', 12: 'Diciembre'
}

const COEFICIENT_OPTIONS = Array.from({ length: 21 }, (_, i) => (i * 0.05).toFixed(2))

/* ───────────────────────────── Component ───────────────────────────── */

export default function KPIAdminConfigPage() {
    // Auth
    const [userId, setUserId] = useState<string | null>(null)
    const [loading, setLoading] = useState(true)

    // Client selection
    const [clients, setClients] = useState<ClientOption[]>([])
    const [selectedClientId, setSelectedClientId] = useState('')
    const [clientSearch, setClientSearch] = useState('')

    // Quarter selection
    const currentYear = new Date().getFullYear()
    const [selectedYear, setSelectedYear] = useState(currentYear)
    const [selectedQuarter, setSelectedQuarter] = useState<number | null>(null)

    // Data
    const [availableKpis, setAvailableKpis] = useState<AvailableKpi[]>([])
    const [quarterData, setQuarterData] = useState<QuarterInfo | null>(null)
    const [monthlyMetrics, setMonthlyMetrics] = useState<MonthMetric[]>([])
    const [allQuarters, setAllQuarters] = useState<QuarterInfo[]>([])
    const [budget, setBudget] = useState<any>(null)
    const [auditLogs, setAuditLogs] = useState<AuditLog[]>([])

    // UI state
    const [saving, setSaving] = useState(false)
    const [loadingData, setLoadingData] = useState(false)
    const [expandedMonths, setExpandedMonths] = useState<Record<number, boolean>>({})

    // Form state for new quarter creation
    const [configForm, setConfigForm] = useState<Record<number, Record<string, { coeficient: string; target_value: string }>>>({})

    // Controlled state for actual value inputs, keyed by metric DB id
    const [actualValues, setActualValues] = useState<Record<string, string>>({})

    // Auto-fill state
    const [autoFillLoading, setAutoFillLoading] = useState<Record<number, boolean>>({})
    const [autoFillResults, setAutoFillResults] = useState<Record<number, any[]>>({})

    // Init auth
    useEffect(() => {
        async function init() {
            try {
                setLoading(true)
                const resMe = await fetch('/api/auth/me')
                const meData = await resMe.json()
                const user = meData?.user
                if (!user) return
                setUserId(user.id)

                // Fetch all clients
                const resClients = await fetch('/api/admin/clients')
                const dataClients = await resClients.json()
                if (dataClients.clients) {
                    setClients(dataClients.clients.map((c: any) => ({
                        id: c.id,
                        name: c.company_name || c.name || c.id
                    })))
                }
            } catch (e) {
                console.error('Error initializing:', e)
            } finally {
                setLoading(false)
            }
        }
        init()
    }, [])

    // Load KPI config — extracted as callback so it can be reused after saves
    const loadConfig = useCallback(async () => {
        if (!selectedClientId || !selectedQuarter) return
        setLoadingData(true)
        try {
            const url = `/api/admin/kpis/client-config?client_id=${selectedClientId}&year=${selectedYear}&quarter=${selectedQuarter}`
            const res = await fetch(url)
            const data = await res.json()

            if (data.success) {
                setAvailableKpis(data.available_kpis || [])
                setQuarterData(data.quarter)
                setMonthlyMetrics(data.monthly_metrics || [])
                setAllQuarters(data.all_quarters || [])
                setBudget(data.budget)

                // Fetch audit logs if quarter exists
                if (data.quarter?.id) {
                    try {
                        const auditRes = await fetch(`/api/admin/kpis/audit-log?quarter_id=${data.quarter.id}`)
                        const auditData = await auditRes.json()
                        if (auditData.success) {
                            setAuditLogs(auditData.logs || [])
                        }
                    } catch (e) {
                        console.error('Error loading audit logs:', e)
                    }
                } else {
                    setAuditLogs([])
                }

                // Initialize form from existing metrics or blank
                const months = getQuarterMonths(selectedQuarter!)
                const form: Record<number, Record<string, { coeficient: string; target_value: string }>> = {}

                months.forEach(month => {
                    form[month] = {}
                    const existingMetrics = (data.monthly_metrics || []).filter((m: any) => m.month === month)

                    if (existingMetrics.length > 0) {
                        existingMetrics.forEach((m: any) => {
                            form[month][m.component_kpi_id] = {
                                coeficient: parseFloat(m.coeficient || 0).toFixed(2),
                                target_value: String(m.target_value || '')
                            }
                        })
                    } else {
                        // Pre-fill with available KPIs
                        ; (data.available_kpis || []).forEach((kpi: AvailableKpi) => {
                            form[month][kpi.id] = { coeficient: '0', target_value: '' }
                        })
                    }
                })

                setConfigForm(form)

                // Sync actualValues map from loaded metrics
                const av: Record<string, string> = {}
                    ; (data.monthly_metrics || []).forEach((m: any) => {
                        if (m.id != null) {
                            av[m.id] = m.actual_value != null ? String(m.actual_value) : ''
                        }
                    })
                setActualValues(av)

                // Expand all months by default
                const expanded: Record<number, boolean> = {}
                months.forEach(m => { expanded[m] = true })
                setExpandedMonths(prev => {
                    // Only set initial expansion if not already set
                    const hasAny = Object.keys(prev).length > 0
                    return hasAny ? prev : expanded
                })
            }
        } catch (e) {
            console.error('Error loading config:', e)
            toast.error('Error al cargar configuración')
        } finally {
            setLoadingData(false)
        }
    }, [selectedClientId, selectedYear, selectedQuarter])

    // Trigger load when selection changes
    useEffect(() => {
        loadConfig()
    }, [loadConfig])


    // Filtered clients
    const filteredClients = useMemo(() => {
        if (!clientSearch) return clients
        return clients.filter(c => c.name.toLowerCase().includes(clientSearch.toLowerCase()))
    }, [clients, clientSearch])

    // Save quarter config
    const handleSave = async () => {
        if (!selectedClientId || !selectedQuarter) return

        setSaving(true)
        try {
            const months = getQuarterMonths(selectedQuarter)
            const monthsPayload = months.map(month => ({
                month,
                metrics: Object.entries(configForm[month] || {})
                    .filter(([_, vals]) => parseFloat(vals.target_value) > 0 || parseFloat(vals.coeficient) > 0)
                    .map(([kpiId, vals]) => ({
                        component_kpi_id: kpiId,
                        coeficient: parseFloat(vals.coeficient) || 0,
                        target_value: parseFloat(vals.target_value) || 0
                    }))
            }))

            const res = await fetch('/api/admin/kpis/client-config', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    client_id: selectedClientId,
                    year: selectedYear,
                    quarter: selectedQuarter,
                    proposed_by: userId,
                    months: monthsPayload
                })
            })

            const data = await res.json()
            if (data.success) {
                toast.success('KPIs guardados \u2713 Ahora puedes ingresar valores reales')
                // Re-fetch so monthlyMetrics get their DB IDs (needed for actual value updates)
                await loadConfig()
            } else {
                throw new Error(data.error)
            }
        } catch (e: any) {
            toast.error(e.message || 'Error al guardar')
        } finally {
            setSaving(false)
        }
    }

    // Propose quarter to client
    const handlePropose = async () => {
        if (!quarterData?.id) return toast.error('Primero guarda los KPIs')

        try {
            const res = await fetch('/api/admin/kpis/quarter', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    quarter_id: quarterData.id,
                    action: 'propose',
                    user_id: userId
                })
            })
            const data = await res.json()
            if (data.success) {
                toast.success('KPIs propuestos al cliente')
                setQuarterData(data.quarter)
            } else {
                throw new Error(data.error)
            }
        } catch (e: any) {
            toast.error(e.message)
        }
    }

    // Approve by agency
    const handleApproveAgency = async () => {
        if (!quarterData?.id) return

        try {
            const res = await fetch('/api/admin/kpis/quarter', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    quarter_id: quarterData.id,
                    action: 'approve_agency',
                    user_id: userId
                })
            })
            const data = await res.json()
            if (data.success) {
                toast.success('KPIs aprobados por agencia')
                setQuarterData(data.quarter)
            } else {
                throw new Error(data.error)
            }
        } catch (e: any) {
            toast.error(e.message)
        }
    }

    // Simulate client approval (for testing)
    const handleApproveClient = async () => {
        if (!quarterData?.id) return

        try {
            const res = await fetch('/api/admin/kpis/quarter', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    quarter_id: quarterData.id,
                    action: 'approve_client',
                    user_id: userId
                })
            })
            const data = await res.json()
            if (data.success) {
                toast.success('Aprobación de cliente simulada ✓')
                setQuarterData(data.quarter)
            } else {
                throw new Error(data.error)
            }
        } catch (e: any) {
            toast.error(e.message)
        }
    }

    // Update actual value
    const handleUpdateActual = async (metricId: string, actualValue: number) => {
        try {
            const res = await fetch('/api/admin/kpis/records', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    records: [{ metric_id: metricId, actual_value: actualValue }]
                })
            })
            const data = await res.json()
            if (data.success) {
                const hasError = data.results?.some((r: any) => r.error)
                if (hasError) {
                    console.error('[KPI] Record errors:', data.results)
                    toast.error('Error al guardar valor real')
                } else {
                    toast.success('Valor real guardado ✓')
                }
            } else {
                throw new Error(data.error || 'Error desconocido')
            }
        } catch (e: any) {
            console.error('[KPI] Update actual error:', e)
            toast.error(e.message || 'Error al actualizar')
        }
    }

    // Auto-fill handler for a specific month
    const handleAutoFill = async (month: number) => {
        if (!quarterData?.id || !selectedClientId) return
        setAutoFillLoading(prev => ({ ...prev, [month]: true }))
        try {
            const res = await fetch('/api/admin/kpis/auto-fill', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    client_id: selectedClientId,
                    quarter_id: quarterData.id,
                    month,
                    year: selectedYear
                })
            })
            const data = await res.json()
            if (data.success) {
                setAutoFillResults(prev => ({ ...prev, [month]: data.results }))
                // Update actualValues state with filled values
                const filledMetrics = data.results.filter((r: any) => r.status === 'filled')
                if (filledMetrics.length > 0) {
                    setActualValues(prev => {
                        const updated = { ...prev }
                        filledMetrics.forEach((r: any) => {
                            updated[r.metric_id] = String(r.value)
                        })
                        return updated
                    })
                }
                const { filled, manual, no_integration, errors } = data.summary
                toast.success(`Auto-fill: ${filled} completados, ${manual + no_integration} manuales${errors > 0 ? `, ${errors} errores` : ''}`)
                // Reload config to sync with DB
                await loadConfig()
            } else {
                throw new Error(data.error || 'Error desconocido')
            }
        } catch (e: any) {
            toast.error(e.message || 'Error en auto-fill')
        } finally {
            setAutoFillLoading(prev => ({ ...prev, [month]: false }))
        }
    }

    // Coeficient total for a month
    const getMonthCoefTotal = (month: number): number => {
        return Object.values(configForm[month] || {}).reduce((sum, v) => sum + (parseFloat(v.coeficient) || 0), 0)
    }

    const toggleMonth = (m: number) => {
        setExpandedMonths(prev => ({ ...prev, [m]: !prev[m] }))
    }

    /* ───────────────────────────── Render ───────────────────────────── */

    if (loading) {
        return (
            <DashboardLayout>
                <div className="flex items-center justify-center min-h-[400px]">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
            </DashboardLayout>
        )
    }

    return (
        <DashboardLayout>
            <div className="min-h-screen bg-background p-4 font-sans text-foreground md:p-8">
                <div className="max-w-7xl mx-auto space-y-8">

                    {/* ── Header ── */}
                    <div className="brand-anchor-gradient brand-shadow-strong relative overflow-hidden rounded-[3rem] p-10 md:p-14">
                        <div
                            className="absolute right-0 top-0 h-full w-1/3"
                            style={{ background: 'linear-gradient(to left, color-mix(in srgb, var(--brand-tertiary) 22%, transparent), transparent)' }}
                        />
                        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                            <div className="space-y-3">
                                <div className="flex items-center gap-3">
                                    <div className="brand-primary-solid brand-shadow-soft flex h-10 w-10 items-center justify-center rounded-xl">
                                        <Settings className="h-6 w-6" />
                                    </div>
                                    <span className="text-[11px] font-black uppercase tracking-[0.4em] text-primary">
                                        KPI Configuration Studio
                                    </span>
                                </div>
                                <h1 className="text-3xl md:text-4xl font-black tracking-tight">
                                    Configurar KPIs por Cliente
                                </h1>
                                <p className="max-w-xl text-sm font-medium opacity-80">
                                    Selecciona un cliente, elige el trimestre y configura las metas y coeficientes para cada métrica disponible.
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* ── Client & Quarter Selection ── */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                        {/* Client selector */}
                        <div className="md:col-span-6">
                            <div className="rounded-2xl border border-border bg-card p-1.5 brand-shadow-soft">
                                <Label className="block px-4 pt-2 text-[10px] font-black uppercase tracking-widest text-muted-foreground">Cliente</Label>
                                <div className="relative">
                                    <Users className="absolute left-4 top-3 h-4 w-4 text-muted-foreground" />
                                    <select
                                        value={selectedClientId}
                                        onChange={(e) => {
                                            setSelectedClientId(e.target.value)
                                            setSelectedQuarter(null)
                                            setQuarterData(null)
                                            setAvailableKpis([])
                                            setMonthlyMetrics([])
                                        }}
                                        className="h-12 w-full border-0 bg-transparent pl-10 pr-4 text-sm font-bold text-foreground outline-none focus:ring-0"
                                    >
                                        <option value="">Seleccionar cliente...</option>
                                        {clients.map(c => (
                                            <option key={c.id} value={c.id}>{c.name}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                        </div>

                        {/* Year selector */}
                        <div className="md:col-span-2">
                            <div className="rounded-2xl border border-border bg-card p-1.5 brand-shadow-soft">
                                <Label className="block px-4 pt-2 text-[10px] font-black uppercase tracking-widest text-muted-foreground">Año</Label>
                                <select
                                    value={selectedYear}
                                    onChange={(e) => {
                                        setSelectedYear(parseInt(e.target.value))
                                        setSelectedQuarter(null)
                                    }}
                                    className="h-12 w-full border-0 bg-transparent px-4 text-sm font-bold text-foreground outline-none focus:ring-0"
                                >
                                    {[currentYear - 1, currentYear, currentYear + 1].map(y => (
                                        <option key={y} value={y}>{y}</option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {/* Quarter selector */}
                        <div className="md:col-span-4">
                            <div className="flex h-full items-end gap-2 rounded-2xl border border-border bg-card p-1.5 pb-2.5 brand-shadow-soft">
                                {[1, 2, 3, 4].map(q => {
                                    const existing = allQuarters.find(aq => aq.year === selectedYear && aq.quarter === q)
                                    return (
                                        <button
                                            key={q}
                                            onClick={() => setSelectedQuarter(q)}
                                            disabled={!selectedClientId}
                                            className={cn(
                                                "flex-1 py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all",
                                                selectedQuarter === q
                                                    ? "brand-primary-solid brand-shadow-soft"
                                                    : selectedClientId
                                                        ? "text-muted-foreground hover:bg-accent hover:text-foreground"
                                                        : "cursor-not-allowed text-muted-foreground/60"
                                            )}
                                        >
                                            <div>{QUARTER_LABELS[q]}</div>
                                            {existing && (
                                                <div className={cn(
                                                    "w-1.5 h-1.5 rounded-full mx-auto mt-1",
                                                    existing.status === 'approved' ? "bg-emerald-400" :
                                                        existing.status === 'proposed' ? "bg-amber-400" :
                                                            existing.status === 'rejected' ? "bg-red-400" :
                                                                "bg-slate-300"
                                                )} />
                                            )}
                                        </button>
                                    )
                                })}
                            </div>
                        </div>
                    </div>

                    {/* ── No client selected ── */}
                    {!selectedClientId && (
                        <div className="flex flex-col items-center justify-center py-20 text-center">
                            <div className="brand-icon-chip-soft mb-6 flex h-20 w-20 items-center justify-center rounded-3xl">
                                <Target className="h-10 w-10" />
                            </div>
                            <h3 className="mb-2 text-lg font-bold text-foreground">Selecciona un Cliente</h3>
                            <p className="max-w-md text-sm text-muted-foreground">
                                Elige un cliente arriba para ver sus componentes contratados y configurar los KPIs del trimestre.
                            </p>
                        </div>
                    )}

                    {/* ── No quarter selected ── */}
                    {selectedClientId && !selectedQuarter && (
                        <div className="flex flex-col items-center justify-center py-20 text-center">
                            <div className="brand-primary-soft mb-6 flex h-20 w-20 items-center justify-center rounded-3xl">
                                <BarChart3 className="h-10 w-10 text-primary" />
                            </div>
                            <h3 className="mb-2 text-lg font-bold text-foreground">Selecciona un Trimestre</h3>
                            <p className="text-sm text-muted-foreground">Elige Q1, Q2, Q3 o Q4 para configurar los KPIs.</p>
                        </div>
                    )}

                    {/* ── Loading ── */}
                    {loadingData && (
                        <div className="flex items-center justify-center py-20">
                            <Loader2 className="h-8 w-8 animate-spin text-primary" />
                        </div>
                    )}

                    {/* ── No available KPIs ── */}
                    {!loadingData && selectedClientId && selectedQuarter && availableKpis.length === 0 && (
                        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-8 text-center">
                            <AlertCircle className="w-12 h-12 text-amber-400 mx-auto mb-4" />
                            <h3 className="font-bold text-amber-800 mb-2">Sin KPIs Disponibles</h3>
                            <p className="text-amber-600 text-sm max-w-md mx-auto">
                                Este cliente no tiene componentes contratados con KPIs asignados. Ve al catálogo de componentes y asigna KPIs a los componentes del cliente.
                            </p>
                        </div>
                    )}

                    {/* ── Config Form ── */}
                    {!loadingData && selectedClientId && selectedQuarter && availableKpis.length > 0 && (
                        <div className="space-y-6">

                            {/* Status & Actions Bar */}
                            <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 brand-shadow-soft md:flex-row md:items-center md:justify-between">
                                <div className="flex items-center gap-4">
                                    {quarterData ? (
                                        <>
                                            <span className={cn(
                                                "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold",
                                                quarterData.status === 'approved' ? "bg-emerald-50 text-emerald-700 border border-emerald-200" :
                                                    quarterData.status === 'proposed' ? "bg-amber-50 text-amber-700 border border-amber-200" :
                                                        quarterData.status === 'rejected' ? "bg-red-50 text-red-700 border border-red-200" :
                                                            "bg-muted text-muted-foreground border border-border"
                                            )}>
                                                {quarterData.status === 'approved' && <CheckCircle2 className="w-3.5 h-3.5" />}
                                                {quarterData.status === 'proposed' && <Clock className="w-3.5 h-3.5" />}
                                                {quarterData.status === 'rejected' && <XCircle className="w-3.5 h-3.5" />}
                                                {quarterData.status === 'draft' && <Clock className="w-3.5 h-3.5" />}
                                                {quarterData.status?.toUpperCase() || 'BORRADOR'}
                                            </span>
                                            {quarterData.approved_by_client && (
                                                <span className="text-[10px] font-bold text-green-600">✓ Cliente</span>
                                            )}
                                            {quarterData.approved_by_agency && (
                                                <span className="text-[10px] font-bold text-green-600">✓ Agencia</span>
                                            )}
                                        </>
                                    ) : (
                                        <span className="text-sm font-medium text-muted-foreground">Nuevo trimestre — aún no guardado</span>
                                    )}
                                    {budget && (
                                        <span className="text-xs text-muted-foreground">
                                            Presupuesto: <span className="font-bold text-foreground">${budget.total_budget?.toLocaleString()} {budget.currency || 'USD'}</span>
                                        </span>
                                    )}
                                </div>
                                <div className="flex items-center gap-2">
                                    {quarterData && quarterData.status === 'draft' && (
                                        <Button
                                            onClick={handlePropose}
                                            className="bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-bold text-xs h-10 px-5"
                                        >
                                            <Send className="w-4 h-4 mr-2" /> Proponer al Cliente
                                        </Button>
                                    )}
                                    {quarterData && quarterData.status === 'proposed' && !quarterData.approved_by_agency && (
                                        <Button
                                            onClick={handleApproveAgency}
                                            className="bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl font-bold text-xs h-10 px-5"
                                        >
                                            <CheckCircle2 className="w-4 h-4 mr-2" /> Aprobar Agencia
                                        </Button>
                                    )}
                                    {quarterData && !quarterData.approved_by_client && (
                                        <Button
                                            onClick={handleApproveClient}
                                            title="Simular aprobación del cliente (solo para pruebas)"
                                            className="brand-primary-solid rounded-xl border border-dashed border-primary/40 px-5 text-xs font-bold"
                                        >
                                            <CheckCircle2 className="w-4 h-4 mr-2" /> ✦ Aprobar x Cliente
                                        </Button>
                                    )}
                                    <Button
                                        onClick={handleSave}
                                        disabled={saving}
                                        className="brand-anchor rounded-xl px-6 text-xs font-bold brand-shadow-soft"
                                    >
                                        {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                                        Guardar KPIs
                                    </Button>
                                </div>
                            </div>

                            {/* Available KPIs summary */}
                            <div className="dashboard-accent-surface rounded-2xl p-5">
                                <h4 className="mb-3 text-xs font-black uppercase tracking-widest text-primary">
                                    KPIs Disponibles ({availableKpis.length} de componentes contratados)
                                </h4>
                                <div className="flex flex-wrap gap-2">
                                    {availableKpis.map(kpi => (
                                        <span
                                            key={kpi.id}
                                            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-[11px] font-bold text-foreground brand-shadow-soft"
                                        >
                                            <span className={cn(
                                                "w-1.5 h-1.5 rounded-full",
                                                kpi.kpi_class === 'GROWTH' ? "bg-emerald-400" : "bg-primary"
                                            )} />
                                            {kpi.metric}
                                            <span className="text-[9px] text-muted-foreground">
                                                {kpi.service_components?.name ? `(${kpi.service_components.name})` : ''}
                                            </span>
                                        </span>
                                    ))}
                                </div>
                            </div>

                            {/* Audit Log Timeline */}
                            {auditLogs.length > 0 && (
                                <div className="dashboard-muted-surface rounded-2xl p-5">
                                    <h4 className="mb-4 flex items-center gap-2 text-sm font-black uppercase tracking-widest text-foreground">
                                        <History className="h-4 w-4 text-muted-foreground" />
                                        Historial de Cambios
                                    </h4>
                                    <div className="space-y-4 pl-2">
                                        {auditLogs.map((log, idx) => {
                                            const isLast = idx === auditLogs.length - 1

                                            // Determine visual styling and copy based on action type
                                            let icon = <Clock className="w-4 h-4 text-muted-foreground" />
                                            let title = log.action
                                            let color = "bg-muted text-muted-foreground border-border"

                                            switch (log.action) {
                                                case 'quarter_created':
                                                    icon = <Target className="w-4 h-4 text-primary" />
                                                    title = "KPIs Configurados Inicialmente"
                                                    color = "brand-primary-soft"
                                                    break
                                                case 'quarter_proposed':
                                                    icon = <Send className="w-4 h-4 text-amber-500" />
                                                    title = "Propuesta enviada al cliente"
                                                    color = "bg-amber-50 border-amber-200"
                                                    break
                                                case 'client_approved':
                                                    icon = <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                                                    title = "KPIs Aprobados por el Cliente"
                                                    color = "bg-emerald-50 border-emerald-200"
                                                    break
                                                case 'agency_approved':
                                                    icon = <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                                                    title = "KPIs Aprobados por la Agencia"
                                                    color = "bg-emerald-50 border-emerald-200"
                                                    break
                                                case 'quarter_rejected':
                                                    icon = <XCircle className="w-4 h-4 text-red-500" />
                                                    title = "Propuesta Rechazada"
                                                    color = "bg-red-50 border-red-200"
                                                    break
                                                case 'targets_modified':
                                                    icon = <Settings className="w-4 h-4 text-primary" />
                                                    title = "Metas de KPIs Modificadas"
                                                    color = "brand-primary-soft"
                                                    break
                                                case 'actuals_updated':
                                                    icon = <BarChart3 className="w-4 h-4 text-foreground" />
                                                    title = "Valores Reales Actualizados"
                                                    color = "dashboard-muted-surface"
                                                    break
                                                case 'auto_fill_run':
                                                    icon = <Sparkles className="w-4 h-4 text-primary" />
                                                    title = "Carga Automática de Datos"
                                                    color = "brand-accent-gradient"
                                                    break
                                            }

                                            return (
                                                <div key={log.id} className="relative flex gap-4">
                                                    {!isLast && (
                                                        <div className="absolute bottom-[-16px] left-4 top-8 w-[2px] bg-border" />
                                                    )}
                                                    <div className={cn("w-8 h-8 rounded-full border flex items-center justify-center shrink-0 z-10", color)}>
                                                        {icon}
                                                    </div>
                                                    <div className="flex-1 pb-1 pt-1.5">
                                                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-1">
                                                            <strong className="text-sm text-foreground">{title}</strong>
                                                            <time className="whitespace-nowrap text-xs font-medium text-muted-foreground">
                                                                {new Date(log.created_at).toLocaleString('es-CO', {
                                                                    day: 'numeric', month: 'long', year: 'numeric',
                                                                    hour: '2-digit', minute: '2-digit'
                                                                })}
                                                            </time>
                                                        </div>
                                                        <div className="text-xs text-muted-foreground">
                                                            por <span className="font-semibold text-foreground">{log.user_email || 'Sistema Automático'}</span>
                                                        </div>
                                                        {log.details?.comment && (
                                                            <div className="mt-2 rounded border border-border bg-card/70 p-2 text-sm italic text-foreground">
                                                                &quot;{log.details.comment}&quot;
                                                            </div>
                                                        )}
                                                        {log.details?.metrics_changed?.length > 0 && (
                                                            <div className="mt-2 text-xs text-muted-foreground">
                                                                {log.details.metrics_changed.length} métricas actualizadas
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            )
                                        })}
                                    </div>
                                </div>
                            )}

                            {/* Monthly Config Accordion */}
                            <div className="space-y-4">
                                {getQuarterMonths(selectedQuarter).map((month, monthIdx) => {
                                    const isExpanded = expandedMonths[month] !== false
                                    const coefTotal = getMonthCoefTotal(month)
                                    const isOverWeight = coefTotal > 1.001
                                    const isUnderWeight = coefTotal < 0.999 && coefTotal > 0

                                    return (
                                        <div key={month} className="overflow-hidden rounded-2xl border border-border bg-card brand-shadow-soft">
                                            {/* Month Header */}
                                            <div
                                                onClick={() => toggleMonth(month)}
                                                className="flex w-full cursor-pointer items-center justify-between p-5 text-left transition-colors hover:bg-muted/40"
                                            >
                                                <div className="flex items-center gap-4">
                                                    <div className={cn(
                                                        "flex h-10 w-10 items-center justify-center rounded-xl text-sm font-bold",
                                                        monthIdx === 0 ? "brand-primary-solid" :
                                                            monthIdx === 1 ? "brand-anchor" :
                                                                "brand-surface-soft"
                                                    )}>
                                                        {MONTH_NAMES[month].slice(0, 3).toUpperCase()}
                                                    </div>
                                                    <div>
                                                        <h4 className="font-bold text-foreground">{MONTH_NAMES[month]} {selectedYear}</h4>
                                                        <p className="text-xs text-muted-foreground">
                                                            {Object.values(configForm[month] || {}).filter(v => parseFloat(v.target_value) > 0).length} métricas configuradas
                                                        </p>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-4">
                                                    {/* Auto-Fill Button */}
                                                    {quarterData && (
                                                        <button
                                                            onClick={(e) => {
                                                                e.stopPropagation()
                                                                handleAutoFill(month)
                                                            }}
                                                            disabled={!!autoFillLoading[month]}
                                                            className={cn(
                                                                "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all",
                                                                autoFillLoading[month]
                                                                    ? "brand-primary-soft cursor-wait opacity-70"
                                                                    : "brand-primary-solid brand-shadow-soft hover:opacity-90"
                                                            )}
                                                            title="Auto-llenar valores reales desde integraciones"
                                                        >
                                                            {autoFillLoading[month]
                                                                ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Procesando...</>
                                                                : <><Sparkles className="w-3.5 h-3.5" /> Traer valores reales</>
                                                            }
                                                        </button>
                                                    )}
                                                    <div className="text-right">
                                                        <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Σ Coef.</div>
                                                        <div className={cn(
                                                            "text-lg font-black",
                                                            isOverWeight ? "text-red-600" :
                                                                Math.abs(coefTotal - 1.0) < 0.001 ? "text-emerald-600" :
                                                                    isUnderWeight ? "text-amber-600" :
                                                                        "text-muted-foreground"
                                                        )}>
                                                            {(coefTotal * 100).toFixed(0)}%
                                                        </div>
                                                    </div>
                                                    <ChevronDown className={cn(
                                                        "h-5 w-5 text-muted-foreground transition-transform",
                                                        isExpanded && "rotate-180"
                                                    )} />
                                                </div>
                                            </div>

                                            {/* Metrics Table */}
                                            {isExpanded && (
                                                <div className="border-t border-border">
                                                    {(isOverWeight || isUnderWeight) && (
                                                        <div className={cn(
                                                            "px-5 py-2 text-xs font-bold flex items-center gap-2",
                                                            isOverWeight ? "bg-red-50 text-red-600" : "bg-amber-50 text-amber-600"
                                                        )}>
                                                            <AlertCircle className="w-3.5 h-3.5" />
                                                            {isOverWeight
                                                                ? `Los coeficientes suman más de 100% (${(coefTotal * 100).toFixed(0)}%)`
                                                                : `Los coeficientes suman ${(coefTotal * 100).toFixed(0)}% — deberían sumar 100%`
                                                            }
                                                        </div>
                                                    )}
                                                    <div className="overflow-x-auto">
                                                        <table className="w-full text-sm">
                                                            <thead>
                                                                <tr className="bg-muted/60">
                                                                    <th className="px-5 py-3 text-left text-[10px] font-black uppercase tracking-widest text-muted-foreground">Métrica</th>
                                                                    <th className="px-3 py-3 text-left text-[10px] font-black uppercase tracking-widest text-muted-foreground w-24">Clase</th>
                                                                    <th className="px-3 py-3 text-left text-[10px] font-black uppercase tracking-widest text-muted-foreground w-24">Tipo</th>
                                                                    <th className="px-3 py-3 text-center text-[10px] font-black uppercase tracking-widest text-muted-foreground w-28">Coeficiente</th>
                                                                    <th className="px-3 py-3 text-center text-[10px] font-black uppercase tracking-widest text-muted-foreground w-32">Meta</th>
                                                                    {quarterData && (
                                                                        <th className="px-3 py-3 text-center text-[10px] font-black uppercase tracking-widest text-muted-foreground w-32">Real</th>
                                                                    )}
                                                                    <th className="px-3 py-3 text-left text-[10px] font-black uppercase tracking-widest text-muted-foreground">Fuente</th>
                                                                </tr>
                                                            </thead>
                                                            <tbody className="divide-y divide-border/60">
                                                                {availableKpis.map(kpi => {
                                                                    const formVals = configForm[month]?.[kpi.id] || { coeficient: '0', target_value: '' }
                                                                    const existingMetric = monthlyMetrics.find(m => m.component_kpi_id === kpi.id && m.month === month)

                                                                    return (
                                                                        <tr key={kpi.id} className="transition-colors hover:bg-accent/30">
                                                                            <td className="px-5 py-3">
                                                                                <span className="text-xs font-bold text-foreground">{kpi.metric}</span>
                                                                                {kpi.service_components?.name && (
                                                                                    <p className="mt-0.5 text-[10px] text-muted-foreground">{kpi.service_components.name}</p>
                                                                                )}
                                                                            </td>
                                                                            <td className="px-3 py-3">
                                                                                <span className={cn(
                                                                                    "rounded-full px-2 py-0.5 text-[10px] font-black uppercase",
                                                                                    kpi.kpi_class === 'GROWTH' ? "bg-emerald-50 text-emerald-600" : "brand-primary-soft text-primary"
                                                                                )}>
                                                                                    {kpi.kpi_class || '—'}
                                                                                </span>
                                                                            </td>
                                                                            <td className="px-3 py-3 text-xs text-muted-foreground">{kpi.data_type || '—'}</td>
                                                                            <td className="px-3 py-3 text-center">
                                                                                <select
                                                                                    value={formVals.coeficient}
                                                                                    onChange={(e) => {
                                                                                        setConfigForm(prev => ({
                                                                                            ...prev,
                                                                                            [month]: {
                                                                                                ...prev[month],
                                                                                                [kpi.id]: { ...formVals, coeficient: e.target.value }
                                                                                            }
                                                                                        }))
                                                                                    }}
                                                                                    className="brand-field h-8 w-20 rounded-lg border text-center text-xs font-bold focus:outline-none"
                                                                                >
                                                                                    {COEFICIENT_OPTIONS.map(opt => (
                                                                                        <option key={opt} value={opt}>{(parseFloat(opt) * 100).toFixed(0)}%</option>
                                                                                    ))}
                                                                                </select>
                                                                            </td>
                                                                            <td className="px-3 py-3 text-center">
                                                                                <Input
                                                                                    type="number"
                                                                                    placeholder="Meta"
                                                                                    value={formVals.target_value}
                                                                                    onChange={(e) => {
                                                                                        setConfigForm(prev => ({
                                                                                            ...prev,
                                                                                            [month]: {
                                                                                                ...prev[month],
                                                                                                [kpi.id]: { ...formVals, target_value: e.target.value }
                                                                                            }
                                                                                        }))
                                                                                    }}
                                                                                    className="brand-field h-8 w-28 rounded-lg border text-center text-xs font-bold focus:outline-none"
                                                                                />
                                                                            </td>
                                                                            {quarterData && (
                                                                                <td className="px-3 py-3 text-center">
                                                                                    {(() => {
                                                                                        const metricId = existingMetric?.id != null ? String(existingMetric.id) : null
                                                                                        return (
                                                                                            <Input
                                                                                                type="number"
                                                                                                placeholder="—"
                                                                                                value={metricId != null ? (actualValues[metricId] ?? '') : ''}
                                                                                                onChange={(e) => {
                                                                                                    if (metricId != null) {
                                                                                                        setActualValues(prev => ({ ...prev, [metricId]: e.target.value }))
                                                                                                    }
                                                                                                }}
                                                                                                onBlur={(e) => {
                                                                                                    if (metricId != null && e.target.value !== '') {
                                                                                                        handleUpdateActual(metricId, parseFloat(e.target.value))
                                                                                                    }
                                                                                                }}
                                                                                                disabled={metricId == null}
                                                                                                title={metricId == null ? 'Guarda primero los KPIs para habilitar este campo' : ''}
                                                                                                className="brand-field h-8 w-28 rounded-lg border bg-muted text-center text-xs font-bold disabled:cursor-not-allowed disabled:opacity-40 focus:outline-none"
                                                                                            />
                                                                                        )
                                                                                    })()}
                                                                                </td>
                                                                            )}
                                                                            <td className="px-3 py-3 text-xs text-muted-foreground">{kpi.source || '—'}</td>
                                                                        </tr>
                                                                    )
                                                                })}
                                                            </tbody>
                                                        </table>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    )
                                })}
                            </div>

                            {/* Bottom Save Button */}
                            <div className="flex justify-end gap-3 pt-4">
                                {quarterData && quarterData.status === 'draft' && (
                                    <Button
                                        onClick={handlePropose}
                                        className="bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-bold h-12 px-8"
                                    >
                                        <Send className="w-4 h-4 mr-2" /> Proponer al Cliente
                                    </Button>
                                )}
                                <Button
                                    onClick={handleSave}
                                    disabled={saving}
                                    className="brand-anchor rounded-xl px-8 font-bold brand-shadow-medium"
                                >
                                    {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                                    Guardar KPIs del Trimestre
                                </Button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </DashboardLayout>
    )
}
