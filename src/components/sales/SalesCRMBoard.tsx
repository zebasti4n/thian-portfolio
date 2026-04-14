'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { Plus, Settings, Loader2, X, Edit2, Check, ThumbsDown, Filter, ChevronDown, ChevronUp, Zap, CheckCircle2, Circle, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import toast from 'react-hot-toast'
import LeadDetailPanel from './LeadDetailPanel'
import LeadCloseModal from './LeadCloseModal'

interface SalesCRMBoardProps {
  clientId: string
  isAdmin: boolean
  onOpenChat?: (leadId: string) => void
}

interface Pipeline { id: string; name: string; is_default: boolean }
interface Verifiable { id: string; name: string; label: string; score_value: number; is_required: boolean; auto_detect_type: string; position: number }
interface Stage { id: string; name: string; color: string; position: number; is_closed?: boolean; pipeline_id?: string; auto_advance?: boolean; verifiables_mode?: string; verifiables?: Verifiable[] }
interface Lead {
  id: string
  first_name: string
  last_name: string
  email?: string
  phone?: string
  company_name?: string
  score: number
  priority?: string
  source_channel: string
  stage_id: string
  outcome: string | null
  assigned_agent?: { id: string; name: string } | null
  tags?: Array<{ tag?: { id: string; name: string; color: string } } | { id: string; name: string; color: string }>
  updated_at: string
}

const SCORE_COLOR = (score: number) =>
  score >= 70 ? 'bg-green-100 text-green-700' :
    score >= 40 ? 'bg-yellow-100 text-yellow-700' :
      'bg-red-100 text-red-700'

const CHANNEL_ICON: Record<string, string> = {
  whatsapp: '💬', messenger: '💬', instagram: '📷', manual: '✏️', web_form: '🌐', meta_form: '📋',
}

const PRIORITY_DOT: Record<string, string> = {
  low: 'bg-green-400', medium: 'bg-yellow-400', high: 'bg-orange-500', urgent: 'bg-red-500',
}

const AUTO_DETECT_LABELS: Record<string, string> = {
  manual: '🖐️ Manual',
  lead_replied: '💬 Lead respondió',
  lead_replied_positive: '😊 Respuesta positiva (IA)',
  requested_info: '📋 Solicitó info (IA)',
  meeting_scheduled: '📅 Reunión agendada',
  proposal_sent: '📨 Propuesta enviada',
  custom_workflow: '⚡ Workflow',
}

const DEFAULT_STAGES: Omit<Stage, 'id'>[] = [
  { name: 'Por Contactar', color: '#6B7280', position: 0 },
  { name: 'Contactado',    color: '#3B82F6', position: 1 },
  { name: 'Oportunidad',   color: '#F59E0B', position: 2 },
]

/* ─────── Verifiables Configuration Panel ─────── */
function VerifiablesConfig({ stage, clientId, onUpdate }: { stage: Stage; clientId: string; onUpdate: () => void }) {
  const [verifiables, setVerifiables] = useState<Verifiable[]>(stage.verifiables || [])
  const [newLabel, setNewLabel] = useState('')
  const [newScore, setNewScore] = useState(10)
  const [newDetectType, setNewDetectType] = useState('manual')
  const [adding, setAdding] = useState(false)

  const handleAdd = async () => {
    if (!newLabel.trim()) return
    setAdding(true)
    try {
      const name = newLabel.trim().toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '')
      const res = await fetch(`/api/sales/stages/${stage.id}/verifiables`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: clientId,
          name,
          label: newLabel.trim(),
          score_value: newScore,
          auto_detect_type: newDetectType,
          is_required: true,
        }),
      })
      const data = await res.json()
      if (data.verifiable) {
        setVerifiables(prev => [...prev, data.verifiable])
        setNewLabel('')
        setNewScore(10)
        setNewDetectType('manual')
        toast.success('Verificable añadido')
        onUpdate()
      }
    } catch { toast.error('Error al crear verificable') }
    finally { setAdding(false) }
  }

  const handleDelete = async (id: string) => {
    setVerifiables(prev => prev.filter(v => v.id !== id))
    try {
      await fetch(`/api/sales/stages/${stage.id}/verifiables?verifiable_id=${id}`, { method: 'DELETE' })
      onUpdate()
    } catch { toast.error('Error al eliminar') }
  }

  const handleToggleRequired = async (v: Verifiable) => {
    const newVal = !v.is_required
    setVerifiables(prev => prev.map(x => x.id === v.id ? { ...x, is_required: newVal } : x))
    try {
      await fetch(`/api/sales/stages/${stage.id}/verifiables`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ verifiable_id: v.id, is_required: newVal }),
      })
    } catch { /* rollback would go here */ }
  }

  return (
    <div className="mt-2 ml-5 bg-white border border-gray-200 rounded-xl p-3 space-y-2.5 shadow-sm">
      <p className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">Verificables de esta etapa</p>

      {verifiables.length === 0 ? (
        <p className="text-xs text-gray-400">Sin verificables configurados</p>
      ) : (
        <div className="space-y-1.5">
          {verifiables.map(v => (
            <div key={v.id} className="flex items-center gap-2 group">
              <button onClick={() => handleToggleRequired(v)} className="flex-shrink-0">
                {v.is_required
                  ? <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  : <Circle className="w-4 h-4 text-gray-300" />
                }
              </button>
              <div className="flex-1 min-w-0">
                <span className="text-xs font-medium text-gray-700">{v.label}</span>
                <span className="text-[10px] text-gray-400 ml-1.5">+{v.score_value}pts</span>
              </div>
              <span className="text-[10px] text-gray-400 flex-shrink-0">{AUTO_DETECT_LABELS[v.auto_detect_type] || v.auto_detect_type}</span>
              <button onClick={() => handleDelete(v.id)} className="text-gray-300 hover:text-red-400 opacity-0 group-hover:opacity-100 transition flex-shrink-0">
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Add new verifiable */}
      <div className="flex flex-col gap-1.5 pt-2 border-t border-gray-100">
        <div className="flex gap-1.5">
          <input
            className="flex-1 text-xs border border-gray-200 rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-sky-500"
            placeholder="Nombre del verificable..."
            value={newLabel}
            onChange={e => setNewLabel(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleAdd()}
          />
          <input
            type="number"
            className="w-14 text-xs border border-gray-200 rounded px-2 py-1.5 text-center"
            value={newScore}
            onChange={e => setNewScore(Number(e.target.value))}
            min={1}
            title="Puntos"
          />
        </div>
        <div className="flex gap-1.5">
          <select
            className="flex-1 text-xs border border-gray-200 rounded px-2 py-1.5 text-gray-600"
            value={newDetectType}
            onChange={e => setNewDetectType(e.target.value)}
          >
            {Object.entries(AUTO_DETECT_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
          <button
            onClick={handleAdd}
            disabled={adding || !newLabel.trim()}
            className="flex items-center gap-1 text-xs bg-emerald-600 text-white rounded px-2.5 py-1.5 hover:bg-emerald-700 disabled:opacity-50 transition font-medium"
          >
            {adding ? <Loader2 className="w-3 h-3 animate-spin" /> : <Plus className="w-3 h-3" />}
            Añadir
          </button>
        </div>
      </div>
    </div>
  )
}

export default function SalesCRMBoard({ clientId, isAdmin, onOpenChat }: SalesCRMBoardProps) {
  const [pipelines, setPipelines] = useState<Pipeline[]>([])
  const [selectedPipelineId, setSelectedPipelineId] = useState<string>('')
  const [stages, setStages] = useState<Stage[]>([])
  const [leads, setLeads] = useState<Lead[]>([])
  const [loading, setLoading] = useState(true)
  const [showStageManager, setShowStageManager] = useState(false)
  const [draggingLeadId, setDraggingLeadId] = useState<string | null>(null)
  const [dragOverStageId, setDragOverStageId] = useState<string | null>(null)
  const [newStageName, setNewStageName] = useState('')
  const [editStageId, setEditStageId] = useState<string | null>(null)
  const [editStageName, setEditStageName] = useState('')
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null)
  const [closeLeadId, setCloseLeadId] = useState<string | null>(null)
  const [closeLeadName, setCloseLeadName] = useState('')
  const [expandedVerifiables, setExpandedVerifiables] = useState<string | null>(null)
  const [leadVerifiableProgress, setLeadVerifiableProgress] = useState<Record<string, { progress: number; fulfilled: number; total: number }>>({})

  const fetchPipelines = useCallback(async () => {
    try {
      const res = await fetch(`/api/sales/pipelines?client_id=${clientId}`)
      const data = await res.json()
      const pips = data.pipelines || []
      setPipelines(pips)
      if (pips.length > 0 && !selectedPipelineId) {
        const defaultPip = pips.find((p: Pipeline) => p.is_default) || pips[0]
        setSelectedPipelineId(defaultPip.id)
      }
    } catch { /* no pipelines yet */ }
  }, [clientId, selectedPipelineId])

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const stageParams = new URLSearchParams({ client_id: clientId })
      if (selectedPipelineId) stageParams.set('pipeline_id', selectedPipelineId)

      const leadParams = new URLSearchParams({ client_id: clientId, exclude_closed: '1' })
      if (selectedPipelineId) leadParams.set('pipeline_id', selectedPipelineId)

      const [stagesRes, leadsRes] = await Promise.all([
        fetch(`/api/sales/stages?${stageParams}`),
        fetch(`/api/sales/leads?${leadParams}`),
      ])
      const stagesData = await stagesRes.json()
      const leadsData = await leadsRes.json()

      const stageList = stagesData.stages && stagesData.stages.length > 0
        ? stagesData.stages
        : DEFAULT_STAGES.map((s, i) => ({ ...s, id: `mock-${i}` }))

      setStages(stageList)
      setLeads(leadsData.leads || [])

      // Fetch verifiable progress for each lead (batch, non-blocking)
      const realLeads = (leadsData.leads || []).filter((l: Lead) => !l.id.startsWith('mock-'))
      if (realLeads.length > 0) {
        fetchLeadProgress(realLeads.map((l: Lead) => l.id))
      }
    } catch {
      setStages(DEFAULT_STAGES.map((s, i) => ({ ...s, id: `mock-${i}` })))
      setLeads([])
    } finally {
      setLoading(false)
    }
  }, [clientId, selectedPipelineId])

  const fetchLeadProgress = async (leadIds: string[]) => {
    const progressMap: Record<string, { progress: number; fulfilled: number; total: number }> = {}
    // Fetch in parallel batches of 10
    const chunks = []
    for (let i = 0; i < leadIds.length; i += 10) {
      chunks.push(leadIds.slice(i, i + 10))
    }
    for (const chunk of chunks) {
      const results = await Promise.allSettled(
        chunk.map(async (id) => {
          const res = await fetch(`/api/sales/leads/${id}/verifiables`)
          const data = await res.json()
          return { id, progress: data.progress || 0, fulfilled: data.fulfilled_count || 0, total: data.required_count || 0 }
        })
      )
      for (const r of results) {
        if (r.status === 'fulfilled') {
          progressMap[r.value.id] = { progress: r.value.progress, fulfilled: r.value.fulfilled, total: r.value.total }
        }
      }
    }
    setLeadVerifiableProgress(prev => ({ ...prev, ...progressMap }))
  }

  useEffect(() => { fetchPipelines() }, [fetchPipelines])
  useEffect(() => { fetchData() }, [fetchData])

  const handleDragStart = (leadId: string) => setDraggingLeadId(leadId)
  const handleDragOver = (e: React.DragEvent, stageId: string) => { e.preventDefault(); setDragOverStageId(stageId) }

  const handleDrop = async (stageId: string) => {
    if (!draggingLeadId) return
    const lead = leads.find(l => l.id === draggingLeadId)
    if (!lead || lead.stage_id === stageId) { setDraggingLeadId(null); setDragOverStageId(null); return }

    // Check if target stage is a "closed" stage
    const targetStage = stages.find(s => s.id === stageId)
    if (targetStage?.is_closed) {
      // Open close modal instead
      setCloseLeadId(lead.id)
      setCloseLeadName(lead.company_name || `${lead.first_name} ${lead.last_name}`)
      setDraggingLeadId(null)
      setDragOverStageId(null)
      return
    }

    // Optimistic update
    setLeads(prev => prev.map(l => l.id === draggingLeadId ? { ...l, stage_id: stageId } : l))
    setDraggingLeadId(null)
    setDragOverStageId(null)

    if (draggingLeadId.startsWith('mock-') || draggingLeadId.startsWith('l')) return

    try {
      await fetch(`/api/sales/leads/${draggingLeadId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stage_id: stageId }),
      })
    } catch { /* optimistic update already done */ }
  }

  const handleAddStage = async () => {
    if (!newStageName.trim()) return
    try {
      const res = await fetch('/api/sales/stages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: clientId,
          name: newStageName.trim(),
          position: stages.length,
          pipeline_id: selectedPipelineId || null,
        }),
      })
      const data = await res.json()
      if (data.stage) setStages(prev => [...prev, { ...data.stage, verifiables: [] }])
      setNewStageName('')
      toast.success('Etapa creada')
    } catch { toast.error('Error al crear etapa') }
  }

  const handleDeleteStage = async (id: string) => {
    setStages(prev => prev.filter(s => s.id !== id))
    try { await fetch(`/api/sales/stages/${id}`, { method: 'DELETE' }) } catch { /* */ }
  }

  const handleSaveStageEdit = async (id: string) => {
    setStages(prev => prev.map(s => s.id === id ? { ...s, name: editStageName } : s))
    setEditStageId(null)
    try {
      await fetch(`/api/sales/stages/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: editStageName }),
      })
    } catch { /* */ }
  }

  const handleLeadLost = (lead: Lead) => {
    setCloseLeadId(lead.id)
    setCloseLeadName(lead.company_name || `${lead.first_name} ${lead.last_name}`)
  }

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="w-8 h-8 animate-spin text-gray-300" /></div>

  return (
    <>
      <div className="space-y-4">
        {/* Toolbar */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            {/* Pipeline Selector */}
            {pipelines.length > 1 && (
              <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-3 py-1.5 shadow-sm">
                <span className="text-xs font-semibold text-gray-500">Pipeline:</span>
                <select
                  className="text-sm font-medium text-gray-800 bg-transparent border-none outline-none cursor-pointer"
                  value={selectedPipelineId}
                  onChange={e => setSelectedPipelineId(e.target.value)}
                >
                  {pipelines.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
            )}
            <p className="text-sm text-gray-500">{leads.length} leads en el pipeline</p>
          </div>

          <button
            onClick={() => setShowStageManager(!showStageManager)}
            className="flex items-center gap-2 text-sm text-gray-600 border border-gray-200 rounded-xl px-3 py-1.5 hover:bg-gray-50 transition shadow-sm"
          >
            <Settings className="w-4 h-4" />
            Gestionar etapas
          </button>
        </div>

        {/* Stage Manager */}
        {showStageManager && (
          <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-gray-700">Etapas del pipeline</p>
              <p className="text-[10px] text-gray-400">🔄 = Avance automático por verificables</p>
            </div>
            {stages.map(stage => (
              <div key={stage.id}>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: stage.color }} />
                  {editStageId === stage.id ? (
                    <>
                      <input className="flex-1 text-sm border border-gray-300 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-sky-500" value={editStageName} onChange={e => setEditStageName(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleSaveStageEdit(stage.id)} autoFocus />
                      <button onClick={() => handleSaveStageEdit(stage.id)} className="text-green-600"><Check className="w-4 h-4" /></button>
                    </>
                  ) : (
                    <>
                      <span className="flex-1 text-sm text-gray-700">{stage.name}</span>
                      {stage.is_closed && <span className="text-[10px] font-bold text-gray-400 bg-gray-200 px-1.5 py-0.5 rounded">Cierre</span>}
                      {stage.auto_advance !== false && !stage.is_closed && (
                        <span className="text-[10px] font-medium text-emerald-600 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">🔄 Auto</span>
                      )}
                      {(stage.verifiables?.length || 0) > 0 && (
                        <span className="text-[10px] font-medium text-sky-600 bg-sky-50 border border-sky-200 px-1.5 py-0.5 rounded">
                          {stage.verifiables?.length} verificable{stage.verifiables!.length !== 1 ? 's' : ''}
                        </span>
                      )}
                      <button
                        onClick={() => setExpandedVerifiables(expandedVerifiables === stage.id ? null : stage.id)}
                        className="text-gray-400 hover:text-emerald-600 transition"
                        title="Configurar verificables"
                      >
                        <Zap className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => { setEditStageId(stage.id); setEditStageName(stage.name) }} className="text-gray-400 hover:text-gray-600"><Edit2 className="w-3.5 h-3.5" /></button>
                    </>
                  )}
                  {isAdmin && <button onClick={() => handleDeleteStage(stage.id)} className="text-gray-300 hover:text-red-400"><X className="w-4 h-4" /></button>}
                </div>

                {/* Verifiables config */}
                {expandedVerifiables === stage.id && (
                  <VerifiablesConfig stage={stage} clientId={clientId} onUpdate={fetchData} />
                )}
              </div>
            ))}
            {isAdmin && (
              <div className="flex gap-2 pt-1">
                <input className="flex-1 text-sm border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-sky-500" placeholder="Nombre de la etapa..." value={newStageName} onChange={e => setNewStageName(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleAddStage()} />
                <button onClick={handleAddStage} className="flex items-center gap-1 text-sm bg-sky-600 text-white rounded-lg px-3 py-1.5 hover:bg-sky-700 transition"><Plus className="w-4 h-4" /> Añadir</button>
              </div>
            )}
          </div>
        )}

        {/* Kanban Board */}
        <div className="flex gap-5 overflow-x-auto pb-8 pt-4 min-h-[600px] items-start">
          {stages.filter(s => !s.is_closed).map(stage => {
            const stageLeads = leads.filter(l => l.stage_id === stage.id)
            const isDragOver = dragOverStageId === stage.id
            const stageVerifiableCount = stage.verifiables?.length || 0

            return (
              <div
                key={stage.id}
                className={cn(
                  'flex-shrink-0 w-[290px] flex flex-col rounded-2xl transition-all min-h-[400px]',
                  isDragOver ? 'bg-slate-50 ring-2 ring-sky-200/50 ring-inset' : 'bg-transparent'
                )}
                onDragOver={e => handleDragOver(e, stage.id)}
                onDrop={() => handleDrop(stage.id)}
                onDragLeave={() => setDragOverStageId(null)}
              >
                {/* Column Header */}
                <div className="flex items-center gap-2 mb-4 px-1">
                  <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: stage.color }} />
                  <span className="text-[15px] font-semibold text-slate-800">{stage.name}</span>
                  {stageVerifiableCount > 0 && (
                    <span className="text-[10px] font-medium text-emerald-600 bg-emerald-50 rounded px-1.5 py-0.5 border border-emerald-200">
                      {stageVerifiableCount}✓
                    </span>
                  )}
                  <span className="ml-auto text-xs font-semibold text-slate-400 bg-slate-100 rounded-full px-2.5 py-0.5">
                    {stageLeads.length}
                  </span>
                </div>

                {/* Cards */}
                <div className="flex flex-col gap-3 min-h-[150px]">
                  {stageLeads.map(lead => {
                    const isDragging = draggingLeadId === lead.id
                    const leadTags = (lead.tags || []).map((t: any) => t.tag || t).filter((t: any) => t?.name).slice(0, 3)
                    const displayName = lead.company_name || `${lead.first_name} ${lead.last_name}`
                    const progress = leadVerifiableProgress[lead.id]

                    return (
                      <div
                        key={lead.id}
                        draggable
                        onClick={() => setSelectedLeadId(lead.id)}
                        onDragStart={() => handleDragStart(lead.id)}
                        className={cn(
                          'rounded-xl p-4 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.08)] cursor-pointer active:cursor-grabbing transition-all hover:shadow-[0_8px_25px_rgb(0,0,0,0.1)] border border-slate-100/80 group relative',
                          isDragging
                            ? 'bg-sky-100 border-sky-300 shadow-xl scale-105 z-10 rotate-1'
                            : 'bg-white hover:-translate-y-0.5'
                        )}
                      >
                        {/* Priority dot */}
                        {lead.priority && lead.priority !== 'medium' && (
                          <div className={cn('absolute top-3 right-3 w-2 h-2 rounded-full', PRIORITY_DOT[lead.priority] || '')} />
                        )}

                        {/* Top: Channel + Name */}
                        <div className="flex items-center gap-2 mb-1.5">
                          <span className="text-base">{CHANNEL_ICON[lead.source_channel] || '💬'}</span>
                          <span className="text-sm font-semibold text-slate-900 truncate flex-1">{displayName}</span>
                        </div>

                        {lead.company_name && (
                          <p className="text-[12px] text-gray-400 mb-1.5 truncate">{lead.first_name} {lead.last_name}</p>
                        )}

                        {/* Score */}
                        <div className="mb-2">
                          <span className={cn('text-[11px] font-bold px-2 py-0.5 rounded-full', SCORE_COLOR(lead.score))}>
                            Score {lead.score}
                          </span>
                        </div>

                        {/* Verifiable progress bar */}
                        {progress && progress.total > 0 && (
                          <div className="mb-2.5">
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-[10px] font-medium text-gray-500">Verificables</span>
                              <span className="text-[10px] font-bold text-gray-600">{progress.fulfilled}/{progress.total}</span>
                            </div>
                            <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                              <div
                                className={cn(
                                  'h-full rounded-full transition-all duration-500',
                                  progress.progress >= 100 ? 'bg-emerald-500' :
                                    progress.progress >= 50 ? 'bg-sky-500' : 'bg-amber-400'
                                )}
                                style={{ width: `${progress.progress}%` }}
                              />
                            </div>
                          </div>
                        )}

                        {/* Tags */}
                        {leadTags.length > 0 && (
                          <div className="flex gap-1 mb-3 flex-wrap">
                            {leadTags.map((tag: any) => (
                              <span key={tag.id} className="text-[10px] font-medium px-1.5 py-0.5 rounded" style={{ backgroundColor: (tag.color || '#6B7280') + '20', color: tag.color || '#6B7280' }}>
                                {tag.name}
                              </span>
                            ))}
                          </div>
                        )}

                        {/* Contact info */}
                        <p className="text-[12px] text-slate-500 line-clamp-1 mb-3">
                          {lead.email || lead.phone || 'Sin datos de contacto'}
                        </p>

                        {/* Footer */}
                        <div className="flex items-center justify-between mt-auto">
                          <div className="flex items-center gap-2">
                            <div className="w-5 h-5 rounded-full bg-slate-200 flex items-center justify-center text-[9px] font-bold text-slate-500">
                              {lead.assigned_agent?.name?.[0] || '?'}
                            </div>
                            <span className="text-[11px] font-medium text-slate-600 truncate max-w-[80px]">
                              {lead.assigned_agent?.name || 'Sin asignar'}
                            </span>
                          </div>

                          {/* Lost button */}
                          <button
                            onClick={e => { e.stopPropagation(); handleLeadLost(lead) }}
                            className="opacity-0 group-hover:opacity-100 text-gray-300 hover:text-red-500 transition p-1"
                            title="Marcar como perdido"
                          >
                            <ThumbsDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )
                  })}

                  {/* Empty / Drop Zone */}
                  {isDragOver && stageLeads.length === 0 && (
                    <div className="h-[180px] border-2 border-dashed border-sky-300 rounded-xl bg-sky-50/30 flex items-center justify-center">
                      <span className="text-sm font-semibold text-sky-400">Soltar aquí</span>
                    </div>
                  )}
                  {!isDragOver && stageLeads.length === 0 && (
                    <div className="h-24 flex items-center justify-center text-xs text-gray-300">Sin leads</div>
                  )}
                </div>
              </div>
            )
          })}

          {/* Add Stage Column */}
          {isAdmin && (
            <div className="flex-shrink-0 w-[290px]">
              <button
                onClick={() => setShowStageManager(true)}
                className="w-full h-12 flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-200 text-slate-400 hover:border-slate-300 hover:text-slate-600 hover:bg-slate-50 transition"
              >
                <Plus className="w-4 h-4" />
                <span className="text-sm font-medium">Añadir etapa</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Lead Detail Panel */}
      {selectedLeadId && (
        <LeadDetailPanel
          leadId={selectedLeadId}
          clientId={clientId}
          isAdmin={isAdmin}
          onClose={() => setSelectedLeadId(null)}
          onLeadUpdated={fetchData}
          onOpenInbox={onOpenChat ? (id) => { setSelectedLeadId(null); onOpenChat(id) } : undefined}
        />
      )}

      {/* Close Modal */}
      {closeLeadId && (
        <LeadCloseModal
          leadId={closeLeadId}
          leadName={closeLeadName}
          clientId={clientId}
          onClose={() => setCloseLeadId(null)}
          onSuccess={() => {
            setCloseLeadId(null)
            fetchData() // Refresh board - closed lead will be excluded
          }}
        />
      )}
    </>
  )
}
