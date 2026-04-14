'use client'

import React, { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ColumnDef } from '@tanstack/react-table'
import { toast } from 'react-hot-toast'
import { useTranslations } from 'next-intl'
import DashboardLayout from '@/components/DashboardLayout'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { LifeBuoy, Clock, AlertTriangle, AlertCircle, Plus, RefreshCcw, ChevronsUpDown, Home, ChevronRight, Eye } from 'lucide-react'
import { DataTable, DateCell } from '@/components/DataTable'
import TicketModal from '@/components/TicketModal'
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem } from '@/components/ui/command'

type Role =
  | 'Administrador'
  | 'Agente'
  | 'Cliente'
  | 'administrador'
  | 'agente'
  | 'cliente'

interface Me {
  id: string
  name: string
  email: string
  role: Role
  company_id?: string | null
  dashboardMenuPermissions?: Record<string, 'VER' | 'EDITAR_LIMITADO' | 'EDITAR_TOTAL'>
}

type TicketStatus =
  | 'ABIERTO'
  | 'EN PROGRESO'
  | 'ESPERA AGENTE'
  | 'ESPERA CLIENTE'
  | 'SOLUCIONADO'
  | 'APROBADO CLIENTE'
  | 'CERRADO'

interface Ticket {
  id: string
  ticket_number: string
  title: string
  description?: string
  priority: 'Crítica' | 'Alta' | 'Media' | 'Baja'
  status: TicketStatus
  category: string
  company_name?: string
  company_id?: string
  created_at: string
  sla_due_date?: string | null
  resolved_at?: string | null
  closed_at?: string | null
  assigned_to_name?: string
  assigned_to_user_id?: string
}

interface SupportStats {
  openTickets: number
  inProgressTickets: number
  breachedTickets: number
  actionRequiredTickets: number
}

const normalizarPrioridad = (priority: string | null | undefined) => {
  return (priority || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
}

const getFechaBaseCalendario = (created_at: string): Date => {
  const datePart = created_at.slice(0, 10)
  const [y, m, d] = datePart.split('-').map(Number)
  if (!y || !m || !d) return new Date(created_at)
  return new Date(y, m - 1, d)
}

const ESTADOS_ACTIVOS: TicketStatus[] = [
  'ABIERTO',
  'EN PROGRESO',
  'ESPERA AGENTE',
  'ESPERA CLIENTE'
]

const ESTADOS_INACTIVOS: TicketStatus[] = [
  'SOLUCIONADO',
  'APROBADO CLIENTE',
  'CERRADO'
]


export const calcularFechaResolucion = (created_at: string, priority: string): string => {
  const fechaBase = getFechaBaseCalendario(created_at)
  const p = normalizarPrioridad(priority)

  const dias =
    p === 'critica' ? 1 :
      p === 'alta' ? 2 :
        p === 'media' ? 3 :
          6

  const fechaSLA = new Date(
    fechaBase.getFullYear(),
    fechaBase.getMonth(),
    fechaBase.getDate() + dias
  )

  return fechaSLA.toISOString()
}

const diffDiasCalendario = (fechaSLA: Date, ahora: Date = new Date()) => {
  const soloFechaSLA = new Date(
    fechaSLA.getFullYear(),
    fechaSLA.getMonth(),
    fechaSLA.getDate()
  )

  const soloHoy = new Date(
    ahora.getFullYear(),
    ahora.getMonth(),
    ahora.getDate()
  )

  const diffMs = soloFechaSLA.getTime() - soloHoy.getTime()
  return Math.round(diffMs / (1000 * 60 * 60 * 24))
}

const getFechaSLAReal = (t: Ticket): Date => {
  const raw = t.sla_due_date
    ? t.sla_due_date.slice(0, 10)
    : calcularFechaResolucion(t.created_at, t.priority).slice(0, 10)

  const [y, m, d] = raw.split('-').map(Number)
  return new Date(y, m - 1, d)
}



function CardInteractive({
  title,
  count,
  color,
  active,
  icon: Icon,
  onClick,
  tooltipText,
  clickText,
  activeLabel,
}: {
  title: string
  count: number
  color: 'yellow' | 'blue' | 'red' | 'purple'
  active?: boolean
  icon: React.ElementType
  onClick: () => void
  tooltipText: string
  clickText: string
  activeLabel: string
}) {
  const bgColorMap = {
    yellow: 'bg-yellow-100',
    blue: 'bg-blue-100',
    red: 'bg-red-100',
    purple: 'bg-purple-100',
  } as const

  const textColorMap = {
    yellow: 'text-yellow-700',
    blue: 'text-blue-700',
    red: 'text-red-700',
    purple: 'text-purple-700',
  } as const

  const ringColorMap = {
    yellow: 'hover:ring-yellow-200',
    blue: 'hover:ring-blue-200',
    red: 'hover:ring-red-200',
    purple: 'hover:ring-purple-200',
  } as const

  const activeRingMap = {
    yellow: 'ring-yellow-200',
    blue: 'ring-blue-200',
    red: 'ring-red-200',
    purple: 'ring-purple-200',
  } as const

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={!!active}
      className={`group relative text-left w-full bg-white border rounded-2xl p-4
      shadow-sm transition-all cursor-pointer
      hover:-translate-y-[1px] hover:shadow-md hover:ring-2 ${ringColorMap[color]}
      ${active ? `border-blue-400 ring-2 ${activeRingMap[color]}` : 'border-gray-200'}
      `}
      title={tooltipText}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide">
            {title}
          </p>

          <p className="text-3xl font-bold text-gray-900 mt-2 leading-none">
            {count}
          </p>

          <div className="mt-2 flex items-center gap-1 text-xs text-gray-500">
            <span className="opacity-80">{clickText}</span>
            <ChevronRight className="w-4 h-4 opacity-60 group-hover:translate-x-[2px] transition-transform" />
          </div>
        </div>

        <div className={`${bgColorMap[color]} p-2 rounded-full shrink-0`}>
          <Icon className={`w-5 h-5 ${textColorMap[color]} group-hover:scale-110 transition-transform`} />
        </div>
      </div>

      {active && (
        <div className="absolute -top-2 -right-2 bg-blue-600 text-white text-[10px] px-2 py-1 rounded-full shadow">
          {activeLabel}
        </div>
      )}
    </button>
  )
}

type KpiFilter = '' | 'ACTIVOS' | 'EN_PROGRESO' | 'VENCIDOS' | 'ACCION'

export default function SupportPage() {
  const t = useTranslations('support')
  const tCommon = useTranslations('common')
  const [me, setMe] = useState<Me | null>(null)
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [supportPermission, setSupportPermission] = useState<'VER' | 'EDITAR_LIMITADO' | 'EDITAR_TOTAL' | null>(null)

  const columns = useMemo<ColumnDef<Ticket>[]>(() => [
    {
      accessorKey: 'ticket_number',
      header: t('table.ticket'),
      cell: ({ row }) => {
        const tObj = row.original
        return (
          <div>
            <div className="font-semibold text-gray-900">{tObj.ticket_number}</div>
            <div className="text-sm text-gray-600">{tObj.title}</div>
          </div>
        )
      }
    },
    {
      accessorKey: 'status',
      header: t('table.status'),
      cell: ({ getValue }) => {
        const val = getValue() as TicketStatus
        const colorMap: Record<TicketStatus, string> = {
          ABIERTO: 'bg-amber-100 text-amber-800 border-amber-300',
          'EN PROGRESO': 'bg-sky-100 text-sky-800 border-sky-300',
          'ESPERA AGENTE': 'bg-indigo-100 text-indigo-800 border-indigo-300',
          'ESPERA CLIENTE': 'bg-violet-100 text-violet-800 border-violet-300',
          SOLUCIONADO: 'bg-emerald-100 text-emerald-800 border-emerald-300',
          'APROBADO CLIENTE': 'bg-emerald-100 text-emerald-800 border-emerald-300',
          CERRADO: 'bg-red-100 text-red-700 border-red-300'
        }

        let label = t(`table.statusValues.${val}`)
        // Fallback or specific logic
        if (val === 'APROBADO CLIENTE') label = t('table.statusValues.SOLUCIONADO')

        return (
          <div className="max-w-[180px] text-center break-words">
            <Badge className={`${colorMap[val]} text-xs font-medium px-3 py-1`}>
              {label}
            </Badge>
          </div>
        )
      }
    },
    { accessorKey: 'category', header: t('table.category') },
    { accessorKey: 'subcategory', header: t('table.subcategory') || 'Caso de Soporte' },
    { accessorKey: 'company_name', header: t('table.company') },
    { accessorKey: 'assigned_to_name', header: t('table.assignedTo') },
    {
      accessorKey: 'created_at',
      header: t('table.createdAt'),
      cell: ({ row }) => <DateCell value={row.original.created_at} />
    },
    {
      accessorKey: 'sla_due_date',
      header: t('table.resolutionDate'),
      cell: ({ row }) => {
        const tObj = row.original

        const esFinal = ['SOLUCIONADO', 'APROBADO CLIENTE', 'CERRADO'].includes(tObj.status)
        const fechaSLA = getFechaSLAReal(tObj)
        let fechaMostrar: Date

        if (tObj.status === 'SOLUCIONADO' && tObj.resolved_at) {
          fechaMostrar = new Date(tObj.resolved_at)
        } else if (tObj.status === 'CERRADO' && tObj.closed_at) {
          fechaMostrar = new Date(tObj.closed_at)
        } else if (tObj.status === 'APROBADO CLIENTE' && tObj.resolved_at) {
          fechaMostrar = new Date(tObj.resolved_at)
        } else {
          fechaMostrar = fechaSLA
        }

        const estadosEspera = ['ESPERA CLIENTE', 'ESPERA AGENTE']
        const vencible = ['ABIERTO', 'EN PROGRESO', 'ESPERA AGENTE', 'ESPERA CLIENTE'].includes(tObj.status)
        const diffDias = diffDiasCalendario(fechaSLA)
        const diffAbs = Math.abs(diffDias)
        const vencido = !esFinal && vencible && diffDias < 0

        let textoDias = ''
        if (!esFinal) {
          if (diffDias > 2) textoDias = t('table.daysRemaining', { days: diffDias - 1 })
          else if (diffDias === 2) textoDias = t('table.twoDaysRemaining')
          else if (diffDias === 1) textoDias = t('table.oneDayRemaining')
          else if (diffDias === 0) textoDias = t('table.lastDay')
          else if (diffDias < 0) textoDias = t('table.daysOverdue', { days: diffAbs })
        }

        return (
          <div className={`text-sm ${vencido ? 'text-red-600 font-semibold' : 'text-gray-600'}`}>
            {!esFinal && vencido && (
              <Badge className="bg-red-100 text-red-800 border-red-200 text-xs mr-2">
                {t('table.overdueBadge')}
              </Badge>
            )}
            <DateCell value={fechaMostrar.toISOString()} />
            {!esFinal && textoDias && (
              <p className="text-xs text-gray-500 mt-1">{textoDias}</p>
            )}
          </div>
        )
      }
    }
  ], [t])

  const [loading, setLoading] = useState(true)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [search, setSearch] = useState('')
  const [companyId, setCompanyId] = useState<string>('')
  const [agentId, setAgentId] = useState<string>('')
  const [conditionFilter, setConditionFilter] = useState<'ACTIVO' | 'INACTIVO' | ''>('')
  const [statusFilter, setStatusFilter] = useState<TicketStatus | ''>('')
  type KpiFilter = '' | 'ACTIVOS' | 'EN_PROGRESO' | 'VENCIDOS' | 'ACCION'
  const [kpiFilter, setKpiFilter] = useState<KpiFilter>('')

  const [stats, setStats] = useState<SupportStats>({
    openTickets: 0,
    inProgressTickets: 0,
    breachedTickets: 0,
    actionRequiredTickets: 0
  })

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          (target as any).isContentEditable)

      if (isTyping) return

      if (e.key === 'Escape') {
        setKpiFilter('')
        return
      }

      if (e.key === '1') setKpiFilter(prev => (prev === 'ACTIVOS' ? '' : 'ACTIVOS'))
      if (e.key === '2') setKpiFilter(prev => (prev === 'EN_PROGRESO' ? '' : 'EN_PROGRESO'))
      if (e.key === '3') setKpiFilter(prev => (prev === 'VENCIDOS' ? '' : 'VENCIDOS'))
      if (e.key === '4') setKpiFilter(prev => (prev === 'ACCION' ? '' : 'ACCION'))
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    (async () => {
      try {
        setLoading(true)

        const meRes = await fetch('/api/auth/me')
        if (meRes.status === 401) {
          toast.error(t('messages.sessionExpired'))
          window.location.href = '/login'
          return
        }

        const meData = await meRes.json()
        const rawRole = (meData?.user?.role || meData?.role || '').toLowerCase()

        const normalizedRole =
          ['administrador', 'admin', 'super_admin', 'agency_admin', 'company_admin'].includes(rawRole)
            ? 'Administrador'
            : ['agente', 'agent', 'support_agent', 'support_manager'].includes(rawRole)
              ? 'Agente'
              : 'Cliente'

        const session: Me = {
          id: meData?.user?.id ?? meData?.id,
          name: meData?.user?.name ?? meData?.name,
          email: meData?.user?.email ?? meData?.email,
          role: normalizedRole as Role,
          company_id: meData?.user?.companyId ?? meData?.companyId ?? null,
          dashboardMenuPermissions: meData?.user?.dashboardMenuPermissions ?? meData?.dashboardMenuPermissions ?? {}
        }

        setMe(session)
        const menuPermissionMap = session.dashboardMenuPermissions || {}
        setSupportPermission(menuPermissionMap.support || null)

        const res = await fetch('/api/tickets')
        const data = await res.json()

        let normalized: Ticket[] = (data.tickets || []).map((t: any) => ({
          ...t,
          status: (t.status || '').toUpperCase() as TicketStatus,
          company_id: t.company_id ?? null,
          assigned_to_user_id: t.assigned_to_user_id ?? null
        }))

        if (normalizedRole === 'Agente' && session.id) {
          normalized = normalized.filter(t => t.assigned_to_user_id === session.id)
        }

        setTickets(normalized)
        calculateStats(normalized)

      } catch {
        toast.error(t('messages.loadingError'))
      } finally {
        setLoading(false)
      }
    })()
  }, [])

  const isAdmin = me?.role === 'Administrador' || me?.role === 'administrador'
  const isAgent = me?.role === 'Agente' || me?.role === 'agente'
  const isStaff = isAdmin || isAgent
  const hasExplicitMenuConfig = Object.keys(me?.dashboardMenuPermissions || {}).length > 0
  const isSupportReadOnly = !isAdmin && hasExplicitMenuConfig && supportPermission === 'VER'

  const companiesFromTickets = useMemo(() => {
    const map = new Map<string, string>()
    for (const t of tickets) {
      if (t.company_id && t.company_name && !map.has(t.company_id)) {
        map.set(t.company_id, t.company_name)
      }
    }
    return [{ id: '', name: t('filters.allCompanies') }, ...Array.from(map, ([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name))]

  }, [tickets])

  const agentsFromTickets = useMemo(() => {
    const map = new Map<string, string>()
    for (const t of tickets) {
      if (t.assigned_to_user_id && t.assigned_to_name && !map.has(t.assigned_to_user_id)) {
        map.set(t.assigned_to_user_id, t.assigned_to_name)
      }
    }
    return [{ user_id: '', agent_name: t('filters.allAgents') }, ...Array.from(map, ([user_id, agent_name]) => ({ user_id, agent_name })).sort((a, b) => a.agent_name.localeCompare(b.agent_name))]

  }, [tickets])

  const estadosDisponibles = useMemo<TicketStatus[]>(() => {
    if (conditionFilter === 'ACTIVO') return ESTADOS_ACTIVOS
    if (conditionFilter === 'INACTIVO') return ESTADOS_INACTIVOS
    return [...ESTADOS_ACTIVOS, ...ESTADOS_INACTIVOS]
  }, [conditionFilter])

  const calculateStats = (data: Ticket[]) => {
    const actionRequiredStatuses: TicketStatus[] = ['ESPERA CLIENTE', 'ESPERA AGENTE']

    const breached = data.filter((t) => {
      const esFinal = ['SOLUCIONADO', 'APROBADO CLIENTE', 'CERRADO'].includes(t.status)
      const vencible = ['ABIERTO', 'EN PROGRESO', 'ESPERA AGENTE', 'ESPERA CLIENTE'].includes(t.status)

      const fechaSLA = t.sla_due_date
        ? new Date(t.sla_due_date)
        : new Date(calcularFechaResolucion(t.created_at, t.priority))

      const diffDias = diffDiasCalendario(fechaSLA)

      return !esFinal && vencible && diffDias < 0
    }).length

    setStats({
      openTickets: data.filter(t => ESTADOS_ACTIVOS.includes(t.status)).length,
      inProgressTickets: data.filter(t => t.status === 'EN PROGRESO').length,
      breachedTickets: breached,
      actionRequiredTickets: data.filter(t => ['ESPERA CLIENTE', 'ESPERA AGENTE'].includes(t.status)).length
    })
  }

  const filteredTickets = useMemo(() => {
    let base = [...tickets]

    if (kpiFilter === 'ACTIVOS') {
      base = base.filter((t) => ESTADOS_ACTIVOS.includes(t.status))
    }

    if (kpiFilter === 'EN_PROGRESO') {
      base = base.filter((t) => t.status === 'EN PROGRESO')
    }

    if (kpiFilter === 'ACCION') {
      base = base.filter((t) =>
        ['ESPERA CLIENTE', 'ESPERA AGENTE'].includes(t.status)
      )
    }

    if (kpiFilter === 'VENCIDOS') {
      base = base.filter((t) => {
        const fechaSLA = t.sla_due_date
          ? new Date(t.sla_due_date)
          : new Date(calcularFechaResolucion(t.created_at, t.priority))

        const esFinal = ['SOLUCIONADO', 'APROBADO CLIENTE', 'CERRADO'].includes(t.status)
        const vencible = ['ABIERTO', 'EN PROGRESO', 'ESPERA AGENTE', 'ESPERA CLIENTE'].includes(t.status)
        const diffDias = diffDiasCalendario(fechaSLA)
        return !esFinal && vencible && diffDias < 0
      })
    }

    if (conditionFilter === 'ACTIVO') {
      base = base.filter((t) => ESTADOS_ACTIVOS.includes(t.status))
    }

    if (conditionFilter === 'INACTIVO') {
      base = base.filter((t) => ESTADOS_INACTIVOS.includes(t.status))
    }

    if (statusFilter) {
      base = base.filter((t) => t.status === statusFilter)
    }

    if (companyId) {
      base = base.filter(t => t.company_id === companyId)
    }

    if (agentId) {
      base = base.filter(t => t.assigned_to_user_id === agentId)
    }

    if (search.trim()) {
      const q = search.toLowerCase()
      base = base.filter(t =>
        t.ticket_number?.toLowerCase().includes(q) ||
        t.title?.toLowerCase().includes(q) ||
        t.company_name?.toLowerCase().includes(q)
      )
    }
    return base
  }, [tickets, kpiFilter, conditionFilter, statusFilter, companyId, agentId, search])

  const clearFilters = () => {
    setSearch('')
    setAgentId('')
    setCompanyId('')
    setConditionFilter('')
    setStatusFilter('')
    setKpiFilter('')
  }


  const handleRowClick = (ticket: Ticket) => {
    window.location.href = `/dashboard/support/ticket/${ticket.id}`
  }

  const handleTicketCreated = async (newTicket: Ticket) => {
    newTicket.status = newTicket.status.toUpperCase() as TicketStatus

    setTickets(prev => [newTicket, ...prev])
    setTimeout(() => calculateStats([newTicket, ...tickets]), 100)
  }

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-full overflow-hidden">

        {/* BREADCRUMB */}
        <nav className="text-sm text-gray-500 mb-1 flex items-center gap-2">
          <Link href="/dashboard" className="flex items-center gap-1 hover:text-blue-600">
            <Home className="w-4 h-4" /> {t('breadcrumb.dashboard')}
          </Link>
          <span>/</span>
          <span className="text-gray-700 font-medium">{t('breadcrumb.support')}</span>
        </nav>

        {/* HEADER */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">{t('title')}</h1>
            <p className="text-gray-600 mt-2">{t('description')}</p>
          </div>

          <Button
            onClick={() => setShowCreateModal(true)}
            disabled={isSupportReadOnly}
            className="bg-blue-600 hover:bg-blue-700 text-white"
          >
            {isSupportReadOnly ? (
              <>
                <Eye className="w-4 h-4 mr-2" />
                VISUALIZACIÓN
              </>
            ) : (
              <>
                <Plus className="w-4 h-4 mr-2" />
                {t('newTicket')}
              </>
            )}
          </Button>
        </div>

        {/* ATAJOS RÁPIDOS */}
        <div className="space-y-3">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-black-750">{t('shortcuts.title')}</h2>
            </div>

            {kpiFilter && (
              <Button
                variant="outline"
                onClick={() => setKpiFilter('')}
                className="h-9 rounded-xl border-gray-200 bg-white hover:bg-gray-50"
              >
                <RefreshCcw className="w-4 h-4 mr-2" />
                {t('shortcuts.clear')}
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <CardInteractive
              title={t('kpis.activeTickets')}
              count={stats.openTickets}
              color="yellow"
              icon={LifeBuoy}
              active={kpiFilter === 'ACTIVOS'}
              onClick={() => setKpiFilter(prev => (prev === 'ACTIVOS' ? '' : 'ACTIVOS'))}
              tooltipText={t('messages.cardTooltip')}
              clickText={t('messages.clickToFilter')}
              activeLabel={t('messages.active')}
            />

            <CardInteractive
              title={t('kpis.inProgress')}
              count={stats.inProgressTickets}
              color="blue"
              icon={Clock}
              active={kpiFilter === 'EN_PROGRESO'}
              onClick={() => setKpiFilter(prev => (prev === 'EN_PROGRESO' ? '' : 'EN_PROGRESO'))}
              tooltipText={t('messages.cardTooltip')}
              clickText={t('messages.clickToFilter')}
              activeLabel={t('messages.active')}
            />

            <CardInteractive
              title={t('kpis.breached')}
              count={stats.breachedTickets}
              color="red"
              icon={AlertTriangle}
              active={kpiFilter === 'VENCIDOS'}
              onClick={() => setKpiFilter(prev => (prev === 'VENCIDOS' ? '' : 'VENCIDOS'))}
              tooltipText={t('messages.cardTooltip')}
              clickText={t('messages.clickToFilter')}
              activeLabel={t('messages.active')}
            />

            <CardInteractive
              title={t('kpis.actionRequired')}
              count={stats.actionRequiredTickets}
              color="purple"
              icon={AlertCircle}
              active={kpiFilter === 'ACCION'}
              onClick={() => setKpiFilter(prev => (prev === 'ACCION' ? '' : 'ACCION'))}
              tooltipText={t('messages.cardTooltip')}
              clickText={t('messages.clickToFilter')}
              activeLabel={t('messages.active')}
            />
          </div>
        </div>

        {/* FILTROS */}
        <div className="mb-6">
          <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-7 gap-2 items-center">

              {/* Buscador */}
              <div className="relative lg:col-span-2">
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t('filters.search')}
                  className="h-11 w-full pl-11 pr-4 border border-gray-200 rounded-xl shadow-sm bg-gray-50/60 hover:bg-white focus:bg-white focus:border-blue-400 focus:ring-2 focus:ring-blue-100 text-sm"
                />
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M11 18a7 7 0 100-14 7 7 0 000 14z" />
                </svg>
              </div>

              {/* Filtro Condición */}
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={`h-11 w-full justify-between rounded-xl border-gray-200 bg-gray-50/60 hover:bg-white hover:border-blue-300 shadow-sm
              ${conditionFilter ? 'bg-white border-blue-400 ring-2 ring-blue-100' : ''}`}
                  >
                    {conditionFilter ? t(`filters.${conditionFilter.toLowerCase()}`) : t('filters.condition')}
                    <ChevronsUpDown className="ml-2 h-4 w-4 opacity-60" />
                  </Button>
                </PopoverTrigger>

                <PopoverContent className="w-[240px] p-1 rounded-xl shadow-lg border border-gray-200">
                  <Command>
                    <CommandInput placeholder={tCommon('search')} className="text-sm border-b" />
                    <CommandGroup>
                      <CommandItem
                        onSelect={() => {
                          setConditionFilter('ACTIVO')
                          setStatusFilter('')
                        }}
                        className="cursor-pointer py-2 px-3 rounded-md hover:bg-blue-50"
                      >
                        {t('filters.active')}
                      </CommandItem>

                      <CommandItem
                        onSelect={() => {
                          setConditionFilter('INACTIVO')
                          setStatusFilter('')
                        }}
                        className="cursor-pointer py-2 px-3 rounded-md hover:bg-red-50"
                      >
                        {t('filters.inactive')}
                      </CommandItem>

                      {conditionFilter && (
                        <CommandItem
                          onSelect={() => {
                            setConditionFilter('')
                            setStatusFilter('')
                          }}
                          className="cursor-pointer py-2 px-3 text-red-600 hover:bg-red-50"
                        >
                          {t('filters.removeCondition')}
                        </CommandItem>
                      )}
                    </CommandGroup>
                  </Command>
                </PopoverContent>
              </Popover>

              {/* Filtro Estado */}
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={`h-11 w-full justify-between rounded-xl border-gray-200 bg-gray-50/60 hover:bg-white hover:border-blue-300 shadow-sm
              ${statusFilter ? 'bg-white border-blue-400 ring-2 ring-blue-100' : ''}`}
                  >
                    {statusFilter || t('filters.status')}
                    <ChevronsUpDown className="ml-2 h-4 w-4 opacity-60" />
                  </Button>
                </PopoverTrigger>

                <PopoverContent className="w-[260px] p-1 rounded-xl shadow-lg border border-gray-200">
                  <Command>
                    <CommandInput placeholder={tCommon('search')} className="text-sm border-b" />
                    <CommandEmpty>{t('filters.noStatesAvailable')}</CommandEmpty>
                    <CommandGroup>
                      {estadosDisponibles.map((st) => (
                        <CommandItem
                          key={st}
                          onSelect={() => setStatusFilter(st)}
                          className="cursor-pointer py-2 px-3 rounded-md hover:bg-blue-50"
                        >
                          {st}
                        </CommandItem>
                      ))}
                      {statusFilter && (
                        <CommandItem
                          onSelect={() => setStatusFilter('')}
                          className="cursor-pointer py-2 px-3 text-red-600 hover:bg-red-50"
                        >
                          {t('filters.removeStatus')}
                        </CommandItem>
                      )}
                    </CommandGroup>
                  </Command>
                </PopoverContent>
              </Popover>

              {/* Filtro Compañía (staff) */}
              {isStaff ? (
                <div>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className={`h-11 w-full justify-between rounded-xl border-gray-200 bg-gray-50/60
                      hover:bg-white hover:border-blue-300 shadow-sm
                     ${companyId ? 'bg-white border-blue-400 ring-2 ring-blue-100' : ''}`}
                      >
                        <span
                          className="line-clamp-1 max-w-[240px]"
                          title={companiesFromTickets.find(c => c.id === companyId)?.name}
                        >
                          {companyId
                            ? companiesFromTickets.find(c => c.id === companyId)?.name
                            : t('filters.company')}
                        </span>

                        <ChevronsUpDown className="ml-2 h-4 w-4 opacity-60 shrink-0" />
                      </Button>
                    </PopoverTrigger>

                    <PopoverContent className="w-[260px] p-1 rounded-xl shadow-lg border border-gray-200">
                      <Command>
                        <CommandInput placeholder={tCommon('search')} className="text-sm border-b" />
                        <CommandEmpty>{t('table.noTickets')}</CommandEmpty>
                        <CommandGroup>
                          {companiesFromTickets.map((c) => (
                            <CommandItem
                              key={c.id}
                              value={c.id}
                              onSelect={(value) => setCompanyId(value)}
                              className="cursor-pointer py-2 px-3 rounded-md hover:bg-blue-50"
                            >
                              🏢 {c.name}
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </Command>
                    </PopoverContent>
                  </Popover>
                </div>
              ) : (
                <div className="hidden lg:block" />
              )}


              {/* Filtro Agente (admin) */}
              {isAdmin ? (
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={`h-11 w-full justify-between rounded-xl border-gray-200 bg-gray-50/60
                              hover:bg-white hover:border-blue-300 shadow-sm
                              ${agentId ? 'bg-white border-blue-400 ring-2 ring-blue-100' : ''}`}
                    >
                      <span className="truncate max-w-[180px]">
                        {agentId
                          ? agentsFromTickets.find(a => a.user_id === agentId)?.agent_name
                          : t('filters.agent')}
                      </span>
                      <ChevronsUpDown className="ml-2 h-4 w-4 opacity-60 shrink-0" />
                    </Button>
                  </PopoverTrigger>

                  <PopoverContent className="w-[260px] p-1 rounded-xl shadow-lg border border-gray-200">
                    <Command>
                      <CommandInput placeholder={tCommon('search')} className="text-sm border-b" />
                      <CommandEmpty>{t('table.noTickets')}</CommandEmpty>
                      <CommandGroup>
                        {agentsFromTickets.map((a) => (
                          <CommandItem
                            key={a.user_id}
                            onSelect={() => setAgentId(a.user_id)}
                            className="cursor-pointer py-2 px-3 rounded-md hover:bg-blue-50"
                          >
                            👤 {a.agent_name}
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </Command>
                  </PopoverContent>
                </Popover>
              ) : (
                <div className="hidden lg:block" />
              )}

              {/* Limpiar */}
              <Button
                variant="outline"
                onClick={clearFilters}
                className="h-11 w-full rounded-xl border-gray-200 bg-white hover:bg-gray-50 hover:border-blue-300 shadow-sm"
              >
                <RefreshCcw className="w-4 h-4 mr-2" />
                {t('filters.clearFilters')}
              </Button>
            </div>
          </div>
          {(kpiFilter || conditionFilter || statusFilter || companyId || agentId || search) && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-gray-500 mr-1">{t('activeFilters.label')}</span>

              {kpiFilter && (
                <button
                  onClick={() => setKpiFilter('')}
                  className="px-2 py-1 rounded-full border bg-white hover:bg-gray-50"
                >
                  {t('activeFilters.shortcut')}: {kpiFilter} ✕
                </button>
              )}

              {conditionFilter && (
                <button
                  onClick={() => setConditionFilter('')}
                  className="px-2 py-1 rounded-full border bg-white hover:bg-gray-50"
                >
                  {t('activeFilters.condition')}: {conditionFilter} ✕
                </button>
              )}

              {statusFilter && (
                <button
                  onClick={() => setStatusFilter('')}
                  className="px-2 py-1 rounded-full border bg-white hover:bg-gray-50"
                >
                  {t('activeFilters.status')}: {statusFilter} ✕
                </button>
              )}

              {companyId && (
                <button
                  onClick={() => setCompanyId('')}
                  className="px-2 py-1 rounded-full border bg-white hover:bg-gray-50"
                >
                  {t('activeFilters.company')}: {companiesFromTickets.find(c => c.id === companyId)?.name ?? companyId} ✕
                </button>
              )}

              {agentId && (
                <button
                  onClick={() => setAgentId('')}
                  className="px-2 py-1 rounded-full border bg-white hover:bg-gray-50"
                >
                  {t('activeFilters.agent')}: {agentsFromTickets.find(a => a.user_id === agentId)?.agent_name ?? agentId} ✕
                </button>
              )}

              {search && (
                <button
                  onClick={() => setSearch('')}
                  className="px-2 py-1 rounded-full border bg-white hover:bg-gray-50"
                >
                  {t('messages.searchLabel')}: “{search}” ✕
                </button>
              )}
            </div>
          )}
        </div>

        {/* TABLA */}
        <div className="border-t pt-5">
          {filteredTickets.length === 0 ? (
            <div className="py-10 text-center text-gray-500 text-sm">
              {t('table.noResults')}
            </div>
          ) : (
            <DataTable
              columns={columns}
              data={filteredTickets}
              onRowClick={handleRowClick}
              showToolbar={false}
              loading={loading}
              className="shadow-none"
            />
          )}
        </div>

        {/* Modal Crear Ticket */}
        <TicketModal
          isOpen={showCreateModal}
          onClose={() => setShowCreateModal(false)}
          title={t('modal.title')}
          onSubmit={handleTicketCreated}
          isAdmin={isAdmin}
          isAgent={isAgent}
          createdByName={me?.name}
        />
      </div>
    </DashboardLayout>
  )
}
