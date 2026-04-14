'use client'

import React, { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { X, AlertCircle, Loader2, Paperclip, Info, Calendar, Users, CheckCircle } from 'lucide-react'
import { toast } from 'react-hot-toast'
import { cn } from '@/lib/utils'

const ticketSchema = z.object({
  title: z.string().min(1, 'El título es obligatorio').max(255),
  description: z.string().min(1, 'La descripción es obligatoria'),
  category: z.string().min(1, 'La categoría es obligatoria'),
  subcategory: z.string().min(1, 'El caso de soporte es obligatorio'),
  priority: z.string().min(1, 'La prioridad es obligatoria'),
  agent_id: z.string().optional(),
  resolution_date: z.string().optional(),
  attachments: z.array(z.any()).optional(),
  companyId: z.string().optional(),
})

type TicketFormData = z.infer<typeof ticketSchema>

interface Agent {
  id: string
  name: string
  email: string
}

interface TicketModalProps {
  isOpen: boolean
  onClose: () => void
  title: string
  initialData?: Partial<TicketFormData>
  onSubmit?: (ticket: any) => Promise<void>
  isAdmin?: boolean
  isAgent?: boolean
  createdByName?: string
}

interface FormFieldProps {
  label: string
  error?: string
  required?: boolean
  children: React.ReactNode
}

const FormField: React.FC<FormFieldProps> = ({ label, error, required, children }) => (
  <div className="space-y-2">
    <Label
      className={cn(
        'text-sm font-semibold text-gray-700',
        required && "after:content-['*'] after:text-red-500 after:ml-1"
      )}
    >
      {label}
    </Label>
    {children}
    {error && (
      <div className="flex items-center space-x-1 text-red-500 text-sm mt-1">
        <AlertCircle className="h-4 w-4" />
        <span>{error}</span>
      </div>
    )}
  </div>
)

export default function TicketModal({
  isOpen,
  onClose,
  title,
  initialData,
  onSubmit,
  isAdmin = false,
  isAgent = false,
  createdByName,
}: TicketModalProps) {
  const t = useTranslations('ticketModal')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const [categories, setCategories] = useState<string[]>([])
  const [subcategories, setSubcategories] = useState<string[]>([])
  const [priorities, setPriorities] = useState<any[]>([])
  const [agents, setAgents] = useState<Agent[]>([])
  const [companies, setCompanies] = useState<any[]>([])
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null)
  const [showPriorityInfo, setShowPriorityInfo] = useState(false)
  const [suggestedDate, setSuggestedDate] = useState<string>('')

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<TicketFormData>({
    resolver: zodResolver(ticketSchema),
    defaultValues: {
      title: '',
      description: '',
      category: '',
      subcategory: '',
      priority: '',
      agent_id: '',
      resolution_date: '',
      companyId: '',
      ...initialData,
    },
  })

  const selectedCompanyId = watch('companyId')
  const selectedCategory = watch('category')
  const selectedSubcategory = watch('subcategory')
  const selectedPriority = watch('priority')
  const selectedAgentId = watch('agent_id')

  useEffect(() => {
    const agent = agents.find((a) => a.id === selectedAgentId)
    setSelectedAgent(agent || null)
  }, [selectedAgentId, agents])

  // Reset fields when company changes
  useEffect(() => {
    if ((isAdmin || isAgent) && isOpen) {
      setValue('category', '')
      setValue('subcategory', '')
      setValue('priority', '')
    }
  }, [selectedCompanyId, isAdmin, isAgent, isOpen, setValue])

  const calculateSuggestedDate = (priority: string) => {
    const today = new Date()
    let daysToAdd = 7

    switch (priority?.toLowerCase()) {
      case 'crítica':
      case 'critica':
        daysToAdd = 1
        break
      case 'alta':
        daysToAdd = 2
        break
      case 'media':
        daysToAdd = 3
        break
      case 'baja':
        daysToAdd = 6
        break
      default:
        daysToAdd = 6
    }

    const newDate = new Date(today.getTime() + daysToAdd * 24 * 60 * 60 * 1000)
    const formattedDate = newDate.toISOString().split('T')[0]
    setSuggestedDate(formattedDate)
    setValue('resolution_date', formattedDate)
  }

  useEffect(() => {
    async function loadCategories() {
      if ((isAdmin || isAgent) && !selectedCompanyId) {
        setCategories([])
        return
      }
      try {
        const url = selectedCompanyId
          ? `/api/tickets/ticket-reasons?companyId=${encodeURIComponent(selectedCompanyId)}`
          : '/api/tickets/ticket-reasons'
        const res = await fetch(url)
        const data = await res.json()
        const uniqueCats = Array.from(new Set<string>((data.reasons || []).map((r: any) => String(r.category))))
        setCategories(uniqueCats)
      } catch {
        toast.error(t('messages.loadCategoriesError'))
      }
    }
    if (isOpen) {
      loadCategories()
    }
  }, [isOpen, selectedCompanyId, isAdmin, isAgent, t])

  useEffect(() => {
    async function loadAgents() {
      if (!isAdmin && !isAgent) return
      try {
        const res = await fetch('/api/tickets/agents')
        const data = await res.json()
        const transformedAgents = (data.agents || [])
          .map((agent: any) => ({
            id: agent.user_id,
            name: agent.agent_name,
            email: agent.email
          }))
          .sort((a: Agent, b: Agent) =>
            a.name.localeCompare(b.name, 'es', { numeric: true, sensitivity: 'base' })
          )

        setAgents(transformedAgents)
      } catch {
        toast.error(t('messages.loadAgentsError'))
      }
    }

    async function loadCompanies() {
      if (!isAdmin && !isAgent) return
      try {
        const res = await fetch('/api/companies')
        if (!res.ok) {
          throw new Error(`Failed to load companies: ${res.status}`)
        }
        const data = await res.json()
        setCompanies(data.companies || [])
      } catch {
        toast.error(t('messages.loadCompaniesError') || 'Error cargando empresas')
      }
    }

    if (isOpen) {
      loadAgents()
      loadCompanies()
      reset()
      setSelectedFiles([])
      setSuggestedDate('')
    }
  }, [isOpen, reset, isAdmin, isAgent])

  useEffect(() => {
    async function loadSubcategories() {
      if (!selectedCategory) {
        setSubcategories([])
        return
      }
      if ((isAdmin || isAgent) && !selectedCompanyId) {
        setSubcategories([])
        return
      }
      try {
        const url = selectedCompanyId
          ? `/api/tickets/ticket-reasons?category=${encodeURIComponent(selectedCategory)}&companyId=${encodeURIComponent(selectedCompanyId)}`
          : `/api/tickets/ticket-reasons?category=${encodeURIComponent(selectedCategory)}`
        const res = await fetch(url)
        const data = await res.json()
        const uniqueSubs = Array.from(new Set<string>((data.reasons || []).map((r: any) => String(r.subcategory))))
        setSubcategories(uniqueSubs)
      } catch {
        toast.error(t('messages.loadSubcategoriesError'))
      }
    }
    loadSubcategories()
  }, [selectedCategory, selectedCompanyId, isAdmin, isAgent, t])

  useEffect(() => {
    async function loadPriorities() {
      if (!selectedCategory || !selectedSubcategory) return
      try {
        const url = selectedCompanyId
          ? `/api/tickets/ticket-reasons?category=${encodeURIComponent(selectedCategory)}&subcategory=${encodeURIComponent(selectedSubcategory)}&companyId=${encodeURIComponent(selectedCompanyId)}`
          : `/api/tickets/ticket-reasons?category=${encodeURIComponent(selectedCategory)}&subcategory=${encodeURIComponent(selectedSubcategory)}`
        const res = await fetch(url)
        const data = await res.json()
        const uniquePriorities = data.reasons.reduce((acc: any[], item: any) => {
          if (!acc.find((p) => p.id === item.priority_id)) {
            acc.push({
              id: item.priority_id,
              name: item.priority_name,
              color: item.color,
              description: item.description,
            })
          }
          return acc
        }, [])
        setPriorities(uniquePriorities)
      } catch {
        toast.error(t('messages.loadPrioritiesError'))
      }
    }

    async function autoAssign() {
      if ((!isAdmin && !isAgent) || !selectedCategory || !selectedSubcategory) return
      try {
        const res = await fetch(
          `/api/tickets/agents?category=${encodeURIComponent(selectedCategory)}&subcategory=${encodeURIComponent(selectedSubcategory)}`
        )
        const data = await res.json()
        const suggested = data.agents?.[0]
        if (suggested) {
          setValue('agent_id', suggested.user_id)
          toast.success(`Agente sugerido: ${suggested.agent_name}`, { id: 'auto-assign' })
        }
      } catch (err) {
        console.warn('Auto-assign failed', err)
      }
    }

    loadPriorities()
    autoAssign()
  }, [selectedSubcategory, selectedCategory, selectedCompanyId, isAdmin, isAgent, setValue, t])

  useEffect(() => {
    if (selectedPriority) {
      calculateSuggestedDate(selectedPriority)
    }
  }, [selectedPriority])

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])

    setSelectedFiles((prev) => {
      const existingNames = new Set(prev.map((f) => f.name))
      const filtered = files.filter((f) => !existingNames.has(f.name))
      return [...prev, ...filtered]
    })

    e.target.value = ''
  }

  const handleFormSubmit = async (data: TicketFormData) => {
    try {
      setIsSubmitting(true)


      const formData = new FormData()
      formData.append('title', data.title)
      formData.append('description', data.description)
      formData.append('category', data.category)
      formData.append('subcategory', data.subcategory)
      formData.append('priority', data.priority)

      if (isAdmin || isAgent) {
        formData.append('agent_id', data.agent_id || '')
        formData.append('resolution_date', data.resolution_date || '')
        if (data.companyId) {
          formData.append('companyId', data.companyId)
        }
      }

      selectedFiles.forEach((file) => {
        formData.append('attachments', file)
      })

      const res = await fetch('/api/tickets', {
        method: 'POST',
        body: formData,
      })

      const responseData = await res.json()

      if (!res.ok || !responseData.success) {
        throw new Error(responseData.error || 'No se pudo crear el ticket')
      }

      toast.success(t('messages.success'))

      if (onSubmit && responseData.ticket) {
        await onSubmit(responseData.ticket)
      }

      reset()
      setSelectedFiles([])
      onClose()
    } catch (error) {
      toast.error(t('messages.error'))
      console.error(error)
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex items-center justify-center min-h-screen px-4 py-6">
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
        <div className="relative w-full max-w-6xl bg-white rounded-2xl shadow-2xl border border-gray-200">
          {/* Header */}
          <div className="flex items-center justify-between px-8 py-6 border-b border-gray-200 bg-blue-50 rounded-t-2xl">
            <div>
              <h3 className="text-xl font-bold text-gray-800">{title}</h3>
              <p className="text-gray-600 text-sm mt-1">
                {t('subtitle')}
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={onClose} className="text-gray-600 hover:bg-blue-100">
              <X className="h-5 w-5" />
            </Button>
          </div>

          {/* Content */}
          <div className="px-8 py-7 max-h-[calc(100vh-200px)] overflow-y-auto">
            <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-5">

              {/* Título - Full width */}
              <FormField label={t('fields.title')} required error={errors.title ? t('validation.titleRequired') : undefined}>
                <Input
                  {...register('title')}
                  placeholder={t('fields.titlePlaceholder')}
                  className="bg-blue-50 border border-gray-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 rounded-lg"
                />
              </FormField>

              {/* Empresa/Cliente - Admin y Agentes */}
              {(isAdmin || isAgent) && (
                <FormField label={t('fields.company') || 'Empresa / Cliente'} required error={errors.companyId ? 'La empresa es obligatoria' : undefined}>
                  <select
                    {...register('companyId')}
                    className="bg-white border border-gray-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 rounded-lg text-gray-800 w-full px-4 py-2.5 appearance-none cursor-pointer"
                  >
                    <option value="">Selecciona una empresa...</option>
                    {companies.map((company) => (
                      <option key={company.id} value={company.id}>{company.name}</option>
                    ))}
                  </select>
                </FormField>
              )}

              {/* Row 1: Categoría, Subcategoría, Prioridad */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <FormField label={t('fields.category')} required error={errors.category ? t('validation.categoryRequired') : undefined}>
                  <select
                    {...register('category')}
                    className="bg-white border border-gray-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 rounded-lg text-gray-800 w-full px-4 py-2.5 appearance-none cursor-pointer"
                  >
                    <option value="">
                      {(isAdmin || isAgent) && !selectedCompanyId
                        ? 'Selecciona una empresa primero...'
                        : (categories.length === 0 && (selectedCompanyId || (!isAdmin && !isAgent)))
                          ? 'No contiene componentes contratados'
                          : t('fields.categoryPlaceholder')}
                    </option>
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat.toLowerCase() === 'developer' || cat.toUpperCase() === 'DEVELOPER' ? t('categories.developer') : cat}
                      </option>
                    ))}
                  </select>
                </FormField>

                <div className="md:col-span-3">
                  <FormField label={t('fields.subcategory')} required error={errors.subcategory ? t('validation.subcategoryRequired') : undefined}>
                    <select
                      {...register('subcategory')}
                      className="bg-white border border-gray-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 rounded-lg text-gray-800 w-full px-4 py-2.5 appearance-none cursor-pointer"
                    >
                      <option value="">
                        {selectedCategory && subcategories.length === 0
                          ? 'No hay casos de soporte disponibles para este servicio'
                          : t('fields.subcategoryPlaceholder')}
                      </option>
                      {subcategories.map((sub) => (
                        <option key={sub} value={sub}>
                          {sub === 'Nuevos requerimientos' ? t('categories.newRequirements') :
                            sub === 'Errores' ? t('categories.errors') : sub}
                        </option>
                      ))}
                    </select>
                  </FormField>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField label={t('fields.priority')} required error={errors.priority ? t('validation.priorityRequired') : undefined}>
                  <div className="space-y-2">
                    <select
                      {...register('priority')}
                      className="bg-white border border-gray-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 rounded-lg text-gray-800 w-full px-4 py-2.5 appearance-none cursor-pointer"
                    >
                      <option value="">{t('fields.priorityPlaceholder')}</option>
                      {priorities.map((p) => (
                        <option key={p.id} value={p.name} title={p.description}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setShowPriorityInfo(true)}
                      className="flex items-center gap-2 text-blue-600 hover:text-blue-800 text-xs font-medium transition"
                    >
                      <Info className="w-3 h-3" />
                      {t('fields.viewDescription')}
                    </button>
                  </div>
                </FormField>

                <FormField label="Creado por">
                  <Input
                    value={createdByName || 'Usuario actual'}
                    readOnly
                    disabled
                    className="bg-blue-50 border border-blue-100 text-gray-700 rounded-lg"
                  />
                </FormField>
              </div>

              {/* Información del agente y fecha sugerida en una sola fila - Admin y Agentes pueden verla, pero solo Admin edita */}
              {(isAdmin || isAgent) && (selectedAgent || suggestedDate) && (
                <div className="flex gap-3">
                  {/* Agente asignado */}
                  {selectedAgent && (
                    <div className="flex-1 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2 flex items-center gap-2">
                      <CheckCircle className="w-4 h-4 text-blue-600 flex-shrink-0" />
                      <div>
                        <p className="text-xs font-semibold text-gray-800">{t('fields.assignedAgent')}</p>
                        <p className="text-xs text-gray-600">{selectedAgent.name}</p>
                      </div>
                    </div>
                  )}

                  {/* Fecha sugerida */}
                  {suggestedDate && (
                    <div className="flex-1 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2 flex items-center gap-2">
                      <Info className="w-4 h-4 text-blue-600 flex-shrink-0" />
                      <div>
                        <p className="text-xs font-semibold text-gray-800">{t('fields.suggestedDate')}</p>
                        <p className="text-xs text-gray-600">{new Date(suggestedDate).toLocaleDateString('es-ES')}</p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Row 2: Agente y Fecha de Resolución (solo para admin) */}
              {isAdmin && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField label={t('fields.assignAgent')}>
                    <select
                      {...register('agent_id')}
                      className="bg-white border border-gray-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 rounded-lg text-gray-800 w-full px-4 py-2.5 appearance-none cursor-pointer"
                    >
                      <option value="">{t('fields.selectAgent')}</option>
                      {agents.map((agent) => (
                        <option key={agent.id} value={agent.id}>
                          {agent.name}
                        </option>
                      ))}
                    </select>
                  </FormField>

                  <FormField label={t('fields.resolutionDate')}>
                    <input
                      type="date"
                      {...register('resolution_date')}
                      className="bg-white border border-gray-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 rounded-lg text-gray-800 w-full px-4 py-2.5"
                      min={new Date().toISOString().split('T')[0]}
                    />
                  </FormField>
                </div>
              )}

              {/* Row 3: Descripción y Adjuntos lado a lado */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Descripción */}
                <FormField label={t('fields.description')} required error={errors.description ? t('validation.descriptionRequired') : undefined}>
                  <textarea
                    {...register('description')}
                    rows={4}
                    placeholder={t('fields.descriptionPlaceholder')}
                    className="bg-white border border-gray-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 rounded-lg text-gray-800 w-full px-4 py-2.5 resize-none"
                  />
                </FormField>

                {/* Adjuntos */}
                <FormField label={t('fields.attachments')}>
                  <div className="space-y-3 flex flex-col">
                    <label className="flex items-center justify-center gap-2 px-4 py-3 border-2 border-dashed border-blue-200 rounded-xl cursor-pointer bg-blue-50 hover:bg-blue-100 transition min-h-[120px]">
                      <Paperclip className="w-5 h-5 text-blue-600" />
                      <div className="text-sm text-blue-700 text-center">
                        <span className="font-semibold block">{t('fields.selectFiles')}</span>
                        <p className="text-xs text-blue-600 mt-0.5">
                          {t('fields.fileTypes')}
                        </p>
                      </div>
                      <input
                        type="file"
                        multiple
                        className="hidden"
                        onChange={handleFileChange}
                        accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xlsx"
                      />
                    </label>

                    {selectedFiles.length > 0 && (
                      <div className="bg-white border border-gray-300 rounded-lg p-3">
                        <p className="text-xs font-semibold text-gray-700 mb-2">
                          🔗 {t('fields.filesCount', { count: selectedFiles.length })}
                        </p>
                        <ul className="space-y-1 max-h-24 overflow-y-auto">
                          {selectedFiles.map((file, i) => (
                            <li
                              key={i}
                              className="flex items-center justify-between text-xs text-gray-700 bg-white px-2 py-1 rounded-md border border-gray-200"
                            >
                              <span className="truncate max-w-[140px]">📄 {file.name}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedFiles((prev) => prev.filter((_, idx) => idx !== i))
                                }
                                className="text-red-500 hover:text-red-700 text-xs font-semibold transition"
                              >
                                ✕
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </FormField>
              </div>

              {/* Botones */}
              <div className="flex items-center justify-end gap-3 pt-6 border-t border-gray-200">
                <Button
                  type="button"
                  variant="outline"
                  onClick={onClose}
                  disabled={isSubmitting}
                  className="px-6 border-gray-300 text-gray-700 bg-white hover:bg-gray-50"
                >
                  {t('buttons.cancel')}
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-6"
                >
                  {isSubmitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  {t('buttons.create')}
                </Button>
              </div>
            </form>
          </div>

          {/* Modal de información de prioridades */}
          {showPriorityInfo && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
              <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full p-8 border border-gray-200 relative mx-4">
                <button
                  onClick={() => setShowPriorityInfo(false)}
                  className="absolute top-4 right-4 text-gray-500 hover:text-gray-700 transition"
                >
                  <X className="w-5 h-5" />
                </button>
                <h2 className="text-lg font-bold text-gray-800 mb-4">{t('priorityModal.title')}</h2>
                <div className="text-gray-700 text-sm space-y-3 max-h-72 overflow-y-auto">
                  <p><strong className="text-blue-600">{t('priorityModal.low.label')}</strong> {t('priorityModal.low.text')}</p>
                  <p><strong className="text-blue-600">{t('priorityModal.medium.label')}</strong> {t('priorityModal.medium.text')}</p>
                  <p><strong className="text-blue-600">{t('priorityModal.high.label')}</strong> {t('priorityModal.high.text')}</p>
                  <p><strong className="text-blue-600">{t('priorityModal.critical.label')}</strong> {t('priorityModal.critical.text')}</p>
                  <p className="pt-2 border-t border-gray-200 text-gray-600">{t('priorityModal.footer')}</p>
                </div>
                <div className="flex justify-end mt-6">
                  <Button onClick={() => setShowPriorityInfo(false)} className="bg-blue-600 hover:bg-blue-700 text-white">{t('priorityModal.close')}</Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
