'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
import {
  X, User, Building2, Mail, Phone, MapPin, Tag, Clock, MessageSquare,
  CheckSquare, Trophy, ThumbsDown, ChevronDown, Plus, Bot, ArrowRight,
  Calendar, Star, Globe, Loader2, Edit3, Save, MoreHorizontal,
  CheckCircle2, Circle, ArrowUpRight, Zap, Shield
} from 'lucide-react'
import { cn } from '@/lib/utils'
import toast from 'react-hot-toast'
import LeadCloseModal from './LeadCloseModal'

interface LeadDetailPanelProps {
  leadId: string
  clientId: string
  isAdmin: boolean
  onClose: () => void
  onLeadUpdated?: () => void
  onOpenInbox?: (leadId: string) => void
}

interface Lead {
  id: string
  first_name: string
  last_name: string
  email: string
  phone: string
  company_name: string
  country: string
  city: string
  priority: string
  score: number
  source_channel: string
  outcome: string | null
  outcome_value: number | null
  outcome_at: string | null
  created_at: string
  updated_at: string
  utm_source: string
  utm_medium: string
  utm_campaign: string
  stage: { id: string; name: string; color: string } | null
  assigned_agent: { id: string; name: string; email: string } | null
  pipeline: { id: string; name: string } | null
  tags: Array<{ id: string; name: string; color: string }>
  lost_reason: { id: string; name: string } | null
}

interface Activity {
  id: string
  event_type: string
  title: string
  description: string | null
  metadata: Record<string, any>
  actor_type: string
  created_at: string
}

interface Task {
  id: string
  title: string
  description: string | null
  status: string
  priority: string
  due_date: string | null
  completed_at: string | null
  assignee: { id: string; name: string } | null
}

interface TagItem {
  id: string
  name: string
  color: string
}

interface LeadVerifiable {
  id: string
  name: string
  label: string
  score_value: number
  is_required: boolean
  auto_detect_type: string
  fulfilled: boolean
  fulfilled_at: string | null
  fulfilled_by: string | null
  lead_verifiable_id: string | null
}

const FULFILLED_BY_LABELS: Record<string, { label: string; color: string }> = {
  agent: { label: 'Agente', color: 'text-blue-600' },
  ai: { label: 'IA', color: 'text-purple-600' },
  system: { label: 'Sistema', color: 'text-gray-500' },
  workflow: { label: 'Workflow', color: 'text-emerald-600' },
}

const AUTO_DETECT_ICONS: Record<string, string> = {
  manual: '🖐️',
  lead_replied: '💬',
  lead_replied_positive: '😊',
  requested_info: '📋',
  meeting_scheduled: '📅',
  proposal_sent: '📨',
  custom_workflow: '⚡',
}

const PRIORITY_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  low: { label: 'Baja', color: 'text-green-700', bg: 'bg-green-100' },
  medium: { label: 'Media', color: 'text-yellow-700', bg: 'bg-yellow-100' },
  high: { label: 'Alta', color: 'text-orange-700', bg: 'bg-orange-100' },
  urgent: { label: 'Urgente', color: 'text-red-700', bg: 'bg-red-100' },
}

const EVENT_ICONS: Record<string, { icon: React.ElementType; color: string }> = {
  created: { icon: Plus, color: 'text-blue-500' },
  stage_changed: { icon: ArrowRight, color: 'text-purple-500' },
  assigned: { icon: User, color: 'text-sky-500' },
  score_changed: { icon: Star, color: 'text-yellow-500' },
  tag_added: { icon: Tag, color: 'text-indigo-500' },
  tag_removed: { icon: Tag, color: 'text-gray-400' },
  task_created: { icon: CheckSquare, color: 'text-green-500' },
  task_completed: { icon: CheckSquare, color: 'text-emerald-600' },
  message_sent: { icon: MessageSquare, color: 'text-blue-400' },
  message_received: { icon: MessageSquare, color: 'text-gray-500' },
  outcome_set: { icon: Trophy, color: 'text-emerald-500' },
  ai_handoff: { icon: Bot, color: 'text-purple-500' },
  note_added: { icon: Edit3, color: 'text-gray-500' },
}

const CHANNEL_LABELS: Record<string, string> = {
  whatsapp: '💬 WhatsApp',
  messenger: '💬 Messenger',
  instagram: '📷 Instagram',
  manual: '✏️ Manual',
  web_form: '🌐 Formulario Web',
  meta_form: '📋 Meta Ads Form',
}

type DetailTab = 'info' | 'verifiables' | 'timeline' | 'tasks' | 'inbox'

export default function LeadDetailPanel({ leadId, clientId, isAdmin, onClose, onLeadUpdated, onOpenInbox }: LeadDetailPanelProps) {
  const [lead, setLead] = useState<Lead | null>(null)
  const [activities, setActivities] = useState<Activity[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [allTags, setAllTags] = useState<TagItem[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<DetailTab>('info')
  const [showCloseModal, setShowCloseModal] = useState(false)
  const [editingField, setEditingField] = useState<string | null>(null)
  const [editValues, setEditValues] = useState<Record<string, string>>({})
  const [showTagPicker, setShowTagPicker] = useState(false)
  const [addingTagId, setAddingTagId] = useState<string | null>(null)
  const [removingTagId, setRemovingTagId] = useState<string | null>(null)
  const [newTagName, setNewTagName] = useState('')
  const [newTagColor, setNewTagColor] = useState('#6366F1')
  const [creatingTag, setCreatingTag] = useState(false)
  const tagPickerRef = useRef<HTMLDivElement>(null)
  const [newTaskTitle, setNewTaskTitle] = useState('')
  const [newTaskDueDate, setNewTaskDueDate] = useState('')
  const [creatingTask, setCreatingTask] = useState(false)
  const [newNote, setNewNote] = useState('')
  const [addingNote, setAddingNote] = useState(false)
  const [leadVerifiables, setLeadVerifiables] = useState<LeadVerifiable[]>([])
  const [verifiableScore, setVerifiableScore] = useState(0)
  const [verifiableProgress, setVerifiableProgress] = useState(0)
  const [togglingVerifiable, setTogglingVerifiable] = useState<string | null>(null)
  const [checkingAdvance, setCheckingAdvance] = useState(false)

  const fetchLead = useCallback(async () => {
    try {
      const res = await fetch(`/api/sales/leads/${leadId}`)
      const data = await res.json()
      if (data.lead) setLead(data.lead)
    } catch { /* fallback */ }
  }, [leadId])

  const fetchActivities = useCallback(async () => {
    try {
      const res = await fetch(`/api/sales/leads/${leadId}/activity?limit=50`)
      const data = await res.json()
      setActivities(data.activities || [])
    } catch { /* fallback */ }
  }, [leadId])

  const fetchTasks = useCallback(async () => {
    try {
      const res = await fetch(`/api/sales/tasks?client_id=${clientId}&lead_id=${leadId}`)
      const data = await res.json()
      setTasks(data.tasks || [])
    } catch { /* fallback */ }
  }, [leadId, clientId])

  const fetchTags = useCallback(async () => {
    try {
      const res = await fetch(`/api/sales/tags?client_id=${clientId}`)
      const data = await res.json()
      setAllTags(data.tags || [])
    } catch { /* fallback */ }
  }, [clientId])

  const fetchVerifiables = useCallback(async () => {
    try {
      const res = await fetch(`/api/sales/leads/${leadId}/verifiables`)
      const data = await res.json()
      setLeadVerifiables(data.verifiables || [])
      setVerifiableScore(data.score || 0)
      setVerifiableProgress(data.progress ?? 100)
    } catch { /* fallback */ }
  }, [leadId])

  useEffect(() => {
    async function init() {
      setLoading(true)
      await Promise.all([fetchLead(), fetchActivities(), fetchTasks(), fetchTags(), fetchVerifiables()])
      setLoading(false)
    }
    init()
  }, [fetchLead, fetchActivities, fetchTasks, fetchTags, fetchVerifiables])

  // Close tag picker when clicking outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (tagPickerRef.current && !tagPickerRef.current.contains(e.target as Node)) {
        setShowTagPicker(false)
      }
    }
    if (showTagPicker) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [showTagPicker])

  const handleFieldSave = async (field: string) => {
    const value = editValues[field]
    try {
      await fetch(`/api/sales/leads/${leadId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [field]: value }),
      })
      setLead(prev => prev ? { ...prev, [field]: value } : null)
      setEditingField(null)
      toast.success('Campo actualizado')
      onLeadUpdated?.()
    } catch { toast.error('Error al actualizar') }
  }

  const handleAddTag = async (tagId: string) => {
    if (addingTagId) return
    setAddingTagId(tagId)
    try {
      const res = await fetch(`/api/sales/leads/${leadId}/tags`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tag_id: tagId, client_id: clientId }),
      })
      if (!res.ok) {
        const err = await res.json()
        toast.error(err.error || 'Error al añadir etiqueta')
        return
      }
      const tagToAdd = allTags.find(t => t.id === tagId)
      if (tagToAdd) {
        setLead(prev => prev ? { ...prev, tags: [...(prev.tags || []), tagToAdd] } : null)
      }
      toast.success('Etiqueta añadida')
      onLeadUpdated?.()
    } catch { toast.error('Error al añadir etiqueta') }
    finally { setAddingTagId(null) }
  }

  const handleCreateTag = async () => {
    if (!newTagName.trim() || creatingTag) return
    setCreatingTag(true)
    try {
      // 1. Create the tag
      const resTag = await fetch('/api/sales/tags', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ client_id: clientId, name: newTagName.trim(), color: newTagColor }),
      })
      if (!resTag.ok) { toast.error('Error al crear etiqueta'); return }
      const { tag } = await resTag.json()

      // 2. Add tag to this lead immediately
      const resLink = await fetch(`/api/sales/leads/${leadId}/tags`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tag_id: tag.id, client_id: clientId }),
      })
      if (!resLink.ok) { toast.error('Etiqueta creada pero no se pudo añadir'); return }

      // 3. Update local state
      setAllTags(prev => [...prev, tag])
      setLead(prev => prev ? { ...prev, tags: [...(prev.tags || []), tag] } : null)
      setNewTagName('')
      setNewTagColor('#6366F1')
      toast.success(`Etiqueta "${tag.name}" creada y añadida`)
      onLeadUpdated?.()
    } catch { toast.error('Error') }
    finally { setCreatingTag(false) }
  }

  const handleRemoveTag = async (tagId: string) => {
    if (removingTagId) return
    setRemovingTagId(tagId)
    // Optimistic: remove immediately from local state
    setLead(prev => prev ? {
      ...prev,
      tags: (prev.tags || []).filter(t => t.id !== tagId)
    } : null)
    try {
      const res = await fetch(`/api/sales/leads/${leadId}/tags?tag_id=${tagId}`, { method: 'DELETE' })
      if (!res.ok) {
        // Rollback on failure
        await fetchLead()
        toast.error('Error al eliminar etiqueta')
      } else {
        onLeadUpdated?.()
      }
    } catch {
      await fetchLead() // rollback
      toast.error('Error al eliminar etiqueta')
    } finally { setRemovingTagId(null) }
  }

  const handleCreateTask = async () => {
    if (!newTaskTitle.trim()) return
    setCreatingTask(true)
    try {
      await fetch('/api/sales/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: clientId,
          lead_id: leadId,
          title: newTaskTitle,
          due_date: newTaskDueDate || null,
        }),
      })
      setNewTaskTitle('')
      setNewTaskDueDate('')
      await fetchTasks()
      toast.success('Tarea creada')
    } catch { toast.error('Error al crear tarea') }
    finally { setCreatingTask(false) }
  }

  const handleCompleteTask = async (taskId: string) => {
    try {
      await fetch(`/api/sales/tasks/${taskId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'completed' }),
      })
      await fetchTasks()
      await fetchActivities()
    } catch { toast.error('Error al completar tarea') }
  }

  const handleAddNote = async () => {
    if (!newNote.trim()) return
    setAddingNote(true)
    try {
      await fetch(`/api/sales/leads/${leadId}/activity`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: clientId,
          event_type: 'note_added',
          title: newNote,
          actor_type: 'agent',
        }),
      })
      setNewNote('')
      await fetchActivities()
      toast.success('Nota añadida')
    } catch { toast.error('Error') }
    finally { setAddingNote(false) }
  }

  const handleToggleVerifiable = async (verifiableId: string, currentFulfilled: boolean) => {
    setTogglingVerifiable(verifiableId)
    try {
      const res = await fetch(`/api/sales/leads/${leadId}/verifiables`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          verifiable_id: verifiableId,
          fulfilled: !currentFulfilled,
          fulfilled_by: 'agent',
        }),
      })
      const data = await res.json()
      if (data.lead_verifiable) {
        await fetchVerifiables()
        await fetchActivities()
        setLead(prev => prev ? { ...prev, score: data.new_score } : null)
        toast.success(!currentFulfilled ? 'Verificable cumplido ✅' : 'Verificable desmarcado')
        onLeadUpdated?.()
      }
    } catch { toast.error('Error al actualizar verificable') }
    finally { setTogglingVerifiable(null) }
  }

  const handleCheckAdvance = async () => {
    setCheckingAdvance(true)
    try {
      const res = await fetch(`/api/sales/leads/${leadId}/check-advance`, { method: 'POST' })
      const data = await res.json()
      if (data.advanced) {
        toast.success(`🔄 Lead avanzó a: ${data.to_stage?.name}`)
        await fetchLead()
        await fetchActivities()
        await fetchVerifiables()
        onLeadUpdated?.()
      } else {
        toast(data.reason || 'El lead no cumple los verificables para avanzar', { icon: 'ℹ️' })
      }
    } catch { toast.error('Error al evaluar avance') }
    finally { setCheckingAdvance(false) }
  }

  const handlePriorityChange = async (newPriority: string) => {
    try {
      await fetch(`/api/sales/leads/${leadId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ priority: newPriority }),
      })
      setLead(prev => prev ? { ...prev, priority: newPriority } : null)
      onLeadUpdated?.()
    } catch { toast.error('Error') }
  }

  if (loading || !lead) {
    return (
      <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-sm flex justify-end">
        <div className="w-full max-w-2xl bg-white shadow-2xl flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-gray-300" />
        </div>
      </div>
    )
  }

  const displayName = lead.company_name || `${lead.first_name} ${lead.last_name}`.trim()
  const subName = lead.company_name ? `${lead.first_name} ${lead.last_name}`.trim() : null
  const priorityCfg = PRIORITY_CONFIG[lead.priority] || PRIORITY_CONFIG.medium
  const availableTags = allTags.filter(t => !lead.tags?.some(lt => lt.id === t.id))

  const requiredVerifiables = leadVerifiables.filter(v => v.is_required)
  const fulfilledRequired = requiredVerifiables.filter(v => v.fulfilled)

  const TABS: { id: DetailTab; label: string; icon: React.ElementType; count?: number }[] = [
    { id: 'info', label: 'Información', icon: User },
    { id: 'verifiables', label: 'Verificables', icon: CheckCircle2, count: leadVerifiables.length > 0 ? fulfilledRequired.length : undefined },
    { id: 'timeline', label: 'Timeline', icon: Clock, count: activities.length },
    { id: 'tasks', label: 'Tareas', icon: CheckSquare, count: tasks.filter(t => t.status === 'pending').length },
    { id: 'inbox', label: 'Chat', icon: MessageSquare },
  ]

  return (
    <>
      <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-sm flex justify-end" onClick={onClose}>
        <div
          className="w-full max-w-2xl bg-white shadow-2xl flex flex-col animate-in slide-in-from-right duration-300"
          onClick={e => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex-shrink-0 border-b border-gray-200">
            <div className="px-6 py-4 flex items-start justify-between">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-11 h-11 rounded-full bg-gradient-to-br from-slate-700 to-slate-900 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                  {lead.first_name?.[0]}{lead.last_name?.[0]}
                </div>
                <div className="min-w-0">
                  <h2 className="text-lg font-bold text-gray-900 truncate">{displayName}</h2>
                  {subName && <p className="text-sm text-gray-500">{subName}</p>}
                  <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                    {lead.stage && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full text-white" style={{ backgroundColor: lead.stage.color }}>
                        {lead.stage.name}
                      </span>
                    )}
                    {lead.outcome === 'won' && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 flex items-center gap-1">
                        <Trophy className="w-3 h-3" /> Ganado{lead.outcome_value ? ` — $${lead.outcome_value.toLocaleString()}` : ''}
                      </span>
                    )}
                    {lead.outcome === 'lost' && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-red-100 text-red-700 flex items-center gap-1">
                        <ThumbsDown className="w-3 h-3" /> Perdido{lead.lost_reason ? ` — ${lead.lost_reason.name}` : ''}
                      </span>
                    )}
                    <span className={cn('text-[11px] font-semibold px-2 py-0.5 rounded-full', priorityCfg.bg, priorityCfg.color)}>
                      {priorityCfg.label}
                    </span>
                    <span className="text-[11px] font-medium text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
                      Score: {lead.score}/100
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                {!lead.outcome && (
                  <button
                    onClick={() => setShowCloseModal(true)}
                    className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-slate-800 text-white hover:bg-slate-700 transition"
                  >
                    Cerrar lead
                  </button>
                )}
                <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Tabs */}
            <div className="flex px-6 gap-0 -mb-px">
              {TABS.map(tab => {
                const Icon = tab.icon
                const active = activeTab === tab.id
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      'flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold border-b-2 transition-all',
                      active
                        ? 'border-slate-800 text-slate-800'
                        : 'border-transparent text-gray-400 hover:text-gray-600'
                    )}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {tab.label}
                    {tab.count !== undefined && tab.count > 0 && (
                      <span className={cn(
                        'text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[18px] text-center',
                        active ? 'bg-slate-800 text-white' : 'bg-gray-200 text-gray-600'
                      )}>
                        {tab.count}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto">
            {/* ═══ INFO TAB ═══ */}
            {activeTab === 'info' && (
              <div className="p-6 space-y-6">
                {/* Contact */}
                <section>
                  <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Contacto</h3>
                  <div className="space-y-2.5">
                    {[
                      { icon: Building2, label: 'Empresa', field: 'company_name', value: lead.company_name },
                      { icon: User, label: 'Nombre', field: null, value: `${lead.first_name} ${lead.last_name}` },
                      { icon: Mail, label: 'Email', field: 'email', value: lead.email },
                      { icon: Phone, label: 'Teléfono', field: 'phone', value: lead.phone },
                      { icon: MapPin, label: 'Ubicación', field: null, value: [lead.city, lead.country].filter(Boolean).join(', ') },
                    ].map(({ icon: Icon, label, field, value }) => (
                      <div key={label} className="flex items-center gap-3 group">
                        <Icon className="w-4 h-4 text-gray-400 flex-shrink-0" />
                        <span className="text-sm text-gray-500 w-20 flex-shrink-0">{label}</span>
                        {editingField === field && field ? (
                          <div className="flex items-center gap-1.5 flex-1">
                            <input
                              className="flex-1 text-sm border border-gray-300 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-sky-500"
                              value={editValues[field] || value || ''}
                              onChange={e => setEditValues(prev => ({ ...prev, [field]: e.target.value }))}
                              autoFocus
                              onKeyDown={e => e.key === 'Enter' && handleFieldSave(field)}
                            />
                            <button onClick={() => handleFieldSave(field)} className="text-green-600 hover:text-green-700">
                              <Save className="w-3.5 h-3.5" />
                            </button>
                            <button onClick={() => setEditingField(null)} className="text-gray-400 hover:text-gray-600">
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            <span className="text-sm font-medium text-gray-800 truncate">{value || '—'}</span>
                            {field && (
                              <button
                                onClick={() => { setEditingField(field); setEditValues(prev => ({ ...prev, [field]: value || '' })) }}
                                className="opacity-0 group-hover:opacity-100 text-gray-400 hover:text-gray-600 transition"
                              >
                                <Edit3 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </section>

                {/* Priority */}
                <section>
                  <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Prioridad</h3>
                  <div className="flex gap-2">
                    {Object.entries(PRIORITY_CONFIG).map(([key, cfg]) => (
                      <button
                        key={key}
                        onClick={() => handlePriorityChange(key)}
                        className={cn(
                          'text-xs font-semibold px-3 py-1.5 rounded-lg border transition-all',
                          lead.priority === key
                            ? `${cfg.bg} ${cfg.color} border-current ring-1 ring-current/30`
                            : 'border-gray-200 text-gray-500 hover:bg-gray-50'
                        )}
                      >
                        {cfg.label}
                      </button>
                    ))}
                  </div>
                </section>

                {/* Tags */}
                <section>
                  <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Etiquetas</h3>
                  <div className="flex flex-wrap gap-2">
                    {(lead.tags || []).map(tag => (
                      <span
                        key={tag.id}
                        className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full border transition-opacity"
                        style={{ backgroundColor: tag.color + '20', borderColor: tag.color + '40', color: tag.color,
                          opacity: removingTagId === tag.id ? 0.4 : 1 }}
                      >
                        {tag.name}
                        <button
                          onClick={() => handleRemoveTag(tag.id)}
                          disabled={removingTagId === tag.id}
                          className="hover:opacity-70 disabled:cursor-wait"
                        >
                          {removingTagId === tag.id
                            ? <Loader2 className="w-3 h-3 animate-spin" />
                            : <X className="w-3 h-3" />
                          }
                        </button>
                      </span>
                    ))}
                    <div className="relative" ref={tagPickerRef}>
                      <button
                        onClick={() => setShowTagPicker(!showTagPicker)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-gray-500 px-2.5 py-1 rounded-full border border-dashed border-gray-300 hover:border-gray-400 hover:text-gray-700 transition"
                      >
                        <Plus className="w-3 h-3" /> Añadir
                      </button>
                      {showTagPicker && (
                        <div className="absolute top-full left-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-xl z-20 w-60 overflow-hidden">
                          {/* Existing tags list */}
                          {availableTags.length > 0 && (
                            <div className="max-h-36 overflow-y-auto py-1">
                              {availableTags.map(tag => (
                                <button
                                  key={tag.id}
                                  onClick={() => handleAddTag(tag.id)}
                                  disabled={addingTagId === tag.id}
                                  className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50 flex items-center gap-2 disabled:opacity-60 disabled:cursor-wait transition"
                                >
                                  {addingTagId === tag.id
                                    ? <Loader2 className="w-3 h-3 flex-shrink-0 animate-spin text-gray-400" />
                                    : <div className="w-3 h-3 rounded-full flex-shrink-0 ring-1 ring-black/10" style={{ backgroundColor: tag.color }} />
                                  }
                                  <span className="truncate">{tag.name}</span>
                                </button>
                              ))}
                            </div>
                          )}

                          {/* Divider + Create new */}
                          <div className="border-t border-gray-100 p-2.5 space-y-2 bg-gray-50/60">
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider px-1">
                              {availableTags.length === 0 ? '✓ Todas añadidas — Crear nueva etiqueta' : 'Nueva etiqueta'}
                            </p>
                            <input
                              className="w-full border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-400 bg-white"
                              placeholder="Nombre de la etiqueta..."
                              value={newTagName}
                              onChange={e => setNewTagName(e.target.value)}
                              onKeyDown={e => e.key === 'Enter' && handleCreateTag()}
                              autoFocus={availableTags.length === 0}
                            />
                            {/* Color swatches */}
                            <div className="flex gap-1.5 flex-wrap">
                              {['#6366F1','#EC4899','#F59E0B','#10B981','#3B82F6','#EF4444','#8B5CF6','#14B8A6','#F97316','#64748B'].map(c => (
                                <button
                                  key={c}
                                  onClick={() => setNewTagColor(c)}
                                  className="w-5 h-5 rounded-full transition-all hover:scale-110"
                                  style={{ backgroundColor: c, outline: newTagColor === c ? `2px solid ${c}` : 'none', outlineOffset: '2px' }}
                                />
                              ))}
                            </div>
                            <button
                              onClick={handleCreateTag}
                              disabled={!newTagName.trim() || creatingTag}
                              className="w-full flex items-center justify-center gap-1.5 bg-indigo-600 text-white text-xs font-semibold py-1.5 rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition"
                            >
                              {creatingTag ? <Loader2 className="w-3 h-3 animate-spin" /> : <Plus className="w-3 h-3" />}
                              Crear y añadir
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </section>

                {/* Source / Origin */}
                <section>
                  <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Origen</h3>
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-sm">
                      <Globe className="w-4 h-4 text-gray-400" />
                      <span className="text-gray-500">Canal:</span>
                      <span className="font-medium text-gray-800">{CHANNEL_LABELS[lead.source_channel] || lead.source_channel}</span>
                    </div>
                    {(lead.utm_source || lead.utm_medium || lead.utm_campaign) && (
                      <div className="bg-gray-50 rounded-lg p-3 space-y-1.5">
                        {lead.utm_source && <p className="text-xs text-gray-600"><span className="font-semibold">Source:</span> {lead.utm_source}</p>}
                        {lead.utm_medium && <p className="text-xs text-gray-600"><span className="font-semibold">Medium:</span> {lead.utm_medium}</p>}
                        {lead.utm_campaign && <p className="text-xs text-gray-600"><span className="font-semibold">Campaign:</span> {lead.utm_campaign}</p>}
                        {lead.utm_term && <p className="text-xs text-gray-600"><span className="font-semibold">Term:</span> {lead.utm_term}</p>}
                        {lead.utm_content && <p className="text-xs text-gray-600"><span className="font-semibold">Content:</span> {lead.utm_content}</p>}
                      </div>
                    )}
                  </div>
                </section>

                {/* Details */}
                <section>
                  <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Detalles</h3>
                  <div className="space-y-2 text-sm text-gray-600">
                    <div className="flex justify-between">
                      <span>Pipeline</span>
                      <span className="font-medium text-gray-800">{lead.pipeline?.name || 'Sin pipeline'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Agente</span>
                      <span className="font-medium text-gray-800">{lead.assigned_agent?.name || 'Sin asignar'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Creado</span>
                      <span className="font-medium text-gray-800">{new Date(lead.created_at).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Última actualización</span>
                      <span className="font-medium text-gray-800">{new Date(lead.updated_at).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                    </div>
                  </div>
                </section>

                {/* Action: Open Inbox */}
                {onOpenInbox && (
                  <button
                    onClick={() => onOpenInbox(leadId)}
                    className="w-full flex items-center justify-center gap-2 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm rounded-xl transition"
                  >
                    <MessageSquare className="w-4 h-4" />
                    Abrir conversación en Inbox
                  </button>
                )}
              </div>
            )}

            {/* ═══ TIMELINE TAB ═══ */}
            {activeTab === 'timeline' && (
              <div className="p-6 space-y-4">
                {/* Add note */}
                <div className="flex gap-2">
                  <input
                    className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                    placeholder="Añadir una nota..."
                    value={newNote}
                    onChange={e => setNewNote(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleAddNote()}
                  />
                  <button
                    onClick={handleAddNote}
                    disabled={addingNote || !newNote.trim()}
                    className="px-4 py-2 bg-slate-800 text-white text-sm font-medium rounded-lg hover:bg-slate-700 disabled:opacity-50 transition"
                  >
                    {addingNote ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Añadir'}
                  </button>
                </div>

                {/* Timeline */}
                <div className="relative">
                  <div className="absolute left-[15px] top-0 bottom-0 w-px bg-gray-200" />
                  {activities.length === 0 ? (
                    <p className="text-sm text-gray-400 pl-10 py-8">Sin actividad registrada</p>
                  ) : activities.map(activity => {
                    const evCfg = EVENT_ICONS[activity.event_type] || { icon: MoreHorizontal, color: 'text-gray-400' }
                    const Icon = evCfg.icon
                    return (
                      <div key={activity.id} className="relative flex gap-3 pb-5 last:pb-0">
                        <div className={cn('w-8 h-8 rounded-full bg-white border-2 border-gray-200 flex items-center justify-center z-10 flex-shrink-0', evCfg.color)}>
                          <Icon className="w-3.5 h-3.5" />
                        </div>
                        <div className="flex-1 min-w-0 pt-0.5">
                          <p className="text-sm text-gray-800 font-medium">{activity.title}</p>
                          {activity.description && (
                            <p className="text-xs text-gray-500 mt-0.5">{activity.description}</p>
                          )}
                          <p className="text-[11px] text-gray-400 mt-1">
                            {new Date(activity.created_at).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                            {activity.actor_type === 'ai' && <span className="ml-2 text-purple-500 font-semibold">IA</span>}
                            {activity.actor_type === 'system' && <span className="ml-2 text-gray-400 font-semibold">Sistema</span>}
                          </p>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {/* ═══ TASKS TAB ═══ */}
            {activeTab === 'tasks' && (
              <div className="p-6 space-y-4">
                {/* Create task */}
                <div className="bg-gray-50 rounded-xl p-4 space-y-3 border border-gray-200">
                  <input
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 bg-white"
                    placeholder="Nueva tarea (ej: contactar mañana)..."
                    value={newTaskTitle}
                    onChange={e => setNewTaskTitle(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleCreateTask()}
                  />
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1.5 text-sm text-gray-500">
                      <Calendar className="w-4 h-4" />
                      <input
                        type="datetime-local"
                        className="border border-gray-200 rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-sky-500"
                        value={newTaskDueDate}
                        onChange={e => setNewTaskDueDate(e.target.value)}
                      />
                    </div>
                    <button
                      onClick={handleCreateTask}
                      disabled={creatingTask || !newTaskTitle.trim()}
                      className="ml-auto flex items-center gap-1.5 bg-slate-800 text-white text-sm font-medium px-4 py-1.5 rounded-lg hover:bg-slate-700 disabled:opacity-50 transition"
                    >
                      {creatingTask ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                      Crear
                    </button>
                  </div>
                </div>

                {/* Task list */}
                {tasks.length === 0 ? (
                  <p className="text-sm text-gray-400 text-center py-8">Sin tareas para este lead</p>
                ) : tasks.map(task => {
                  const isOverdue = task.due_date && new Date(task.due_date) < new Date() && task.status === 'pending'
                  return (
                    <div
                      key={task.id}
                      className={cn(
                        'flex items-start gap-3 p-3 rounded-xl border transition',
                        task.status === 'completed' ? 'bg-gray-50 border-gray-100 opacity-60' :
                          isOverdue ? 'bg-red-50 border-red-200' : 'bg-white border-gray-200'
                      )}
                    >
                      <button
                        onClick={() => task.status === 'pending' && handleCompleteTask(task.id)}
                        className={cn(
                          'w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 mt-0.5 transition',
                          task.status === 'completed' ? 'bg-emerald-500 border-emerald-500 text-white' :
                            'border-gray-300 hover:border-emerald-400'
                        )}
                      >
                        {task.status === 'completed' && <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>}
                      </button>
                      <div className="flex-1 min-w-0">
                        <p className={cn('text-sm font-medium', task.status === 'completed' ? 'text-gray-400 line-through' : 'text-gray-800')}>
                          {task.title}
                        </p>
                        {task.due_date && (
                          <p className={cn('text-xs mt-1', isOverdue ? 'text-red-600 font-semibold' : 'text-gray-400')}>
                            <Clock className="w-3 h-3 inline mr-1" />
                            {isOverdue ? 'Vencida: ' : ''}
                            {new Date(task.due_date).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                          </p>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            {/* ═══ VERIFIABLES TAB ═══ */}
            {activeTab === 'verifiables' && (
              <div className="p-6 space-y-5">
                {/* Progress header */}
                <div className="bg-gradient-to-br from-slate-50 to-gray-50 rounded-xl border border-gray-200 p-4">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <p className="text-sm font-semibold text-gray-800">Progreso de etapa</p>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {lead.stage ? `Etapa actual: ${lead.stage.name}` : 'Sin etapa'}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-2xl font-bold text-gray-800">{verifiableScore}<span className="text-sm font-normal text-gray-400">/100</span></p>
                      <p className="text-[10px] text-gray-400 uppercase font-semibold">Score</p>
                    </div>
                  </div>
                  <div className="w-full h-2.5 bg-gray-200 rounded-full overflow-hidden">
                    <div
                      className={cn(
                        'h-full rounded-full transition-all duration-700',
                        verifiableProgress >= 100 ? 'bg-emerald-500' :
                          verifiableProgress >= 50 ? 'bg-sky-500' : 'bg-amber-400'
                      )}
                      style={{ width: `${verifiableProgress}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between mt-2">
                    <span className="text-[11px] font-medium text-gray-500">
                      {fulfilledRequired.length} de {requiredVerifiables.length} requeridos cumplidos
                    </span>
                    <span className={cn(
                      'text-[11px] font-bold px-2 py-0.5 rounded-full',
                      verifiableProgress >= 100 ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-600'
                    )}>
                      {verifiableProgress}%
                    </span>
                  </div>
                </div>

                {/* Check advance button */}
                <button
                  onClick={handleCheckAdvance}
                  disabled={checkingAdvance || verifiableProgress < 100}
                  className={cn(
                    'w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold transition',
                    verifiableProgress >= 100
                      ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                      : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                  )}
                >
                  {checkingAdvance ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowUpRight className="w-4 h-4" />}
                  {verifiableProgress >= 100 ? 'Evaluar avance automático' : 'Completa los verificables requeridos para avanzar'}
                </button>

                {/* Verifiables list */}
                {leadVerifiables.length === 0 ? (
                  <div className="text-center py-8">
                    <Shield className="w-10 h-10 text-gray-200 mx-auto mb-2" />
                    <p className="text-sm text-gray-400">No hay verificables configurados para esta etapa</p>
                    <p className="text-xs text-gray-300 mt-1">Configura verificables en Gestionar etapas del pipeline</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Verificables</p>
                    {leadVerifiables.map(v => {
                      const isToggling = togglingVerifiable === v.id
                      const fulfilledCfg = v.fulfilled_by ? FULFILLED_BY_LABELS[v.fulfilled_by] : null
                      return (
                        <div
                          key={v.id}
                          className={cn(
                            'flex items-start gap-3 p-3 rounded-xl border transition-all',
                            v.fulfilled ? 'bg-emerald-50/60 border-emerald-200' : 'bg-white border-gray-200 hover:border-gray-300'
                          )}
                        >
                          <button
                            onClick={() => handleToggleVerifiable(v.id, v.fulfilled)}
                            disabled={isToggling}
                            className="flex-shrink-0 mt-0.5 transition"
                          >
                            {isToggling ? (
                              <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
                            ) : v.fulfilled ? (
                              <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                            ) : (
                              <Circle className="w-5 h-5 text-gray-300 hover:text-emerald-400" />
                            )}
                          </button>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className={cn('text-sm font-medium', v.fulfilled ? 'text-emerald-800' : 'text-gray-800')}>
                                {v.label}
                              </span>
                              {v.is_required && (
                                <span className="text-[9px] font-bold text-amber-600 bg-amber-50 border border-amber-200 px-1 py-0.5 rounded">Requerido</span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="text-[10px] text-gray-400">
                                {AUTO_DETECT_ICONS[v.auto_detect_type] || '📌'} {v.auto_detect_type === 'manual' ? 'Manual' : v.auto_detect_type.replace(/_/g, ' ')}
                              </span>
                              {v.fulfilled && fulfilledCfg && (
                                <span className={cn('text-[10px] font-medium', fulfilledCfg.color)}>
                                  por {fulfilledCfg.label}
                                </span>
                              )}
                              {v.fulfilled_at && (
                                <span className="text-[10px] text-gray-400">
                                  {new Date(v.fulfilled_at).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex-shrink-0 text-right">
                            <span className={cn(
                              'text-xs font-bold',
                              v.fulfilled ? 'text-emerald-600' : 'text-gray-400'
                            )}>
                              +{v.score_value} pts
                            </span>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}

                {/* Score breakdown */}
                {leadVerifiables.length > 0 && (
                  <div className="bg-gray-50 rounded-xl border border-gray-200 p-3">
                    <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-2">Desglose de scoring</p>
                    <div className="space-y-1">
                      {leadVerifiables.filter(v => v.fulfilled).map(v => (
                        <div key={v.id} className="flex items-center justify-between text-xs">
                          <span className="text-gray-600">✅ {v.label}</span>
                          <span className="font-semibold text-emerald-600">+{v.score_value}</span>
                        </div>
                      ))}
                      {leadVerifiables.filter(v => v.fulfilled).length === 0 && (
                        <p className="text-xs text-gray-400">Ningún verificable cumplido aún</p>
                      )}
                      <div className="border-t border-gray-200 pt-1 mt-1 flex items-center justify-between text-xs font-bold">
                        <span className="text-gray-700">Total</span>
                        <span className="text-gray-800">{verifiableScore} pts</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ═══ INBOX TAB ═══ */}
            {activeTab === 'inbox' && (
              <div className="p-6 flex flex-col items-center justify-center py-16 text-center">
                <MessageSquare className="w-12 h-12 text-gray-200 mb-3" />
                <p className="text-sm text-gray-500 mb-4">Usa el Inbox completo para chatear con este lead</p>
                {onOpenInbox && (
                  <button
                    onClick={() => onOpenInbox(leadId)}
                    className="flex items-center gap-2 bg-slate-800 text-white px-6 py-2.5 rounded-xl text-sm font-semibold hover:bg-slate-700 transition"
                  >
                    <MessageSquare className="w-4 h-4" /> Abrir en Inbox
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {showCloseModal && (
        <LeadCloseModal
          leadId={leadId}
          leadName={displayName}
          clientId={clientId}
          onClose={() => setShowCloseModal(false)}
          onSuccess={(out) => {
            setShowCloseModal(false)
            setLead(prev => prev ? { ...prev, outcome: out } : null)
            fetchLead()
            fetchActivities()
            onLeadUpdated?.()
          }}
        />
      )}
    </>
  )
}
