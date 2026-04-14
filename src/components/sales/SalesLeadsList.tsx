'use client'

import React, { useState, useEffect, useCallback } from 'react'
import {
  Users, Search, Filter, Download, Upload, ChevronDown, ChevronLeft, ChevronRight,
  Loader2, Trophy, ThumbsDown, Tag, Calendar, User, MoreHorizontal, Plus, X, Building2
} from 'lucide-react'
import { cn } from '@/lib/utils'
import toast from 'react-hot-toast'
import LeadDetailPanel from './LeadDetailPanel'

interface SalesLeadsListProps {
  clientId: string
  isAdmin: boolean
  onOpenInbox?: (leadId: string) => void
}

interface Lead {
  id: string
  first_name: string
  last_name: string
  email: string
  phone: string
  company_name: string
  priority: string
  score: number
  source_channel: string
  outcome: string | null
  outcome_value: number | null
  created_at: string
  updated_at: string
  stage: { id: string; name: string; color: string } | null
  assigned_agent: { id: string; name: string; email: string } | null
  tags: Array<{ id: string; name: string; color: string }> | any[]
  pipeline: { id: string; name: string } | null
}

interface TagItem { id: string; name: string; color: string }

const CHANNEL_LABELS: Record<string, string> = {
  whatsapp: '💬 WhatsApp', messenger: '💬 Messenger', instagram: '📷 Instagram',
  manual: '✏️ Manual', web_form: '🌐 Form Web', meta_form: '📋 Meta Ads',
}

const PRIORITY_BADGES: Record<string, { label: string; classes: string }> = {
  low: { label: 'Baja', classes: 'bg-green-100 text-green-700' },
  medium: { label: 'Media', classes: 'bg-yellow-100 text-yellow-700' },
  high: { label: 'Alta', classes: 'bg-orange-100 text-orange-700' },
  urgent: { label: 'Urgente', classes: 'bg-red-100 text-red-700' },
}

const SCORE_COLOR = (s: number) =>
  s >= 70 ? 'text-green-600 bg-green-50' :
    s >= 40 ? 'text-yellow-600 bg-yellow-50' :
      'text-red-600 bg-red-50'

export default function SalesLeadsList({ clientId, isAdmin, onOpenInbox }: SalesLeadsListProps) {
  const [leads, setLeads] = useState<Lead[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [allTags, setAllTags] = useState<TagItem[]>([])

  // Filters
  const [search, setSearch] = useState('')
  const [filterOutcome, setFilterOutcome] = useState<string>('')
  const [filterAgent, setFilterAgent] = useState('')
  const [filterSource, setFilterSource] = useState('')
  const [filterPriority, setFilterPriority] = useState('')
  const [filterTagId, setFilterTagId] = useState('')
  const [filterDateFrom, setFilterDateFrom] = useState('')
  const [filterDateTo, setFilterDateTo] = useState('')
  const [showFilters, setShowFilters] = useState(false)

  // Pagination
  const [page, setPage] = useState(0)
  const pageSize = 25

  // Detail panel
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null)

  // Create lead
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [createData, setCreateData] = useState({ first_name: '', last_name: '', email: '', phone: '', company_name: '', source_channel: 'manual' })
  const [creating, setCreating] = useState(false)

  const fetchLeads = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ client_id: clientId, limit: String(pageSize), offset: String(page * pageSize) })
      if (search) params.set('search', search)
      if (filterOutcome) params.set('outcome', filterOutcome)
      if (filterAgent) params.set('agent_id', filterAgent)
      if (filterSource) params.set('source', filterSource)
      if (filterPriority) params.set('priority', filterPriority)
      if (filterTagId) params.set('tag_ids', filterTagId)
      if (filterDateFrom) params.set('date_from', filterDateFrom)
      if (filterDateTo) params.set('date_to', filterDateTo)

      const res = await fetch(`/api/sales/leads?${params}`)
      const data = await res.json()
      setLeads(data.leads || [])
      setTotal(data.total || 0)
    } catch {
      setLeads([])
    } finally {
      setLoading(false)
    }
  }, [clientId, page, search, filterOutcome, filterAgent, filterSource, filterPriority, filterTagId, filterDateFrom, filterDateTo])

  const fetchTags = useCallback(async () => {
    try {
      const res = await fetch(`/api/sales/tags?client_id=${clientId}`)
      const data = await res.json()
      setAllTags(data.tags || [])
    } catch { /* */ }
  }, [clientId])

  useEffect(() => { fetchLeads() }, [fetchLeads])
  useEffect(() => { fetchTags() }, [fetchTags])

  // Debounced search
  const [searchInput, setSearchInput] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => { setSearch(searchInput); setPage(0) }, 400)
    return () => clearTimeout(timer)
  }, [searchInput])

  const handleCreateLead = async () => {
    if (!createData.first_name.trim()) { toast.error('Nombre requerido'); return }
    setCreating(true)
    try {
      await fetch('/api/sales/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ client_id: clientId, ...createData }),
      })
      setShowCreateForm(false)
      setCreateData({ first_name: '', last_name: '', email: '', phone: '', company_name: '', source_channel: 'manual' })
      toast.success('Lead creado')
      fetchLeads()
    } catch { toast.error('Error al crear') }
    finally { setCreating(false) }
  }

  const handleExport = () => {
    const csvRows = [
      ['Nombre', 'Empresa', 'Email', 'Teléfono', 'Fuente', 'Etapa', 'Score', 'Estado', 'Creado'].join(','),
      ...leads.map(l => [
        `${l.first_name} ${l.last_name}`, l.company_name || '', l.email || '', l.phone || '',
        l.source_channel, l.stage?.name || '', l.score,
        l.outcome === 'won' ? 'Ganado' : l.outcome === 'lost' ? 'Perdido' : 'En proceso',
        new Date(l.created_at).toLocaleDateString('es-CO'),
      ].map(v => `"${v}"`).join(','))
    ]
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `leads_${new Date().toISOString().split('T')[0]}.csv`
    a.click()
    URL.revokeObjectURL(url)
    toast.success('CSV exportado')
  }

  const totalPages = Math.ceil(total / pageSize)
  const activeFilters = [filterOutcome, filterAgent, filterSource, filterPriority, filterTagId, filterDateFrom, filterDateTo].filter(Boolean).length

  return (
    <>
      <div className="space-y-4">
        {/* Toolbar */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                className="pl-9 pr-4 py-2 w-64 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 bg-white shadow-sm"
                placeholder="Buscar leads..."
                value={searchInput}
                onChange={e => setSearchInput(e.target.value)}
              />
            </div>

            {/* Filter Toggle */}
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={cn(
                'flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium border transition shadow-sm',
                showFilters || activeFilters > 0
                  ? 'border-sky-300 bg-sky-50 text-sky-700'
                  : 'border-gray-200 text-gray-600 hover:bg-gray-50'
              )}
            >
              <Filter className="w-4 h-4" />
              Filtros
              {activeFilters > 0 && (
                <span className="text-[10px] font-bold bg-sky-600 text-white rounded-full w-5 h-5 flex items-center justify-center">
                  {activeFilters}
                </span>
              )}
            </button>

            {/* Quick filter: outcome */}
            <div className="flex bg-gray-100 p-0.5 rounded-lg">
              {[
                { value: '', label: 'Todos' },
                { value: 'active', label: 'En proceso' },
                { value: 'won', label: '✅ Ganados' },
                { value: 'lost', label: '❌ Perdidos' },
              ].map(opt => (
                <button
                  key={opt.value}
                  onClick={() => { setFilterOutcome(opt.value); setPage(0) }}
                  className={cn(
                    'text-xs font-medium px-3 py-1.5 rounded-md transition-all',
                    filterOutcome === opt.value ? 'bg-white text-gray-800 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleExport}
              className="flex items-center gap-1.5 px-3 py-2 border border-gray-200 rounded-xl text-sm text-gray-600 hover:bg-gray-50 transition shadow-sm"
            >
              <Download className="w-4 h-4" /> Exportar
            </button>
            <button
              onClick={() => setShowCreateForm(true)}
              className="flex items-center gap-1.5 px-4 py-2 bg-slate-800 text-white rounded-xl text-sm font-semibold hover:bg-slate-700 transition shadow-sm"
            >
              <Plus className="w-4 h-4" /> Nuevo lead
            </button>
          </div>
        </div>

        {/* Advanced Filters Panel */}
        {showFilters && (
          <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 grid grid-cols-2 md:grid-cols-4 gap-3 animate-in fade-in slide-in-from-top-2 duration-200">
            <div>
              <label className="block text-[11px] font-semibold text-gray-500 uppercase mb-1">Fuente</label>
              <select className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-sm bg-white" value={filterSource} onChange={e => { setFilterSource(e.target.value); setPage(0) }}>
                <option value="">Todas</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="messenger">Messenger</option>
                <option value="instagram">Instagram</option>
                <option value="manual">Manual</option>
                <option value="web_form">Formulario Web</option>
                <option value="meta_form">Meta Ads</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-500 uppercase mb-1">Prioridad</label>
              <select className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-sm bg-white" value={filterPriority} onChange={e => { setFilterPriority(e.target.value); setPage(0) }}>
                <option value="">Todas</option>
                <option value="low">Baja</option>
                <option value="medium">Media</option>
                <option value="high">Alta</option>
                <option value="urgent">Urgente</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-500 uppercase mb-1">Etiqueta</label>
              <select className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-sm bg-white" value={filterTagId} onChange={e => { setFilterTagId(e.target.value); setPage(0) }}>
                <option value="">Todas</option>
                {allTags.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-500 uppercase mb-1">Desde</label>
              <input type="date" className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-sm bg-white" value={filterDateFrom} onChange={e => { setFilterDateFrom(e.target.value); setPage(0) }} />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-500 uppercase mb-1">Hasta</label>
              <input type="date" className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-sm bg-white" value={filterDateTo} onChange={e => { setFilterDateTo(e.target.value); setPage(0) }} />
            </div>
            {activeFilters > 0 && (
              <div className="flex items-end">
                <button
                  onClick={() => { setFilterOutcome(''); setFilterAgent(''); setFilterSource(''); setFilterPriority(''); setFilterTagId(''); setFilterDateFrom(''); setFilterDateTo(''); setPage(0) }}
                  className="text-sm text-red-500 hover:text-red-700 font-medium flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5" /> Limpiar filtros
                </button>
              </div>
            )}
          </div>
        )}

        {/* Results count */}
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-500">{total} leads encontrados</p>
        </div>

        {/* Table */}
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50/80 border-b border-gray-200">
                <tr>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Lead</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Empresa</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Fuente</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Etapa</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Score</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Prioridad</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Estado</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Agente</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Creado</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={9} className="text-center py-16"><Loader2 className="w-6 h-6 animate-spin text-gray-300 mx-auto" /></td></tr>
                ) : leads.length === 0 ? (
                  <tr><td colSpan={9} className="text-center py-16 text-gray-400">Sin leads encontrados</td></tr>
                ) : leads.map(lead => {
                  const tags = (lead.tags || []).map((t: any) => t.tag || t).filter((t: any) => t?.name)
                  const pri = PRIORITY_BADGES[lead.priority] || PRIORITY_BADGES.medium
                  return (
                    <tr
                      key={lead.id}
                      onClick={() => setSelectedLeadId(lead.id)}
                      className="border-b border-gray-100 hover:bg-sky-50/40 cursor-pointer transition group"
                    >
                      {/* Name */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-slate-600 to-slate-800 flex items-center justify-center text-white text-[11px] font-bold flex-shrink-0">
                            {lead.first_name?.[0]}{lead.last_name?.[0]}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-gray-800 truncate">{lead.first_name} {lead.last_name}</p>
                            <p className="text-[11px] text-gray-400 truncate">{lead.email || lead.phone || '—'}</p>
                          </div>
                        </div>
                      </td>
                      {/* Company */}
                      <td className="px-4 py-3">
                        <span className="text-gray-700 truncate">{lead.company_name || '—'}</span>
                      </td>
                      {/* Source */}
                      <td className="px-4 py-3">
                        <span className="text-xs font-medium text-gray-600">{CHANNEL_LABELS[lead.source_channel] || lead.source_channel}</span>
                      </td>
                      {/* Stage */}
                      <td className="px-4 py-3">
                        {lead.stage ? (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full text-white whitespace-nowrap" style={{ backgroundColor: lead.stage.color }}>
                            {lead.stage.name}
                          </span>
                        ) : <span className="text-gray-400">—</span>}
                      </td>
                      {/* Score */}
                      <td className="px-4 py-3">
                        <span className={cn('text-xs font-bold px-2 py-0.5 rounded-full', SCORE_COLOR(lead.score))}>
                          {lead.score}
                        </span>
                      </td>
                      {/* Priority */}
                      <td className="px-4 py-3">
                        <span className={cn('text-[11px] font-semibold px-2 py-0.5 rounded-full', pri.classes)}>
                          {pri.label}
                        </span>
                      </td>
                      {/* Outcome */}
                      <td className="px-4 py-3">
                        {lead.outcome === 'won' ? (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 flex items-center gap-1 w-fit whitespace-nowrap">
                            <Trophy className="w-3 h-3" /> Ganado
                          </span>
                        ) : lead.outcome === 'lost' ? (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-red-100 text-red-700 flex items-center gap-1 w-fit whitespace-nowrap">
                            <ThumbsDown className="w-3 h-3" /> Perdido
                          </span>
                        ) : (
                          <span className="text-[11px] font-medium text-gray-400">En proceso</span>
                        )}
                      </td>
                      {/* Agent */}
                      <td className="px-4 py-3">
                        <span className="text-xs text-gray-600 truncate">{lead.assigned_agent?.name || '—'}</span>
                      </td>
                      {/* Created */}
                      <td className="px-4 py-3">
                        <span className="text-xs text-gray-400 whitespace-nowrap">{new Date(lead.created_at).toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}</span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200 bg-gray-50/50">
              <p className="text-xs text-gray-500">
                Mostrando {page * pageSize + 1}—{Math.min((page + 1) * pageSize, total)} de {total}
              </p>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setPage(p => Math.max(0, p - 1))}
                  disabled={page === 0}
                  className="p-1.5 rounded-lg hover:bg-gray-200 disabled:opacity-40 transition"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  const pageNum = page <= 2 ? i : page >= totalPages - 3 ? totalPages - 5 + i : page - 2 + i
                  if (pageNum < 0 || pageNum >= totalPages) return null
                  return (
                    <button
                      key={pageNum}
                      onClick={() => setPage(pageNum)}
                      className={cn(
                        'w-8 h-8 text-xs font-medium rounded-lg transition',
                        page === pageNum ? 'bg-slate-800 text-white' : 'hover:bg-gray-200 text-gray-600'
                      )}
                    >
                      {pageNum + 1}
                    </button>
                  )
                })}
                <button
                  onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
                  disabled={page >= totalPages - 1}
                  className="p-1.5 rounded-lg hover:bg-gray-200 disabled:opacity-40 transition"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Create Lead Modal */}
      {showCreateForm && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h3 className="font-bold text-gray-900">Nuevo Lead</h3>
              <button onClick={() => setShowCreateForm(false)}><X className="w-5 h-5 text-gray-400" /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Nombre *</label>
                  <input className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" value={createData.first_name} onChange={e => setCreateData(p => ({ ...p, first_name: e.target.value }))} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Apellido</label>
                  <input className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" value={createData.last_name} onChange={e => setCreateData(p => ({ ...p, last_name: e.target.value }))} />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Empresa</label>
                <input className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" value={createData.company_name} onChange={e => setCreateData(p => ({ ...p, company_name: e.target.value }))} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Email</label>
                  <input className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" value={createData.email} onChange={e => setCreateData(p => ({ ...p, email: e.target.value }))} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Teléfono</label>
                  <input className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" value={createData.phone} onChange={e => setCreateData(p => ({ ...p, phone: e.target.value }))} />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Fuente</label>
                <select className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm" value={createData.source_channel} onChange={e => setCreateData(p => ({ ...p, source_channel: e.target.value }))}>
                  <option value="manual">Manual</option>
                  <option value="whatsapp">WhatsApp</option>
                  <option value="instagram">Instagram</option>
                  <option value="messenger">Messenger</option>
                  <option value="web_form">Formulario Web</option>
                  <option value="meta_form">Meta Ads Form</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end px-6 py-4 border-t border-gray-100 gap-3">
              <button onClick={() => setShowCreateForm(false)} className="text-sm text-gray-500 hover:text-gray-700">Cancelar</button>
              <button
                onClick={handleCreateLead}
                disabled={creating}
                className="flex items-center gap-2 bg-slate-800 text-white rounded-xl px-5 py-2 text-sm font-semibold hover:bg-slate-700 disabled:opacity-50 transition"
              >
                {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                Crear lead
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lead Detail Panel */}
      {selectedLeadId && (
        <LeadDetailPanel
          leadId={selectedLeadId}
          clientId={clientId}
          isAdmin={isAdmin}
          onClose={() => setSelectedLeadId(null)}
          onLeadUpdated={fetchLeads}
          onOpenInbox={onOpenInbox ? (id) => { setSelectedLeadId(null); onOpenInbox(id) } : undefined}
        />
      )}
    </>
  )
}
