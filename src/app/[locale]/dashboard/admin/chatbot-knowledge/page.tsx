'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  BrainCircuit,
  FilePlus2,
  Loader2,
  Pencil,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { toast } from 'react-hot-toast'
import DashboardLayout from '@/components/DashboardLayout'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

type CompanyOption = {
  id: string
  name: string
}

type KnowledgeEntry = {
  id: string
  company_id: string | null
  company_name?: string | null
  title: string
  category: string | null
  subcategory: string | null
  client_label: string | null
  question: string
  answer: string
  response_type: string | null
  channel: string | null
  access_level: string | null
  status: string | null
  priority: number | null
  source: string | null
  source_updated_at: string | null
  observations: string | null
  tags: string[]
  is_active: boolean
  created_at: string
  updated_at: string
}

type Personality = {
  id: string
  company_id: string | null
  company_name?: string | null
  display_name: string
  tone: string
  instructions: string
  welcome_message: string | null
  is_active: boolean
}

type KnowledgePreview = {
  totalCount: number
  activeCount: number
  sample: KnowledgeEntry[]
  status: 'ok' | 'empty'
}

type SelectOption = {
  value: string
  label: string
}

const KNOWLEDGE_CATEGORY_OPTIONS = [
  { value: 'Agentes IA', subcategories: ['Tecnología'] },
  { value: 'Consultoría', subcategories: ['PMD Plan de Mercadeo Digital'] },
  { value: 'Info', subcategories: ['Atención', 'Campañas'] },
  { value: 'Sales Center', subcategories: ['Leads', 'Oportunidades'] },
  { value: 'Soporte', subcategories: ['Categorías', 'Fecha de Resolución', 'Prioridades'] },
  { value: 'Tecnología', subcategories: ['Hosting', 'Soporte'] },
  { value: 'Ventas', subcategories: ['Contacto con vendedor', 'Planes'] },
]

const KNOWLEDGE_TYPE_OPTIONS: SelectOption[] = [
  { value: 'respuesta_corta', label: 'Respuesta corta' },
  { value: 'respuesta_larga', label: 'Respuesta larga' },
]
const KNOWLEDGE_CLIENT_SCOPE_OPTIONS: SelectOption[] = [
  { value: 'general', label: 'General' },
  { value: 'hosting', label: 'Hosting' },
  { value: 'tecnología', label: 'Tecnología' },
]
const KNOWLEDGE_CHANNEL_OPTIONS: SelectOption[] = [
  { value: 'Portal', label: 'Portal' },
  { value: 'Todos', label: 'Todos' },
  { value: 'Web', label: 'Web' },
]
const KNOWLEDGE_ACCESS_LEVEL_OPTIONS: SelectOption[] = [
  { value: 'Limitado', label: 'Limitado' },
  { value: 'Privado', label: 'Privado' },
  { value: 'Público', label: 'Público' },
]
const KNOWLEDGE_STATUS_OPTIONS: SelectOption[] = [
  { value: 'activo', label: 'Activo' },
  { value: 'inactivo', label: 'Inactivo' },
  { value: 'pendiente', label: 'Pendiente' },
]
const KNOWLEDGE_PRIORITY_OPTIONS = ['1', '2', '3', '4', '5']
const KNOWLEDGE_SOURCE_OPTIONS = [
  'Clientify',
  'CRM',
  'Documentos Servicio',
  'Equipo MT Agencia',
  'Google ADS',
  'Google Analytics',
  'Google My Business',
  'Google Search Console',
  'HubSpot',
  'LinkedIn',
  'Meta',
  'Portal Soporte (Tickets)',
  'RD Station',
  'SharePoint',
  'Tik Tok',
]

const EMPTY_ENTRY_FORM = {
  id: '',
  companyId: '',
  category: '',
  subcategory: '',
  clientLabel: 'general',
  question: '',
  answer: '',
  responseType: '',
  channel: '',
  accessLevel: '',
  status: 'activo',
  priority: '',
  source: '',
  sourceUpdatedAt: '',
  observations: '',
}

const EMPTY_PERSONALITY_FORM = {
  companyId: '',
  displayName: 'Asistente IA',
  tone: 'Cercano, claro y profesional',
  instructions: '',
  welcomeMessage: '',
  isActive: true,
}

function formatKnowledgeDate(date = new Date()) {
  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'America/Bogota',
  }).format(date)
}

function normalizeKnowledgeDate(value?: string | null) {
  const raw = String(value || '').trim()
  if (!raw) return ''

  if (/^\d{2}\/\d{2}\/\d{4}$/.test(raw)) {
    return raw
  }

  if (/^\d+$/.test(raw)) {
    const excelSerial = Number(raw)
    if (Number.isFinite(excelSerial) && excelSerial > 20000 && excelSerial < 80000) {
      const excelEpochUtc = Date.UTC(1899, 11, 30)
      const date = new Date(excelEpochUtc + (excelSerial * 24 * 60 * 60 * 1000))
      return new Intl.DateTimeFormat('es-CO', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(date)
    }
  }

  const parsed = new Date(raw)
  if (!Number.isNaN(parsed.getTime())) {
    return formatKnowledgeDate(parsed)
  }

  return raw
}

export default function AdminChatbotKnowledgePage() {
  const [companies, setCompanies] = useState<CompanyOption[]>([])
  const [entries, setEntries] = useState<KnowledgeEntry[]>([])
  const [preview, setPreview] = useState<KnowledgePreview | null>(null)
  const [personalities, setPersonalities] = useState<Personality[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [savingEntry, setSavingEntry] = useState(false)
  const [savingPersonality, setSavingPersonality] = useState(false)
  const [error, setError] = useState('')
  const [entryForm, setEntryForm] = useState(EMPTY_ENTRY_FORM)
  const [personalityForm, setPersonalityForm] = useState(EMPTY_PERSONALITY_FORM)
  const [entryModalOpen, setEntryModalOpen] = useState(false)
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'knowledge' | 'personality'>('knowledge')

  const filteredEntries = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return entries

    return entries.filter((entry) => (
      entry.id.toLowerCase().includes(query)
      || String(entry.category || '').toLowerCase().includes(query)
      || String(entry.subcategory || '').toLowerCase().includes(query)
      || String(entry.client_label || '').toLowerCase().includes(query)
      || entry.question.toLowerCase().includes(query)
      || entry.answer.toLowerCase().includes(query)
      || entry.tags.some((tag) => tag.toLowerCase().includes(query))
      || String(entry.company_name || 'general').toLowerCase().includes(query)
    ))
  }, [entries, search])

  const globalPersonality = personalities.find((item) => !item.company_id) || null
  const companyPersonalities = personalities.filter((item) => item.company_id)
  const isEditingEntry = editingEntryId !== null
  const availableSubcategories = useMemo(() => (
    KNOWLEDGE_CATEGORY_OPTIONS.find((item) => item.value === entryForm.category)?.subcategories || []
  ), [entryForm.category])
  const responseTypeLabelMap = useMemo(
    () => Object.fromEntries(KNOWLEDGE_TYPE_OPTIONS.map((option) => [option.value, option.label])),
    []
  )
  const clientLabelMap = useMemo(
    () => Object.fromEntries(KNOWLEDGE_CLIENT_SCOPE_OPTIONS.map((option) => [option.value, option.label])),
    []
  )
  const statusLabelMap = useMemo(
    () => Object.fromEntries(KNOWLEDGE_STATUS_OPTIONS.map((option) => [option.value, option.label])),
    []
  )

  const loadData = async () => {
    setLoading(true)
    setError('')

    try {
      const [knowledgeRes, companiesRes] = await Promise.all([
        fetch('/api/admin/chatbot/knowledge'),
        fetch('/api/companies'),
      ])

      const knowledgeData = await knowledgeRes.json().catch(() => ({}))
      const companiesData = await companiesRes.json().catch(() => ({}))

      if (!knowledgeRes.ok) {
        throw new Error(knowledgeData?.error || 'No se pudo cargar la base de conocimiento')
      }

      setEntries(Array.isArray(knowledgeData?.entries) ? knowledgeData.entries as KnowledgeEntry[] : [])
      setPreview((knowledgeData?.preview as KnowledgePreview | undefined) || null)
      setPersonalities(Array.isArray(knowledgeData?.personalities) ? knowledgeData.personalities as Personality[] : [])
      setCompanies(
        Array.isArray(companiesData?.companies)
          ? [...companiesData.companies as CompanyOption[]].sort((a, b) => a.name.localeCompare(b.name, 'es'))
          : []
      )
    } catch (err) {
      const message = (err as Error).message || 'No se pudo cargar la base de conocimiento'
      setError(message)
      toast.error(message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadData()
  }, [])

  useEffect(() => {
    const selected = personalities.find((item) => (item.company_id || '') === personalityForm.companyId)
    if (!selected) return

    setPersonalityForm({
      companyId: selected.company_id || '',
      displayName: selected.display_name,
      tone: selected.tone,
      instructions: selected.instructions,
      welcomeMessage: selected.welcome_message || '',
      isActive: selected.is_active,
    })
  }, [personalities, personalityForm.companyId])

  const resetEntryForm = () => setEntryForm(EMPTY_ENTRY_FORM)

  const openCreateModal = () => {
    setEditingEntryId(null)
    setEntryForm({
      ...EMPTY_ENTRY_FORM,
      sourceUpdatedAt: formatKnowledgeDate(),
    })
    setEntryModalOpen(true)
  }

  const handleEditEntry = (entry: KnowledgeEntry) => {
    setEditingEntryId(entry.id)
    setEntryForm({
      id: entry.id,
      companyId: entry.company_id || '',
      category: entry.category || '',
      subcategory: entry.subcategory || '',
      clientLabel: entry.client_label || 'general',
      question: entry.question,
      answer: entry.answer,
      responseType: entry.response_type || '',
      channel: entry.channel || '',
      accessLevel: entry.access_level || '',
      status: entry.status || (entry.is_active ? 'activo' : 'inactivo'),
      priority: entry.priority != null ? String(entry.priority) : '',
      source: entry.source || '',
      sourceUpdatedAt: normalizeKnowledgeDate(entry.source_updated_at) || formatKnowledgeDate(),
      observations: entry.observations || '',
    })
    setEntryModalOpen(true)
  }

  const handleSaveEntry = async () => {
    if (!entryForm.question.trim() || !entryForm.answer.trim()) {
      toast.error('Completa pregunta clave y contenido')
      return
    }

    setSavingEntry(true)
    try {
      const response = await fetch(
        isEditingEntry ? `/api/admin/chatbot/knowledge/${entryForm.id}` : '/api/admin/chatbot/knowledge',
        {
          method: isEditingEntry ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: entryForm.id,
            companyId: entryForm.companyId,
            category: entryForm.category,
            subcategory: entryForm.subcategory,
            clientLabel: entryForm.clientLabel,
            question: entryForm.question,
            answer: entryForm.answer,
            responseType: entryForm.responseType,
            channel: entryForm.channel,
            accessLevel: entryForm.accessLevel,
            status: entryForm.status,
            priority: entryForm.priority ? Number(entryForm.priority) : null,
            source: entryForm.source,
            sourceUpdatedAt: entryForm.sourceUpdatedAt,
            observations: entryForm.observations,
          }),
        }
      )

      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(data?.error || 'No se pudo guardar la entrada')
      }

      toast.success(isEditingEntry ? 'Entrada actualizada' : 'Entrada creada')
      setEntryModalOpen(false)
      setEditingEntryId(null)
      resetEntryForm()
      await loadData()
    } catch (err) {
      toast.error((err as Error).message || 'No se pudo guardar la entrada')
    } finally {
      setSavingEntry(false)
    }
  }

  const handleDeleteEntry = async (entry: KnowledgeEntry) => {
    const confirmed = window.confirm(`Eliminar la entrada "${entry.id}"?`)
    if (!confirmed) return

    try {
      const response = await fetch(`/api/admin/chatbot/knowledge/${entry.id}`, { method: 'DELETE' })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(data?.error || 'No se pudo eliminar la entrada')
      }

      toast.success('Entrada eliminada')
      await loadData()
    } catch (err) {
      toast.error((err as Error).message || 'No se pudo eliminar la entrada')
    }
  }

  const handleSavePersonality = async () => {
    setSavingPersonality(true)
    try {
      const response = await fetch('/api/admin/chatbot/personality', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyId: personalityForm.companyId || null,
          displayName: personalityForm.displayName,
          tone: personalityForm.tone,
          instructions: personalityForm.instructions,
          welcomeMessage: personalityForm.welcomeMessage,
          isActive: personalityForm.isActive,
        }),
      })

      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(data?.error || 'No se pudo guardar la personalidad')
      }

      toast.success('Personalidad guardada')
      await loadData()
    } catch (err) {
      toast.error((err as Error).message || 'No se pudo guardar la personalidad')
    } finally {
      setSavingPersonality(false)
    }
  }

  const handleEditPersonality = (personality: Personality) => {
    setActiveTab('personality')
    setPersonalityForm({
      companyId: personality.company_id || '',
      displayName: personality.display_name,
      tone: personality.tone,
      instructions: personality.instructions,
      welcomeMessage: personality.welcome_message || '',
      isActive: personality.is_active,
    })
  }

  const handleDeletePersonality = async (personality: Personality) => {
    const confirmed = window.confirm(`Eliminar la personalidad "${personality.display_name}"?`)
    if (!confirmed) return

    try {
      const response = await fetch(`/api/admin/chatbot/personality?id=${encodeURIComponent(personality.id)}`, {
        method: 'DELETE',
      })

      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(data?.error || 'No se pudo eliminar la personalidad')
      }

      toast.success('Personalidad eliminada')
      setPersonalityForm(EMPTY_PERSONALITY_FORM)
      await loadData()
    } catch (err) {
      toast.error((err as Error).message || 'No se pudo eliminar la personalidad')
    }
  }

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-6xl space-y-6">
        <section className="overflow-hidden rounded-[28px] border border-slate-200 bg-[linear-gradient(135deg,#0f172a_0%,#1e293b_55%,#334155_100%)] text-white shadow-[0_28px_90px_-48px_rgba(15,23,42,0.65)]">
          <div className="grid gap-6 px-6 py-8 lg:grid-cols-[1.3fr_0.7fr] lg:px-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-sky-200/80">
                Administracion
              </p>
              <h1 className="mt-3 text-3xl font-semibold tracking-tight">Base de conocimiento del agente</h1>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-200">
                Organiza mejor el módulo separando conocimiento y personalidad. El contenido general aplica a todos, y el específico se activa por compañía.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-white/10 bg-white/10 p-4 backdrop-blur">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-sky-100/80">Entradas</p>
                <p className="mt-2 text-3xl font-semibold">{preview?.totalCount ?? 0}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/10 p-4 backdrop-blur">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-sky-100/80">Activas</p>
                <p className="mt-2 text-3xl font-semibold">{preview?.activeCount ?? 0}</p>
              </div>
            </div>
          </div>
        </section>

        {error ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        ) : null}

        <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as 'knowledge' | 'personality')} className="space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <TabsList className="h-auto rounded-2xl bg-slate-100 p-1">
              <TabsTrigger value="knowledge" className="rounded-xl px-4 py-2">Conocimiento</TabsTrigger>
              <TabsTrigger value="personality" className="rounded-xl px-4 py-2">Personalidad</TabsTrigger>
            </TabsList>

            <div className="flex gap-3">
              <Button type="button" variant="outline" onClick={() => void loadData()} disabled={loading} className="gap-2">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                Recargar
              </Button>
              {activeTab === 'knowledge' ? (
                <Button type="button" onClick={openCreateModal} className="gap-2 rounded-xl bg-slate-900 text-white hover:bg-slate-800">
                  <FilePlus2 className="h-4 w-4" />
                  Nueva entrada
                </Button>
              ) : null}
            </div>
          </div>

          <TabsContent value="knowledge" className="space-y-5">
            <Card className="border-slate-200 bg-white">
              <CardContent className="pt-6">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Buscar por ID, pregunta, contenido o categoria"
                    className="w-full rounded-2xl border border-slate-200 py-3 pl-10 pr-4 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
                  />
                </div>
              </CardContent>
            </Card>

            <div className="grid gap-4">
              {filteredEntries.length > 0 ? filteredEntries.map((entry) => (
                <Card key={entry.id} className="border-slate-200 bg-white shadow-sm">
                  <CardContent className="pt-6">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-base font-semibold text-slate-900">{entry.id}</p>
                          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-600">
                            {entry.company_name || 'General'}
                          </span>
                          <span className={[
                            'rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.12em]',
                            entry.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600',
                          ].join(' ')}>
                            {entry.is_active ? 'Activa' : 'Inactiva'}
                          </span>
                        </div>
                        <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-500">
                          {entry.category ? <span className="rounded-full bg-slate-100 px-2.5 py-1">{entry.category}</span> : null}
                          {entry.subcategory ? <span className="rounded-full bg-slate-100 px-2.5 py-1">{entry.subcategory}</span> : null}

                          {entry.response_type ? <span className="rounded-full bg-slate-100 px-2.5 py-1">{responseTypeLabelMap[entry.response_type] || entry.response_type}</span> : null}
                          {entry.channel ? <span className="rounded-full bg-slate-100 px-2.5 py-1">{entry.channel}</span> : null}
                          {entry.access_level ? <span className="rounded-full bg-slate-100 px-2.5 py-1">{entry.access_level}</span> : null}
                          {entry.client_label ? <span className="rounded-full bg-slate-100 px-2.5 py-1">{clientLabelMap[entry.client_label] || entry.client_label}</span> : null}
                          {entry.status ? <span className="rounded-full bg-slate-100 px-2.5 py-1">{statusLabelMap[entry.status] || entry.status}</span> : null}
                          {entry.priority != null ? <span className="rounded-full bg-slate-100 px-2.5 py-1">Prioridad {entry.priority}</span> : null}
                        </div>
                        <p className="mt-3 text-sm font-medium text-slate-700">{entry.question}</p>
                        <p className="mt-2 line-clamp-4 text-sm leading-6 text-slate-500">{entry.answer}</p>
                        {entry.source || entry.source_updated_at || entry.observations ? (
                          <div className="mt-3 space-y-1 text-xs text-slate-500">
                            {entry.source ? <p><span className="font-medium text-slate-600">Fuente:</span> {entry.source}</p> : null}
                            {entry.source_updated_at ? <p><span className="font-medium text-slate-600">Actualizado:</span> {entry.source_updated_at}</p> : null}
                            {entry.observations ? <p><span className="font-medium text-slate-600">Observaciones:</span> {entry.observations}</p> : null}
                          </div>
                        ) : null}

                      </div>

                      <div className="flex gap-2">
                        <Button type="button" variant="outline" size="icon" onClick={() => handleEditEntry(entry)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button type="button" variant="outline" size="icon" onClick={() => void handleDeleteEntry(entry)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )) : (
                <Card className="border-dashed border-slate-300 bg-white">
                  <CardContent className="py-12 text-center text-sm text-slate-500">
                    No hay entradas para mostrar.
                  </CardContent>
                </Card>
              )}
            </div>
          </TabsContent>

          <TabsContent value="personality" className="space-y-5">
            <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
              <Card className="border-slate-200 bg-white">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-slate-900">
                    <Sparkles className="h-5 w-5 text-amber-500" />
                    Configuración activa
                  </CardTitle>
                  <CardDescription>
                    Cambia la personalidad general o prepara una versión específica por compañía.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-slate-700">Alcance</label>
                    <select
                      value={personalityForm.companyId}
                      onChange={(event) => setPersonalityForm((prev) => ({ ...prev, companyId: event.target.value }))}
                      className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
                    >
                      <option value="">General para todas las compañías</option>
                      {companies.map((company) => (
                        <option key={company.id} value={company.id}>{company.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium text-slate-700">Nombre visible</label>
                    <input
                      value={personalityForm.displayName}
                      onChange={(event) => setPersonalityForm((prev) => ({ ...prev, displayName: event.target.value }))}
                      className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium text-slate-700">Tono</label>
                    <input
                      value={personalityForm.tone}
                      onChange={(event) => setPersonalityForm((prev) => ({ ...prev, tone: event.target.value }))}
                      className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium text-slate-700">Instrucciones</label>
                    <textarea
                      value={personalityForm.instructions}
                      onChange={(event) => setPersonalityForm((prev) => ({ ...prev, instructions: event.target.value }))}
                      rows={5}
                      className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium text-slate-700">Bienvenida sugerida</label>
                    <textarea
                      value={personalityForm.welcomeMessage}
                      onChange={(event) => setPersonalityForm((prev) => ({ ...prev, welcomeMessage: event.target.value }))}
                      rows={3}
                      className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
                    />
                  </div>

                  <label className="flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-3">
                    <Checkbox
                      checked={personalityForm.isActive}
                      onCheckedChange={(checked) => setPersonalityForm((prev) => ({ ...prev, isActive: Boolean(checked) }))}
                    />
                    <div>
                      <p className="text-sm font-medium text-slate-900">Personalidad activa</p>
                      <p className="text-xs text-slate-500">Se usará en el prompt del agente.</p>
                    </div>
                  </label>

                  <Button type="button" onClick={() => void handleSavePersonality()} disabled={savingPersonality} className="w-full gap-2 rounded-xl bg-slate-900 text-white hover:bg-slate-800">
                    {savingPersonality ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    Guardar personalidad
                  </Button>
                </CardContent>
              </Card>

              <div className="space-y-5">
                <Card className="border-slate-200 bg-white">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-slate-900">
                      <BrainCircuit className="h-5 w-5 text-sky-600" />
                      Personalidad general
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {globalPersonality ? (
                      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-semibold text-slate-900">{globalPersonality.display_name}</p>
                            <p className="mt-1 text-sm text-slate-600">{globalPersonality.tone}</p>
                          </div>
                          <div className="flex gap-2">
                            <Button type="button" variant="outline" size="icon" onClick={() => handleEditPersonality(globalPersonality)}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button type="button" variant="outline" size="icon" onClick={() => void handleDeletePersonality(globalPersonality)}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                        <p className="mt-3 text-sm leading-6 text-slate-500">{globalPersonality.instructions || 'Sin instrucciones adicionales.'}</p>
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500">
                        Aún no hay personalidad general configurada.
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card className="border-slate-200 bg-white">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-slate-900">
                      <Sparkles className="h-5 w-5 text-slate-700" />
                      Personalidades por compañía
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {companyPersonalities.length > 0 ? companyPersonalities.map((item) => (
                      <div key={item.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-semibold text-slate-900">{item.display_name}</p>
                              <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-600 ring-1 ring-slate-200">
                                {item.company_name}
                              </span>
                            </div>
                            <p className="mt-2 text-sm text-slate-600">{item.tone}</p>
                            <p className="mt-3 text-sm leading-6 text-slate-500">
                              {item.instructions || 'Sin instrucciones adicionales.'}
                            </p>
                          </div>
                          <div className="flex gap-2">
                            <Button type="button" variant="outline" size="icon" onClick={() => handleEditPersonality(item)}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button type="button" variant="outline" size="icon" onClick={() => void handleDeletePersonality(item)}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    )) : (
                      <div className="rounded-2xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500">
                        No hay personalidades específicas cargadas.
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>

      <Dialog
        open={entryModalOpen}
        onOpenChange={(open) => {
          setEntryModalOpen(open)
          if (!open) {
            setEditingEntryId(null)
            resetEntryForm()
          }
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto rounded-3xl border-slate-200 p-0">
          <DialogHeader className="border-b border-slate-200 px-6 py-5">
            <DialogTitle>{isEditingEntry ? 'Editar entrada' : 'Nueva entrada'}</DialogTitle>
            <DialogDescription>
              Completa solo los campos de la base de conocimiento definidos para el agente.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 px-6 py-5">
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">Compañía</label>
              <select
                value={entryForm.companyId}
                onChange={(event) => setEntryForm((prev) => ({ ...prev, companyId: event.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
              >
                <option value="">General</option>
                {companies.map((company) => (
                  <option key={company.id} value={company.id}>{company.name}</option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">ID</label>
              <input
                value={entryForm.id}
                readOnly
                disabled
                placeholder="Se genera automáticamente al guardar"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500 outline-none"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Categoria</label>
                <select
                  value={entryForm.category}
                  onChange={(event) => setEntryForm((prev) => ({ ...prev, category: event.target.value, subcategory: '' }))}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
                >
                  <option value="">Selecciona una categoria</option>
                  {KNOWLEDGE_CATEGORY_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>{option.value}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Subcategoria</label>
                <select
                  value={entryForm.subcategory}
                  onChange={(event) => setEntryForm((prev) => ({ ...prev, subcategory: event.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
                >
                  <option value="">Selecciona una subcategoria</option>
                  {availableSubcategories.map((option) => (
                    <option key={option} value={option}>{option}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">Pregunta clave</label>
              <textarea
                value={entryForm.question}
                onChange={(event) => setEntryForm((prev) => ({ ...prev, question: event.target.value }))}
                rows={3}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">Contenido</label>
              <textarea
                value={entryForm.answer}
                onChange={(event) => setEntryForm((prev) => ({ ...prev, answer: event.target.value }))}
                rows={8}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Tipo</label>
                <select
                  value={entryForm.responseType}
                  onChange={(event) => setEntryForm((prev) => ({ ...prev, responseType: event.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
                >
                  <option value="">Selecciona un tipo</option>
                  {KNOWLEDGE_TYPE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Cliente</label>
                <select
                  value={entryForm.clientLabel}
                  onChange={(event) => setEntryForm((prev) => ({ ...prev, clientLabel: event.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
                >
                  {KNOWLEDGE_CLIENT_SCOPE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Canal</label>
                <select
                  value={entryForm.channel}
                  onChange={(event) => setEntryForm((prev) => ({ ...prev, channel: event.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
                >
                  <option value="">Selecciona un canal</option>
                  {KNOWLEDGE_CHANNEL_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Nivel de acceso</label>
                <select
                  value={entryForm.accessLevel}
                  onChange={(event) => setEntryForm((prev) => ({ ...prev, accessLevel: event.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
                >
                  <option value="">Selecciona nivel de acceso</option>
                  {KNOWLEDGE_ACCESS_LEVEL_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Estado</label>
                <select
                  value={entryForm.status}
                  onChange={(event) => setEntryForm((prev) => ({ ...prev, status: event.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
                >
                  {KNOWLEDGE_STATUS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Prioridad</label>
                <select
                  value={entryForm.priority}
                  onChange={(event) => setEntryForm((prev) => ({ ...prev, priority: event.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
                >
                  <option value="">Selecciona prioridad</option>
                  {KNOWLEDGE_PRIORITY_OPTIONS.map((option) => (
                    <option key={option} value={option}>{option}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-2 sm:col-span-2">
                <label className="text-sm font-medium text-slate-700">Fuente</label>
                <select
                  value={entryForm.source}
                  onChange={(event) => setEntryForm((prev) => ({ ...prev, source: event.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
                >
                  <option value="">Selecciona una fuente</option>
                  {KNOWLEDGE_SOURCE_OPTIONS.map((option) => (
                    <option key={option} value={option}>{option}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Fecha actualizacion</label>
                <input
                  value={entryForm.sourceUpdatedAt}
                  readOnly
                  disabled
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500 outline-none"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Observaciones</label>
                <input
                  value={entryForm.observations}
                  onChange={(event) => setEntryForm((prev) => ({ ...prev, observations: event.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
                />
              </div>
            </div>
          </div>

          <DialogFooter className="border-t border-slate-200 px-6 py-4">
            <Button type="button" variant="outline" onClick={() => setEntryModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="button" onClick={() => void handleSaveEntry()} disabled={savingEntry} className="gap-2 rounded-xl bg-slate-900 text-white hover:bg-slate-800">
              {savingEntry ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {isEditingEntry ? 'Guardar cambios' : 'Crear entrada'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  )
}







