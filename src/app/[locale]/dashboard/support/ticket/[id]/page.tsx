'use client'

import React, { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'react-hot-toast'
import { ArrowLeft, Loader2, Paperclip, RefreshCcw, Send, XCircle, Eye, Share2, Copy, Mail, MessageCircle } from 'lucide-react'
import { useTranslations } from 'next-intl'
import DashboardLayout from '@/components/DashboardLayout'
import dynamic from 'next/dynamic'

const RichTextEditor = dynamic(() => import('@/components/RichTextEditor'), {
  ssr: false,
  loading: () => <div className="h-[150px] w-full bg-gray-100 animate-pulse rounded-md border" />
})

export default function TicketDetailPage() {
  const t = useTranslations('ticketDetailPage')
  const { id } = useParams()
  const router = useRouter()
  const [ticket, setTicket] = useState<any>(null)
  const [comments, setComments] = useState<any[]>([])
  const [categories, setCategories] = useState<any[]>([])
  const [subcategories, setSubcategories] = useState<any[]>([])
  const [priorities, setPriorities] = useState<any[]>([])
  const [agents, setAgents] = useState<any[]>([])
  const [form, setForm] = useState<any>({})
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [editing, setEditing] = useState(false)
  const [newComment, setNewComment] = useState('')
  const [sendingComment, setSendingComment] = useState(false)
  const [loadingSubcategories, setLoadingSubcategories] = useState(false)
  const [userRole, setUserRole] = useState<string | null>(null)
  const [dashboardMenuPermissions, setDashboardMenuPermissions] = useState<Record<string, 'VER' | 'EDITAR_LIMITADO' | 'EDITAR_TOTAL'>>({})
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    async function loadRole() {
      try {
        const res = await fetch("/api/auth/me", { credentials: "include" })
        const data = await res.json()
        setUserRole(data?.user?.role || "Usuario")
        setDashboardMenuPermissions(data?.user?.dashboardMenuPermissions || data?.dashboardMenuPermissions || {})
      } catch {
        setUserRole("Usuario")
      }
    }
    loadRole()
  }, [])

  useEffect(() => {
    if (id) loadTicketAndLists()
  }, [id])

  useEffect(() => {
    if (!ticket) return
    const interval = setInterval(() => {
      if (ticket.status === 'SOLUCIONADO') {
        const updatedAt = new Date(ticket.updated_at)
        const diffMinutes = (Date.now() - updatedAt.getTime()) / 60000
        if (diffMinutes >= 2) {
          handleAutoApprove()
        }
      }
    }, 10000)
    return () => clearInterval(interval)
  }, [ticket])

  const handleAutoApprove = async () => {
    const roleNormalized = String(userRole || '').toLowerCase()
    const isAdminUser = ['administrador', 'admin', 'super_admin', 'agency_admin', 'company_admin'].includes(roleNormalized)
    const hasExplicitMenuConfig = Object.keys(dashboardMenuPermissions || {}).length > 0
    const isSupportReadOnly = !isAdminUser && hasExplicitMenuConfig && dashboardMenuPermissions.support === 'VER'
    if (isSupportReadOnly) return

    try {
      const body = { ...form, status: 'APROBADO CLIENTE' }
      const res = await fetch(`/api/tickets/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(body),
      })
      if (res.ok) {
        toast.success(t('messages.autoApproved'))
        await loadTicketAndLists()
      }
    } catch (e) {
      console.error('Error auto-aprobando ticket:', e)
    }
  }

  const loadTicketAndLists = async () => {
    try {
      setLoading(true)
      setLoadError(null)
      // 1. Primero cargar el ticket para obtener el company_id
      const ticketRes = await fetch(`/api/tickets/${id}`)
      if (!ticketRes.ok) {
        const errorData = await ticketRes.json().catch(() => ({}))
        const apiMessage =
          typeof errorData?.error === 'string' && errorData.error.trim()
            ? errorData.error.trim()
            : null

        if (ticketRes.status === 401) {
          throw new Error(apiMessage || 'Debes iniciar sesion para ver este ticket')
        }

        if (ticketRes.status === 403) {
          throw new Error(apiMessage || 'No tienes permisos para ver este ticket')
        }

        if (ticketRes.status === 404) {
          throw new Error(apiMessage || 'Ticket no encontrado o sin permisos')
        }

        throw new Error(apiMessage || 'No se pudo cargar el ticket')
      }
      const ticketData = await ticketRes.json()
      const t = ticketData.ticket
      if (!t) throw new Error('No ticket data found')

      // 2. Cargar el resto usando el company_id del ticket
      const cid = t.company_id
      const reasonsUrl = cid
        ? `/api/tickets/ticket-reasons?companyId=${encodeURIComponent(cid)}`
        : `/api/tickets/ticket-reasons`

      const [commentsRes, reasonsRes, agentsRes] = await Promise.all([
        fetch(`/api/tickets/${id}/comments`),
        fetch(reasonsUrl),
        fetch(`/api/tickets/agents`),
      ])

      const commentsData = await commentsRes.json()
      const reasonsData = await reasonsRes.json()
      const agentsData = await agentsRes.json()

      const rawAgents = Array.isArray(agentsData?.agents) ? agentsData.agents : []
      const uniqueAgents = Array.from(
        new Map(
          rawAgents.map((a: any) => [a.user_id, a])
        ).values()
      )
      setAgents(uniqueAgents)

      const parsedAttachments =
        typeof t.attachments === 'string'
          ? JSON.parse(t.attachments || '[]')
          : t.attachments || []

      const cleanAttachments = Array.isArray(parsedAttachments)
        ? parsedAttachments
        : []

      setTicket({
        ...t,
        attachments: cleanAttachments,
        role: 'Usuario'
      })

      setForm({
        ...t,
        attachments: cleanAttachments
      })

      setComments(commentsData.comments || [])

      const reasonsList = Array.isArray(reasonsData?.reasons) ? reasonsData.reasons : []
      setCategories([...new Set(reasonsList.map((r: any) => String(r.category || '')))].filter(Boolean))

      if (t.category) {
        await loadSubcategories(t.category, cid)
      } else {
        setSubcategories([])
        setPriorities([])
      }

      if (t.category && t.subcategory) {
        await loadPriorities(t.category, t.subcategory, cid, t.priority)
      } else {
        setPriorities([])
      }
    } catch (err) {
      console.error('Error cargando datos:', err)
      const message = err instanceof Error ? err.message : t('messages.loadError')
      setLoadError(message)
      toast.error(message)
    } finally {
      setLoading(false)
    }
  }

  const handleEditToggle = () => setEditing(!editing)

  const handleChange = async (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target
    setForm((prev: any) => ({ ...prev, [name]: value }))
    if (name === 'category') {
      setForm((prev: any) => ({ ...prev, subcategory: '', priority: '' }))
      setSubcategories([])
      setPriorities([])
      loadSubcategories(value, form.company_id || '')
    }
    if (name === 'subcategory') {
      const category = form.category
      const subcategory = value
      const cid = form.company_id || ''
      if (category && subcategory) {
        await Promise.all([
          loadPriorities(category, subcategory, cid),
          autoAssignAgent(category, subcategory),
        ])
      } else {
        setPriorities([])
        setForm((prev: any) => ({ ...prev, priority: '' }))
      }
    }
  }

  const loadSubcategories = async (category: string, companyId?: string) => {
    try {
      setLoadingSubcategories(true)
      const url = companyId
        ? `/api/tickets/ticket-reasons?category=${encodeURIComponent(category)}&companyId=${encodeURIComponent(companyId)}`
        : `/api/tickets/ticket-reasons?category=${encodeURIComponent(category)}`

      const res = await fetch(url, { credentials: 'include' })
      const data = await res.json()
      const rawReasons = Array.isArray(data.reasons) ? data.reasons : []
      const uniqueSubs = Array.from(
        new Map(
          rawReasons.map((r: any) => [String(r.subcategory || '').trim().toLowerCase(), r.subcategory])
        ).values()
      ).filter(Boolean)

      setSubcategories(uniqueSubs)
    } catch {
      toast.error(t('messages.loadSubcategoriesError'))
    } finally {
      setLoadingSubcategories(false)
    }
  }

  const loadPriorities = async (category: string, subcategory: string, companyId?: string, existingPriority?: string) => {
    try {
      const url = companyId
        ? `/api/tickets/ticket-reasons?category=${encodeURIComponent(category)}&subcategory=${encodeURIComponent(subcategory)}&companyId=${encodeURIComponent(companyId)}`
        : `/api/tickets/ticket-reasons?category=${encodeURIComponent(category)}&subcategory=${encodeURIComponent(subcategory)}`

      const res = await fetch(url, { credentials: 'include' })
      const data = await res.json()
      const uniquePriorities = data.reasons.reduce((acc: any[], item: any) => {
        if (!acc.find((p) => p.id === item.priority_id)) {
          acc.push({
            id: item.priority_id,
            name: item.priority_name,
          })
        }
        return acc
      }, [])
      setPriorities(uniquePriorities)
      // Solo poner por defecto si NO hay prioridad previa Y no hay nada en el form
      if (!existingPriority && !form.priority && uniquePriorities.length > 0) {
        setForm((prev: any) => ({ ...prev, priority: uniquePriorities[0].name }))
      }
    } catch {
      toast.error(t('messages.loadPrioritiesError'))
    }
  }

  const autoAssignAgent = async (category: string, subcategory: string) => {
    try {
      const res = await fetch(
        `/api/tickets/agents?category=${encodeURIComponent(
          category
        )}&subcategory=${encodeURIComponent(subcategory)}`,
        { credentials: 'include' }
      )
      const data = await res.json()
      const agente = data.agents?.[0]
      if (agente) {
        setForm((prev: any) => ({
          ...prev,
          assigned_to_user_id: agente.user_id,
        }))
        toast.success(t('messages.agentAssigned', { name: agente.agent_name }))
      } else {
        setForm((prev: any) => ({ ...prev, assigned_to_user_id: '' }))
        toast(t('messages.noAgentsAvailable'))
      }
    } catch {
      toast.error(t('messages.agentAssignError'))
    }
  }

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


  const handleSave = async () => {
    const roleNormalized = String(userRole || '').toLowerCase()
    const isAdminUser = ['administrador', 'admin', 'super_admin', 'agency_admin', 'company_admin'].includes(roleNormalized)
    const hasExplicitMenuConfig = Object.keys(dashboardMenuPermissions || {}).length > 0
    const isSupportReadOnly = !isAdminUser && hasExplicitMenuConfig && dashboardMenuPermissions.support === 'VER'
    if (isSupportReadOnly) {
      toast('VISUALIZACIÓN: este ticket no permite edición')
      return
    }

    try {
      setSaving(true)
      const formData = new FormData()
      Object.entries(form).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          formData.append(key, value as any)
        }
      })
      selectedFiles.forEach((file) => {
        formData.append('attachments', file)
      })
      const res = await fetch(`/api/tickets/${id}`, {
        method: 'PATCH',
        credentials: 'include',
        body: formData,
      })
      if (!res.ok) throw new Error('Error al guardar cambios')
      toast.success(t('messages.updateSuccess'))
      await loadTicketAndLists()
      setEditing(false)
    } catch {
      toast.error(t('messages.updateError'))
    } finally {
      setSaving(false)
    }
  }

  const handleCloseTicket = async () => {
    const roleNormalized = String(userRole || '').toLowerCase()
    const isAdminUser = ['administrador', 'admin', 'super_admin', 'agency_admin', 'company_admin'].includes(roleNormalized)
    const hasExplicitMenuConfig = Object.keys(dashboardMenuPermissions || {}).length > 0
    const isSupportReadOnly = !isAdminUser && hasExplicitMenuConfig && dashboardMenuPermissions.support === 'VER'
    if (isSupportReadOnly) {
      toast('VISUALIZACIÓN: este ticket no permite edición')
      return
    }

    try {
      const confirmClose = window.confirm(t('messages.closeConfirm'))
      if (!confirmClose) return
      setSaving(true)
      const body = { ...form, status: 'CERRADO' }
      const res = await fetch(`/api/tickets/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(body),
      })
      if (!res.ok) throw new Error('Error al cerrar ticket')
      toast.success(t('messages.closeSuccess'))
      await loadTicketAndLists()
      setEditing(false)
    } catch {
      toast.error(t('messages.closeError'))
    } finally {
      setSaving(false)
    }
  }

  const handleApproveTicket = async () => {
    const roleNormalized = String(userRole || '').toLowerCase()
    const isAdminUser = ['administrador', 'admin', 'super_admin', 'agency_admin', 'company_admin'].includes(roleNormalized)
    const hasExplicitMenuConfig = Object.keys(dashboardMenuPermissions || {}).length > 0
    const isSupportReadOnly = !isAdminUser && hasExplicitMenuConfig && dashboardMenuPermissions.support === 'VER'
    if (isSupportReadOnly) {
      toast('VISUALIZACIÓN: este ticket no permite edición')
      return
    }

    try {
      const confirmApprove = window.confirm(t('messages.approveConfirm'))
      if (!confirmApprove) return
      setSaving(true)
      const body = { ...form, status: 'APROBADO CLIENTE' }
      const res = await fetch(`/api/tickets/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(body),
      })
      if (!res.ok) throw new Error('Error al aprobar ticket')
      toast.success(t('messages.approveSuccess'))
      await loadTicketAndLists()
      setEditing(false)
    } catch {
      toast.error(t('messages.approveError'))
    } finally {
      setSaving(false)
    }
  }

  const handleSendComment = async () => {
    const roleNormalized = String(userRole || '').toLowerCase()
    const isAdminUser = ['administrador', 'admin', 'super_admin', 'agency_admin', 'company_admin'].includes(roleNormalized)
    const hasExplicitMenuConfig = Object.keys(dashboardMenuPermissions || {}).length > 0
    const isSupportReadOnly = !isAdminUser && hasExplicitMenuConfig && dashboardMenuPermissions.support === 'VER'
    if (isSupportReadOnly) {
      toast('VISUALIZACIÓN: este ticket no permite comentarios')
      return
    }

    if (!newComment.trim()) return
    setSendingComment(true)
    try {
      const res = await fetch(`/api/tickets/${ticket.id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ comment: newComment }),
      })
      if (!res.ok) throw new Error()
      const data = await res.json()
      setComments((prev) => [...prev, data.comment])
      if (data.newStatus) {
        setTicket((prev: any) => ({ ...prev, status: data.newStatus }))
        setForm((prev: any) => ({ ...prev, status: data.newStatus }))
      }
      setNewComment('')
      toast.success(t('messages.commentSuccess'))
    } catch {
      toast.error(t('messages.commentError'))
    } finally {
      setSendingComment(false)
    }
  }

  const getShareUrl = () => {
    if (typeof window === 'undefined') return `/dashboard/support/ticket/${id}`
    return `${window.location.origin}${window.location.pathname}`
  }

  const getShareMessage = () => {
    const shareUrl = getShareUrl()
    return [
      `Ticket #${ticket?.ticket_number || id}`,
      `Titulo: ${ticket?.title || 'Sin titulo'}`,
      `Estado: ${ticket?.status || 'Sin estado'}`,
      `Prioridad: ${ticket?.priority || 'Sin prioridad'}`,
      `Enlace: ${shareUrl}`,
    ].join('\n')
  }

  const handleCopyTicketLink = async () => {
    try {
      await navigator.clipboard.writeText(getShareUrl())
      toast.success('Enlace del ticket copiado')
    } catch {
      toast.error('No se pudo copiar el enlace')
    }
  }

  const handleCopyTicketSummary = async () => {
    try {
      await navigator.clipboard.writeText(getShareMessage())
      toast.success('Resumen del ticket copiado')
    } catch {
      toast.error('No se pudo copiar el resumen')
    }
  }

  const handleShareByEmail = () => {
    const subject = encodeURIComponent(`Ticket #${ticket?.ticket_number || id}: ${ticket?.title || 'Sin titulo'}`)
    const body = encodeURIComponent(getShareMessage())
    window.open(`mailto:?subject=${subject}&body=${body}`, '_blank')
  }

  const handleShareByWhatsApp = () => {
    const text = encodeURIComponent(getShareMessage())
    window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener,noreferrer')
  }

  if (loading)
    return (
      <div className="flex justify-center items-center h-screen bg-gray-50">
        <Loader2 className="w-8 h-8 animate-spin text-gray-500" />
      </div>
    )

  if (loadError || !ticket) {
    return (
      <DashboardLayout>
        <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-100 p-8 text-gray-900">
          <Card className="max-w-2xl mx-auto mt-10 bg-white border border-gray-200 shadow-lg rounded-2xl">
            <CardHeader>
              <CardTitle className="text-xl font-semibold text-gray-900">
                No se pudo abrir el ticket
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-gray-700">
              <p>{loadError || 'El ticket no esta disponible.'}</p>
              <div className="flex gap-3">
                <Button
                  onClick={() => loadTicketAndLists()}
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                >
                  Reintentar
                </Button>
                <Button
                  onClick={() => router.push('/dashboard/support')}
                  variant="outline"
                  className="border-gray-300 hover:bg-gray-100"
                >
                  Volver a soporte
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </DashboardLayout>
    )
  }

  const statusColors: Record<string, string> = {
    ABIERTO: "bg-amber-100 text-amber-800",
    "EN PROGRESO": "bg-sky-100 text-sky-800",
    "ESPERA AGENTE":
      "bg-indigo-100 text-indigo-800",
    "ESPERA CLIENTE":
      "bg-violet-100 text-violet-800",
    SOLUCIONADO: "bg-emerald-100 text-emerald-800",
    "APROBADO CLIENTE":
      "bg-emerald-100 text-emerald-800",
    CERRADO: "bg-red-100 text-red-700",
  }

  const roleNormalized = String(userRole || '').toLowerCase()
  const isAdminUser = ['administrador', 'admin', 'super_admin', 'agency_admin', 'company_admin'].includes(roleNormalized)
  const hasExplicitMenuConfig = Object.keys(dashboardMenuPermissions || {}).length > 0
  const isSupportReadOnly = !isAdminUser && hasExplicitMenuConfig && dashboardMenuPermissions.support === 'VER'

  const safeToggleEdit = () => {
    if (isSupportReadOnly) {
      toast('VISUALIZACIÓN: este ticket no permite edición')
      return
    }
    handleEditToggle()
  }

  return (
    <DashboardLayout>
      <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-100 p-8 text-gray-900">
        <div className="flex items-center justify-between mb-8">
          <Button
            onClick={() => router.push('/dashboard/support')}
            variant="outline"
            className="flex items-center gap-2 border-gray-300 hover:bg-gray-100"
          >
            <ArrowLeft className="w-4 h-4" />
            Volver
          </Button>
          <div className="flex gap-3">
            {!editing ? (
              <>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      className="flex items-center gap-2 border-gray-300 hover:bg-gray-100"
                    >
                      <Share2 className="w-4 h-4" />
                      Compartir
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuItem onClick={handleCopyTicketLink} className="gap-2">
                      <Copy className="w-4 h-4" />
                      Copiar enlace
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={handleCopyTicketSummary} className="gap-2">
                      <Copy className="w-4 h-4" />
                      Copiar resumen
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={handleShareByEmail} className="gap-2">
                      <Mail className="w-4 h-4" />
                      Enviar por correo
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={handleShareByWhatsApp} className="gap-2">
                      <MessageCircle className="w-4 h-4" />
                      Enviar por WhatsApp
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                {/* 🔹 REGLA 1: botón según rol */}
                {ticket.status === 'Resuelto' &&
                  (ticket.role === 'Usuario' ? (
                    <Button
                      onClick={handleApproveTicket}
                      disabled={saving || isSupportReadOnly}
                      className="bg-green-600 hover:bg-green-700 text-white flex items-center gap-2 shadow-md"
                    >
                      {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Aprobar Ticket'}
                    </Button>
                  ) : (
                    <Button
                      disabled
                      className="bg-gray-400 text-white flex items-center gap-2 shadow-md cursor-not-allowed"
                    >
                      Pendiente de aprobación
                    </Button>
                  ))}

                {ticket.status !== 'Cerrado' &&
                  ticket.status !== 'Aprobado por el cliente' &&
                  !(ticket.status === 'Resuelto' && ticket.role === 'Usuario') && (
                    <Button
                      onClick={handleCloseTicket}
                      disabled={saving || isSupportReadOnly}
                      className="bg-red-600 hover:bg-red-700 text-white flex items-center gap-2 shadow-md"
                    >
                      {saving ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <XCircle className="w-4 h-4" />
                      )}
                      Cerrar Ticket
                    </Button>
                  )}


                <Button
                  onClick={safeToggleEdit}
                  disabled={isSupportReadOnly}
                  className="bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-2 shadow-md"
                >
                  {isSupportReadOnly ? (
                    <>
                      <Eye className="w-4 h-4" />
                      VISUALIZACIÓN
                    </>
                  ) : (
                    <>
                      <RefreshCcw className="w-4 h-4" />
                      Editar
                    </>
                  )}
                </Button>
              </>
            ) : (
              <>
                <Button
                  onClick={handleSave}
                  disabled={saving || isSupportReadOnly}
                  className="bg-green-600 hover:bg-green-700 text-white flex items-center gap-2 shadow-md"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Guardar'}
                </Button>
                <Button
                  onClick={safeToggleEdit}
                  variant="outline"
                  className="text-gray-700 border-gray-300 hover:bg-gray-100"
                >
                  Cancelar
                </Button>
              </>
            )}
          </div>
        </div>

        <Card className="bg-white border border-gray-200 shadow-lg rounded-2xl overflow-hidden">
          <CardHeader className="pb-6 rounded-t-2xl bg-gradient-to-r from-blue-50 via-sky-50 to-blue-100 border-b border-blue-200">
            <CardTitle className="text-2xl font-semibold flex items-center justify-between text-gray-800 gap-4">
              <div className="flex-1">
                <h2 className="leading-tight text-gray-900 font-bold text-xl">
                  {ticket.title}
                </h2>
                <p className="text-sm text-blue-700 font-medium mt-1">
                  #{ticket.ticket_number}
                </p>
              </div>
              <Badge
                className={`${statusColors[ticket.status] || 'bg-white/20 text-white'
                  } px-4 py-1 text-xs font-semibold`}
              >
                {ticket.status}
              </Badge>
            </CardTitle>
          </CardHeader>

          <CardContent className="grid md:grid-cols-2 gap-6 text-gray-700 py-6">
            {editing ? (
              <>
                <div>
                  <Label>{t('fields.title')}</Label>
                  <Input name="title" value={form.title || ''} onChange={handleChange} />
                </div>
                {userRole?.toLowerCase() !== 'cliente' && (
                  <div>
                    <Label>Compañía</Label>
                    <Input value={ticket.company_name} disabled className="bg-gray-100" />
                  </div>
                )}
                {userRole?.toLowerCase() !== 'cliente' && (
                  <div>
                    <Label>Estado</Label>
                    <select
                      name="status"
                      value={form.status}
                      onChange={handleChange}
                      className="w-full border rounded-md p-2"
                    >
                      <option>ABIERTO</option>
                      <option>EN PROGRESO</option>
                      <option>SOLUCIONADO</option>
                      <option>ESPERA AGENTE</option>
                      <option>ESPERA CLIENTE</option>
                      <option>CERRADO</option>
                    </select>
                  </div>
                )}
                <div>
                  <Label>{t('fields.category')}</Label>
                  <select
                    name="category"
                    value={form.category || ''}
                    onChange={handleChange}
                    className="w-full border rounded-md p-2"
                  >
                    <option value="">Selecciona una categoría</option>
                    {categories.map((c, idx) => (
                      <option key={`cat-${c}-${idx}`} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label>{t('fields.subcategory')}</Label>
                  <select
                    name="subcategory"
                    value={form.subcategory || ''}
                    onChange={handleChange}
                    disabled={loadingSubcategories}
                    className="w-full border rounded-md p-2"
                  >
                    <option value="">Selecciona una subcategoría</option>
                    {subcategories.map((s, idx) => (
                      <option key={`sub-${s}-${idx}`} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label>{t('fields.priority')}</Label>
                  <select
                    name="priority"
                    value={form.priority || ''}
                    onChange={handleChange}
                    className="w-full border rounded-md p-2"
                  >
                    <option value="">Selecciona una prioridad</option>
                    {priorities.map((p, idx) => (
                      <option key={`prio-${p.id || p.name}-${idx}`} value={p.name}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label>{t('fields.assignedTo')}</Label>
                  <Input
                    value={
                      agents.find((a: any) => a.user_id === form.assigned_to_user_id)
                        ?.agent_name ||
                      ticket.assigned_to_name ||
                      'Asignación Pendiente'
                    }
                    disabled
                    className="bg-gray-100 text-gray-700"
                  />
                </div>
                <div>
                  <Label>Creado por</Label>
                  <Input
                    value={ticket.created_by_name || 'Usuario'}
                    disabled
                    className="bg-gray-100 text-gray-700"
                  />
                </div>
                {userRole?.toLowerCase() === "administrador" && (
                  <div>
                    <Label>Fecha resolución actual</Label>
                    <p>{ticket.sla_due_date ? ticket.sla_due_date.slice(0, 10) : 'No definida'}</p>
                  </div>
                )}
                {userRole?.toLowerCase() === "administrador" && (
                  <>
                    <div>
                      <Label>Fecha resolución modificada</Label>
                      <Input
                        type="date"
                        name="sla_due_date"
                        value={form.sla_due_date ? form.sla_due_date.slice(0, 10) : ""}
                        onChange={handleChange}
                      />
                    </div>

                    <div>
                      <Label>Reasignar a</Label>
                      <select
                        name="assigned_to_user_id"
                        value={form.assigned_to_user_id || ""}
                        onChange={handleChange}
                        className="w-full border rounded-md p-2"
                      >
                        <option value="">Sin asignar</option>

                        {agents
                          .slice()
                          .sort((a, b) =>
                            a.agent_name.localeCompare(b.agent_name, 'es', { sensitivity: 'base' })
                          )
                          .map((a) => (
                            <option key={a.user_id} value={a.user_id}>
                              {a.agent_name}
                            </option>
                          ))}
                      </select>
                    </div>
                  </>
                )}
                <div className="md:col-span-2">
                  <Label>{t('fields.description')}</Label>
                  <textarea
                    name="description"
                    value={form.description || ''}
                    onChange={handleChange}
                    rows={4}
                    className="w-full border rounded-md p-2"
                  />
                </div>
                <div className="md:col-span-2">
                  <Label>Archivos actuales</Label>
                  {ticket.attachments?.length > 0 ? (
                    ticket.attachments.map((file: any, idx: number) => (
                      <a
                        key={idx}
                        href={file.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block text-blue-600 hover:underline truncate"
                      >
                        {decodeURIComponent(
                          file.url.split('/').pop() || `archivo_${idx + 1}`
                        )}
                      </a>
                    ))
                  ) : (
                    <p className="text-sm text-gray-500">Sin archivos adjuntos</p>
                  )}
                  <div className="md:col-span-2 space-y-3">
                    <Label>Adjuntar archivos</Label>

                    {/* Zona bonita */}
                    <label className="flex items-center justify-center gap-3 px-4 py-4 border-2 border-dashed border-blue-300 rounded-xl cursor-pointer bg-blue-50 hover:bg-blue-100 transition">
                      <Paperclip className="w-5 h-5 text-blue-600" />
                      <div className="text-sm text-blue-700">
                        <span className="font-semibold">Haz clic para adjuntar archivos</span>
                        <p className="text-xs text-blue-600 mt-1">
                          PDF, imágenes, Word, Excel (puedes subir varios)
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

                    {/* Lista */}
                    {selectedFiles.length > 0 && (
                      <div className="bg-gray-50 border border-gray-200 rounded-lg p-3">
                        <p className="text-xs font-semibold text-gray-600 mb-2">
                          Archivos nuevos ({selectedFiles.length})
                        </p>
                        <ul className="space-y-1 max-h-32 overflow-y-auto">
                          {selectedFiles.map((file, i) => (
                            <li
                              key={i}
                              className="flex items-center justify-between text-sm text-gray-700 bg-white px-3 py-2 rounded-md border"
                            >
                              <span className="truncate max-w-[200px]">🔗 {file.name}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedFiles((prev) => prev.filter((_, idx) => idx !== i))
                                }
                                className="text-red-500 hover:text-red-700 text-xs font-semibold"
                              >
                                Quitar
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <>
                {userRole?.toLowerCase() !== 'cliente' && (
                  <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                    <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-2">{t('fields.company') || 'Compañía'}</p>
                    <p className="text-base font-semibold text-gray-900">{ticket.company_name}</p>
                  </div>
                )}
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                  <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-2">{t('fields.priority')}</p>
                  <p className="text-base font-semibold text-gray-900">{ticket.priority}</p>
                </div>
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                  <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-2">{t('fields.category')}</p>
                  <p className="text-base font-semibold text-gray-900">{ticket.category}</p>
                </div>
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                  <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-2">{t('fields.subcategory')}</p>
                  <p className="text-base font-semibold text-gray-900">{ticket.subcategory}</p>
                </div>
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                  <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-2">{t('fields.assignedTo')}</p>
                  <p className="text-base font-semibold text-gray-900">{ticket.assigned_to_name}</p>
                </div>
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                  <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-2">Creado por</p>
                  <p className="text-base font-semibold text-gray-900">{ticket.created_by_name || 'Usuario'}</p>
                </div>
                <div className="md:col-span-2 bg-gray-50 border border-gray-200 rounded-lg p-4">
                  <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-2">{t('fields.description')}</p>
                  <p className="text-sm text-gray-800 leading-relaxed">{ticket.description}</p>
                </div>
                {ticket.attachments?.length > 0 && (
                  <div className="md:col-span-2 bg-gray-50 border border-gray-200 rounded-lg p-4">
                    <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-3">Archivos adjuntos</p>
                    <div className="space-y-2">
                      {ticket.attachments.map((file: any, idx: number) => (
                        <a
                          key={idx}
                          href={file.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-2 text-blue-600 hover:text-blue-800 hover:underline truncate p-2 bg-white rounded border border-gray-300 transition"
                        >
                          <Paperclip className="w-4 h-4 flex-shrink-0" />
                          <span className="truncate text-sm">
                            {decodeURIComponent(
                              file.url.split('/').pop() || `archivo_${idx + 1}`
                            )}
                          </span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>

        <Card className="bg-white border mt-10 rounded-xl shadow-md">
          <CardHeader>
            <CardTitle className="text-lg font-semibold">
              Comentarios ({comments.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4 mb-6">
              {comments.map((c) => (
                <div
                  key={c.id}
                  className={`border rounded-lg p-3 ${c.is_internal ? 'bg-gray-50' : 'bg-blue-50 border-blue-200'
                    }`}
                >
                  <div
                    className="prose prose-sm max-w-none text-gray-800 [&_a]:text-blue-600 [&_a]:underline hover:[&_a]:text-blue-800 transition-colors"
                    dangerouslySetInnerHTML={{ __html: c.comment }}
                  />
                  <p className="text-xs text-gray-500 mt-2">
                    {c.author_name} – {new Date(c.created_at).toLocaleString('es-CO')}
                  </p>
                </div>
              ))}
            </div>
            <div className="border-t pt-4">
              <RichTextEditor
                value={newComment}
                onChange={(data) => setNewComment(data)}
                placeholder={isSupportReadOnly ? 'VISUALIZACIÓN: sin comentarios' : 'Escribe un comentario...'}
              />
              <div className="flex justify-end mt-4">
                <Button
                  onClick={handleSendComment}
                  disabled={
                    isSupportReadOnly ||
                    sendingComment ||
                    (!newComment.replace(/<[^>]*>?/gm, '').trim() && !newComment.includes('<img'))
                  }
                  className="bg-sky-600 hover:bg-sky-700 text-white flex items-center gap-2 shadow-sm"
                >
                  {sendingComment ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  Enviar comentario
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  )
}
