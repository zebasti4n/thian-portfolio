'use client'

import React, { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { X, AlertCircle, Loader2, Paperclip } from 'lucide-react'
import { toast } from 'react-hot-toast'
import { cn } from '@/lib/utils'

const ticketSchema = z.object({
  title: z.string().min(1),
  description: z.string().min(1),
  category: z.string().min(1),
  subcategory: z.string().min(1),
  priority: z.string().min(1),
  attachments: z.array(z.any()).optional(),
  sla_due_date: z.string().optional(),
  assigned_to_user_id: z.string().optional(),
})


type TicketFormData = z.infer<typeof ticketSchema>

interface TicketModalProps {
  isOpen: boolean
  onClose: () => void
  title: string
  initialData: any
  onSubmit?: (ticket: any) => void
}

const FormField: React.FC<{
  label: string
  error?: string
  required?: boolean
  children: React.ReactNode
}> = ({ label, error, required, children }) => (
  <div className="space-y-2">
    <Label
      className={cn(
        'text-sm font-semibold text-gray-800',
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

export default function TicketEditModal({
  isOpen,
  onClose,
  title,
  initialData,
  onSubmit,
}: TicketModalProps) {
  const t = useTranslations('ticketEditModal')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const [categories, setCategories] = useState<string[]>([])
  const [subcategories, setSubcategories] = useState<string[]>([])
  const [priorities, setPriorities] = useState<any[]>([])
  const [agents, setAgents] = useState<any[]>([])
  const [me, setMe] = useState<any>(null)
  useEffect(() => {
    async function loadUser() {
      try {
        const res = await fetch("/api/auth/me", { credentials: "include" })
        const data = await res.json()
        setMe(data.user)
      } catch (err) {
        console.error(t('messages.loadUserError'), err)
      }
    }
    loadUser()
  }, [])

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<TicketFormData>({
    resolver: zodResolver(ticketSchema),
    defaultValues: {
      title: initialData?.title || '',
      description: initialData?.description || '',
      category: initialData?.category || '',
      subcategory: initialData?.subcategory || '',
      priority: initialData?.priority || '',
      sla_due_date: initialData?.sla_due_date?.slice(0, 10) || '',
      assigned_to_user_id: initialData?.assigned_to_user_id || '',
    },
  })

  const selectedCategory = watch('category')
  const selectedSubcategory = watch('subcategory')

  useEffect(() => {
    if (!isOpen) return

    async function loadCategories() {
      try {
        const res = await fetch('/api/tickets/ticket-reasons')
        const data = await res.json()
        const uniqueSubs: string[] = Array.from(
          new Set(
            data.reasons.map((r: any) => String(r.subcategory ?? ""))
          )
        )
        setSubcategories(uniqueSubs)
      } catch {
        toast.error(t('messages.loadCategoriesError'))
      }
    }

    loadCategories()
    setSelectedFiles([])
  }, [isOpen])

  useEffect(() => {
    if (!selectedCategory) return

    async function loadSubcategories() {
      try {
        const res = await fetch(
          `/api/tickets/ticket-reasons?category=${encodeURIComponent(selectedCategory)}`
        )
        const data = await res.json()
        const uniqueSubs: string[] = Array.from(
          new Set(
            data.reasons.map((r: any) => String(r.subcategory ?? ""))
          )
        )

        setSubcategories(uniqueSubs)
      } catch {
        toast.error(t('messages.loadSubcategoriesError'))
      }
    }

    loadSubcategories()
  }, [selectedCategory])

  useEffect(() => {
    if (!selectedCategory || !selectedSubcategory) return

    async function loadPriorities() {
      try {
        const res = await fetch(
          `/api/tickets/ticket-reasons?category=${encodeURIComponent(selectedCategory)}&subcategory=${encodeURIComponent(selectedSubcategory)}`
        )
        const data = await res.json()

        const uniquePriorities = data.reasons.reduce((acc: any[], item: any) => {
          if (!acc.find((p) => p.id === item.priority_id)) {
            acc.push({
              id: item.priority_id,
              name: item.priority_name,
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

    loadPriorities()
  }, [selectedCategory, selectedSubcategory])

  useEffect(() => {
    async function loadAgents() {
      if (!me?.role || me.role.toLowerCase() !== "administrador") return

      try {
        const res = await fetch("/api/agents")
        const data = await res.json()
        setAgents(data.agents)
      } catch {
        toast.error(t('messages.loadAgentsError'))
      }
    }

    loadAgents()
  }, [me])

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])

    if (files.length === 0) return

    setSelectedFiles((prev) => {
      const map = new Map<string, File>()
      prev.forEach((f) => map.set(f.name, f))
      files.forEach((f) => map.set(f.name, f))
      return Array.from(map.values())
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

      if (data.sla_due_date) {
        formData.append('sla_due_date', data.sla_due_date)
      }

      if (data.assigned_to_user_id) {
        formData.append('assigned_to_user_id', data.assigned_to_user_id)
      }

      selectedFiles.forEach((file) => {
        formData.append('attachments', file)
      })

      const res = await fetch(`/api/tickets/${initialData?.id}`, {
        method: 'PATCH',
        body: formData,
      })
      const response = await res.json()

      if (!res.ok) {
        throw new Error(response.error || 'Error actualizando ticket')
      }

      toast.success(t('messages.success'))

      if (onSubmit) onSubmit(response.ticket)

      reset()
      setSelectedFiles([])
      onClose()
    } catch (err) {
      console.error(err)
      toast.error(t('messages.error'))
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex items-center justify-center min-h-screen px-4 py-6">

        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />

        <div className="brand-surface relative w-full max-w-2xl rounded-2xl shadow-xl">

          <div className="flex items-center justify-between rounded-t-2xl border-b border-border bg-gradient-to-r from-blue-50 to-indigo-50 px-6 py-4">
            <h3 className="text-lg font-bold">{title}</h3>

            <Button variant="ghost" size="sm" onClick={onClose}>
              <X className="h-5 w-5" />
            </Button>
          </div>

          <div className="px-6 py-6">
            <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-5">

              {/* Título */}
              <FormField label={t('fields.title')} required error={errors.title?.message}>
                <Input {...register('title')} />
              </FormField>

              {/* Categoría */}
              <FormField label={t('fields.category')} required error={errors.category?.message}>
                <select {...register('category')} className="w-full border rounded-md p-2">
                  <option value="">{t('fields.selectCategory')}</option>
                  {categories.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </FormField>

              {/* Subcategoría */}
              <FormField label={t('fields.subcategory')} required error={errors.subcategory?.message}>
                <select {...register('subcategory')} className="w-full border rounded-md p-2">
                  <option value="">{t('fields.selectSubcategory')}</option>
                  {subcategories.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </FormField>

              {/* Prioridad */}
              <FormField label={t('fields.priority')} required error={errors.priority?.message}>
                <select {...register('priority')} className="w-full border rounded-md p-2">
                  <option value="">{t('fields.selectPriority')}</option>
                  {priorities.map((p) => (
                    <option key={p.id} value={p.name}>{p.name}</option>
                  ))}
                </select>
              </FormField>

              {/* ======================= */}
              {/* 🔵 SOLO ADMIN → SLA */}
              {/* ======================= */}
              {me?.role?.toLowerCase() === "administrador" && (
                <FormField label={t('fields.slaDate')}>
                  <Input
                    type="date"
                    {...register("sla_due_date")}
                  />
                </FormField>
              )}

              {/* ======================= */}
              {/* 🔵 SOLO ADMIN → REASIGNACIÓN */}
              {/* ======================= */}
              {me?.role?.toLowerCase() === "administrador" && (
                <FormField label={t('fields.assignAgent')}>
                  <select
                    {...register("assigned_to_user_id")}
                    className="w-full border rounded-md p-2"
                  >
                    <option value="">{t('fields.selectAgent')}</option>
                    {agents.map((a: any) => (
                      <option key={a.user_id} value={a.user_id}>
                        {a.name} — {a.company_name}
                      </option>
                    ))}
                  </select>
                </FormField>
              )}

              {/* Descripción */}
              <FormField label={t('fields.description')} required error={errors.description?.message}>
                <textarea
                  {...register('description')}
                  rows={4}
                  className="w-full border rounded-md p-2"
                />
              </FormField>

              {/* Adjuntos */}
              <FormField label={t('fields.attachments')}>
                <div className="space-y-3">

                  {/* Zona de carga */}
                  <label className="flex cursor-pointer items-center justify-center gap-3 rounded-xl border-2 border-dashed border-blue-300 bg-blue-50 px-4 py-4 transition hover:bg-blue-100">
                    <Paperclip className="w-5 h-5 text-primary" />
                    <div className="text-sm text-foreground">
                      <span className="font-semibold">{t('fields.clickToAttach')}</span>
                      <p className="mt-1 text-xs text-primary">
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

                  {/* Lista de archivos */}
                  {selectedFiles.length > 0 && (
                    <div className="rounded-lg border border-border bg-muted/60 p-3">
                      <p className="mb-2 text-xs font-semibold text-muted-foreground">
                        {t('fields.attachedFiles', { count: selectedFiles.length })}
                      </p>
                      <ul className="space-y-1 max-h-32 overflow-y-auto">
                        {selectedFiles.map((file, i) => (
                          <li
                            key={i}
                            className="flex items-center justify-between rounded-md border bg-card px-3 py-2 text-sm text-foreground"
                          >
                            <span className="truncate max-w-[200px]">🔗 {file.name}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedFiles((prev) => prev.filter((_, idx) => idx !== i))
                              }
                              className="text-red-500 hover:text-red-700 text-xs font-semibold"
                            >
                              {t('fields.remove')}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </FormField>


              {/* BOTONES */}
              <div className="flex justify-end gap-3 pt-4 border-t">
                <Button type="button" variant="outline" onClick={onClose}>
                  {t('buttons.cancel')}
                </Button>

                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  {t('buttons.save')}
                </Button>
              </div>

            </form>
          </div>

        </div>
      </div>
    </div>
  )
}
