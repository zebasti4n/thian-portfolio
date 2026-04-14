'use client'

import React, { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Users, Plus, Trash2, Power, PowerOff, AlertCircle, Phone, Mail, Copy, MessageSquare, DollarSign, Send, CheckCircle2, Clock3 } from 'lucide-react'
import { toast } from 'react-hot-toast'
import DashboardLayout from '@/components/DashboardLayout'
import { DataTable } from '@/components/DataTable'
import { Label } from '@/components/ui/label'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { useLocale, useTranslations } from 'next-intl'

interface Cliente {
  id: string
  nombre: string
  reason_social: string
  tipo_cliente: string
  sector: string
  ubicacion: string
  presupuesto: number
  monto_mensual: number
  monto_mensual_ads: number
  fecha_ingreso: string
  is_active: boolean
  has_entered?: boolean
  last_login?: string | null
  access_status?: 'entered' | 'not_entered' | 'no_users'
  user_emails?: Array<{ id: string; name: string; email: string; last_login?: string | null }>
}

interface UserModel {
  id: string
  email: string
  name: string
  role: string
  companyId: string
  is_active?: boolean
  internalRoles?: string[]
}

export default function ClientsPage() {
  const locale = useLocale()
  const isSpanish = locale.startsWith('es')
  const t = useTranslations('clientsPage')
  const [activeTab, setActiveTab] = useState<'users' | 'connections'>('users')
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [loading, setLoading] = useState(false)
  const [user, setUser] = useState<UserModel | null>(null)
  const [clientToDelete, setClientToDelete] = useState<{ id: string, name: string } | null>(null)
  const [clientToDeactivate, setClientToDeactivate] = useState<{ id: string, name: string, is_active: boolean } | null>(null)
  const [deactivationMessage, setDeactivationMessage] = useState<any>(null)
  const router = useRouter()

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      minimumFractionDigits: 0
    }).format(val)
  }

  const formatLastLogin = (value?: string | null) => {
    if (!value) return t('statuses.noLogin')
    return new Intl.DateTimeFormat(isSpanish ? 'es-CO' : 'en-US', {
      dateStyle: 'short',
      timeStyle: 'short'
    }).format(new Date(value))
  }

  // Get current user info
  useEffect(() => {
    const fetchUser = async () => {
      try {
        const res = await fetch('/api/auth/me')
        if (res.ok) {
          const data = await res.json()
          setUser(data.user)
        }
      } catch (err) {
        console.error('Error fetching user:', err)
      }
    }
    fetchUser()
  }, [])

  // Cargar mensaje de desactivación
  useEffect(() => {
    const fetchDeactivationMessage = async () => {
      try {
        const res = await fetch('/api/admin/system-messages?key=client_deactivation')
        if (res.ok) {
          const data = await res.json()
          setDeactivationMessage(data.message)
        }
      } catch (err) {
        console.error('Error fetching deactivation message:', err)
      }
    }
    fetchDeactivationMessage()
  }, [])

  const cargarClientes = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/clients')
      const data = await res.json()
      if (res.ok) {
        let clientsList = data.clients || []

        // If user is a cliente (not admin), filter to only show their company
        if (user && ['cliente', 'customer'].includes(user.role.toLowerCase())) {
          clientsList = clientsList.filter((c: Cliente) => c.id === user.companyId)
        }

        setClientes(clientsList)
      } else {
        toast.error(data.error)
      }
    } catch {
      toast.error(t('messages.loadError'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (user) {
      cargarClientes()
    }
  }, [user])

  const columnas = [
    {
      accessorKey: 'nombre',
      header: t('table.brand'),
      cell: ({ row }: any) => (
        <div className="flex flex-col py-1 min-w-[200px]">
          <span className="font-bold text-slate-800 text-[15px] leading-snug">
            {row.original.nombre}
          </span>
          {row.original.reason_social && row.original.reason_social !== '—' && (
            <span className="text-[10px] text-slate-400 font-medium uppercase tracking-[0.05em] mt-0.5">
              {row.original.reason_social}
            </span>
          )}
        </div>
      )
    },
    {
      accessorKey: 'monto_mensual',
      header: () => <div className="text-right w-full">{t('table.monthlyAmount')}</div>,
      cell: ({ row }: any) => {
        const isAdmin = user && ['administrador', 'admin', 'super_admin'].includes(user.role?.toLowerCase() || '')
        return (
          <div className="text-right w-full font-bold text-blue-600">
            {isAdmin ? formatCurrency(row.original.monto_mensual) : '****'}
          </div>
        )
      }
    },
    {
      accessorKey: 'presupuesto',
      header: () => <div className="text-right w-full">{t('table.budget')}</div>,
      cell: ({ row }: any) => (
        <div className="text-right w-full font-bold text-emerald-600">
          {formatCurrency(row.original.presupuesto)}
        </div>
      )
    },
    {
      accessorKey: 'contract_execution',
      header: () => <div className="text-center w-full">{t('table.execution')}</div>,
      cell: ({ row }: any) => {
        const client = row.original
        const now = new Date().getTime()
        const start = client.contract_start_date ? new Date(client.contract_start_date).getTime() : 0
        const end = client.contract_end_date ? new Date(client.contract_end_date).getTime() : 0

        if (!start || !end || end <= start) {
          return <div className="text-center w-full text-slate-400 text-xs">—</div>
        }

        const percentage = Math.round(Math.min(100, Math.max(0, ((now - start) / (end - start)) * 100)))

        return (
          <div className="text-center w-full">
            <span className={`px-2.5 py-1 rounded-lg text-xs font-black ${percentage > 70
              ? 'bg-amber-50 text-amber-600 border border-amber-100'
              : 'bg-blue-50 text-blue-600 border border-blue-100'
              }`}>
              {percentage}%
            </span>
          </div>
        )
      }
    },
    {
      accessorKey: 'sector',
      header: t('table.sector'),
      cell: ({ row }: any) => (
        <span className="text-xs font-bold text-slate-500 uppercase truncate max-w-[150px] inline-block">
          {row.original.sector}
        </span>
      )
    },
    {
      accessorKey: 'access_status',
      header: t('table.access'),
      cell: ({ row }: any) => {
        const client = row.original as Cliente

        if (client.access_status === 'entered') {
          return (
            <div className="flex flex-col min-w-[160px]">
              <span className="inline-flex items-center gap-1.5 text-emerald-600 font-bold text-xs">
                <CheckCircle2 className="w-4 h-4" />
                {t('statuses.entered')}
              </span>
              <span className="text-[10px] text-slate-400 mt-0.5">
                {formatLastLogin(client.last_login)}
              </span>
            </div>
          )
        }

        if (client.access_status === 'no_users') {
          return <span className="text-xs font-bold text-slate-400">{t('statuses.noUsers')}</span>
        }

        return (
          <div className="flex flex-col min-w-[160px]">
            <span className="inline-flex items-center gap-1.5 text-amber-600 font-bold text-xs">
              <Clock3 className="w-4 h-4" />
              {t('statuses.notEntered')}
            </span>
            <span className="text-[10px] text-slate-400 mt-0.5">
              {t('statuses.pendingFirstAccess')}
            </span>
          </div>
        )
      }
    },
    {
      accessorKey: 'acciones',
      header: t('table.actions'),
      cell: ({ row }: any) => {
        const client = row.original
        const isAdmin = user && ['administrador', 'admin', 'super_admin'].includes(user.role.toLowerCase())

        if (!isAdmin) return null

        return (
          <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
            <Button
              variant="ghost"
              size="sm"
              onClick={async () => {
                try {
                  toast.loading(t('toasts.resendingInvitation'), { id: `resend-${client.id}` })
                  const res = await fetch(`/api/admin/clients/${client.id}/resend-invitation`, {
                    method: 'POST'
                  })
                  const data = await res.json()
                  if (!res.ok) throw new Error(data.error || t('toasts.resendInvitationFailed'))
                  toast.success(data.message || t('toasts.resendInvitationSuccess'), { id: `resend-${client.id}` })
                  await cargarClientes()
                } catch (error: any) {
                  toast.error(error?.message || t('toasts.resendInvitationError'), { id: `resend-${client.id}` })
                }
              }}
              className="text-sky-500 hover:text-sky-700 hover:bg-sky-50"
              title={client.has_entered ? t('tooltips.resendWelcome') : t('tooltips.resendAccessInvite')}
            >
              <Send className="w-4 h-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => handleToggleStatus(client.id, client.is_active)}
              className={client.is_active ? "text-amber-500 hover:text-amber-700 hover:bg-amber-50" : "text-emerald-500 hover:text-emerald-700 hover:bg-emerald-50"}
              title={client.is_active ? t('tooltips.deactivateClient') : t('tooltips.activateClient')}
            >
              {client.is_active ? <PowerOff className="w-4 h-4" /> : <Power className="w-4 h-4" />}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setClientToDelete({ id: client.id, name: client.nombre })
              }}
              className="text-red-500 hover:text-red-700 hover:bg-red-50"
              title={t('tooltips.deleteClient')}
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
        )
      }
    }
  ]

  const handleToggleStatus = async (id: string, currentStatus: boolean) => {
    const isClient = user && ['cliente', 'customer'].includes(user.role.toLowerCase())

    // Si es un cliente intentando desactivar, mostrar modal de contacto
    if (isClient && currentStatus) {
      const clientData = clientes.find(c => c.id === id)
      if (clientData) {
        setClientToDeactivate({ id, name: clientData.nombre, is_active: currentStatus })
      }
      return
    }

    // Si es admin o está reactivando, proceder normalmente
    try {
      const newStatus = !currentStatus
      toast.loading(newStatus ? 'Activando cliente...' : 'Desactivando cliente...', { id: 'toggle-status' })

      const res = await fetch(`/api/admin/clients/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: newStatus })
      })

      if (res.ok) {
        toast.success(newStatus ? 'Cliente activado' : 'Cliente desactivado', { id: 'toggle-status' })
        setClientes(clientes.map(c => c.id === id ? { ...c, is_active: newStatus } : c))
      } else {
        toast.error('Error al cambiar estado', { id: 'toggle-status' })
      }
    } catch (error) {
      toast.error('Error de conexión', { id: 'toggle-status' })
    }
  }


  const handleDeleteClient = async () => {
    if (!clientToDelete) return

    try {
      toast.loading('Eliminando cliente...', { id: 'delete-client' })
      const res = await fetch(`/api/admin/clients/${clientToDelete.id}`, {
        method: 'DELETE'
      })

      if (res.ok) {
        toast.success('Cliente eliminado correctamente', { id: 'delete-client' })
        setClientes(clientes.filter(c => c.id !== clientToDelete.id))
      } else {
        const data = await res.json()
        toast.error(data.error || 'Error al eliminar cliente', { id: 'delete-client' })
      }
    } catch (error) {
      toast.error('Error de conexión', { id: 'delete-client' })
    } finally {
      setClientToDelete(null)
    }
  }


  return (
    <DashboardLayout>
      <div className="bg-slate-50 min-h-screen p-6 space-y-6">
        {/* ?? Header */}
        <div className="flex items-center justify-between pb-4 border-b border-gray-200">
          <div className="flex items-center gap-2">
            <Users className="w-6 h-6 text-sky-600" />
            <h1 className="text-3xl font-bold text-gray-800">{t('title')}</h1>
          </div>
          {/* Only show button for admins */}
          {user && ['administrador', 'admin', 'super_admin'].includes(user.role.toLowerCase()) && (
            <div className="flex gap-2">
              <Link href="/dashboard/settings/system-messages">
                <Button variant="outline" className="text-slate-600 border-slate-300 hover:bg-slate-100 flex items-center gap-2">
                  <MessageSquare className="w-4 h-4" />
                  {t('configureMessages')}
                </Button>
              </Link>
              <Link href="/dashboard/clients/new">
                <Button className="bg-sky-500 hover:bg-sky-600 text-white flex items-center gap-2">
                  <Plus className="w-4 h-4" />
                  {t('newClientButton')}
                </Button>
              </Link>
            </div>
          )}
        </div>

        {/* ?? Metrics Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Total Clients Counter */}
          <div className="relative overflow-hidden rounded-2xl bg-white p-5 border border-slate-100 shadow-sm hover:shadow-md transition-all group">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('totalClients')}</p>
                <div className="flex items-baseline gap-2">
                  <h2 className="text-3xl font-black text-slate-800 tracking-tight">
                    {clientes.length}
                  </h2>
                  <span className="text-xs font-medium text-emerald-500 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100">
                    {t('active')}
                  </span>
                </div>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl group-hover:bg-emerald-50 group-hover:text-emerald-600 transition-colors text-slate-400">
                <Users className="w-6 h-6" />
              </div>
            </div>
            <div className="absolute bottom-0 left-0 w-full h-1 bg-gradient-to-r from-emerald-400 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
          </div>

          {/* Total Monthly Amount */}
          <div className="relative overflow-hidden rounded-2xl bg-white p-5 border border-slate-100 shadow-sm hover:shadow-md transition-all group">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('totalMonthlyAmount')}</p>
                <div className="flex items-baseline gap-2">
                  <h2 className="text-3xl font-black text-slate-800 tracking-tight">
                    {user && ['administrador', 'admin', 'super_admin'].includes(user.role?.toLowerCase() || '')
                      ? formatCurrency(clientes.reduce((acc, c) => acc + (c.monto_mensual || 0), 0))
                      : '****'}
                  </h2>
                </div>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl group-hover:bg-blue-50 group-hover:text-blue-600 transition-colors text-slate-400">
                <DollarSign className="w-6 h-6" />
              </div>
            </div>
            <div className="absolute bottom-0 left-0 w-full h-1 bg-gradient-to-r from-blue-400 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
          </div>
        </div>

        {/* ?? Tabla de clientes */}
        <Card className="p-4 shadow-sm bg-white rounded-2xl border-none">
          <DataTable
            columns={columnas}
            data={clientes}
            searchPlaceholder={t('searchPlaceholder')}
            loading={loading}
            className="shadow-none border-0"
            onRowClick={(row: Cliente) => router.push(`/dashboard/clients/${row.id}`)}
          />
        </Card>

        {/* ?? Modal de Confirmación para eliminar */}
        <AlertDialog open={!!clientToDelete} onOpenChange={(open) => !open && setClientToDelete(null)}>
          <AlertDialogContent className="rounded-[2rem] border-red-100">
            <AlertDialogHeader>
              <AlertDialogTitle className="text-2xl font-black text-slate-800 flex items-center gap-3">
                <AlertCircle className="w-6 h-6 text-red-500" />
                ¿ESTÁS SEGURO?
              </AlertDialogTitle>
              <AlertDialogDescription className="text-slate-500 font-medium py-4">
                Esta acción eliminará de forma permanente al cliente <span className="font-bold text-red-600">"{clientToDelete?.name}"</span>,
                así como todos sus tickets, la empresa asociada y todos los usuarios vinculados.
                <br /><br />
                <span className="text-red-500 font-bold uppercase text-[10px] tracking-widest">Esta acción no se puede deshacer.</span>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="gap-3">
              <AlertDialogCancel className="rounded-xl font-bold uppercase text-[10px] tracking-widest border-slate-200">
                Cancelar
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDeleteClient}
                className="bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold uppercase text-[10px] tracking-widest"
              >
                Eliminar para siempre
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* ?? Modal de Contacto Administrativo (para clientes) */}
        <AlertDialog open={!!clientToDeactivate} onOpenChange={(open) => !open && setClientToDeactivate(null)}>
          <AlertDialogContent className="rounded-[2rem] border-blue-100 max-w-md">
            <AlertDialogHeader>
              <AlertDialogTitle className="text-2xl font-black text-slate-800 flex items-center gap-3">
                <AlertCircle className="w-6 h-6 text-blue-500" />
                {deactivationMessage?.title || 'Contacta al Área Administrativa'}
              </AlertDialogTitle>
              <AlertDialogDescription className="text-slate-600 font-medium py-4 space-y-4">
                <p className="leading-relaxed">
                  {deactivationMessage?.message || 'Para desactivar o reactivar tu cuenta, por favor contacta con nuestro equipo administrativo.'}
                </p>

                {/* Información de Contacto */}
                <div className="space-y-4 pt-2">
                  {deactivationMessage?.show_whatsapp && deactivationMessage?.contact_whatsapp && (
                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider pl-1">WhatsApp Soporte</Label>
                      <div className="flex items-center gap-2 p-3 bg-slate-50 border border-slate-200 rounded-xl group hover:border-blue-200 transition-colors">
                        <Phone className="w-4 h-4 text-slate-400" />
                        <input
                          readOnly
                          value={deactivationMessage.contact_whatsapp}
                          className="flex-1 bg-transparent text-sm font-bold text-slate-700 outline-none"
                        />
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg"
                          onClick={() => {
                            navigator.clipboard.writeText(deactivationMessage.contact_whatsapp)
                            toast.success('Número copiado')
                          }}
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  )}

                  {deactivationMessage?.show_email && deactivationMessage?.contact_email && (
                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider pl-1">Email Soporte</Label>
                      <div className="flex items-center gap-2 p-3 bg-slate-50 border border-slate-200 rounded-xl group hover:border-blue-200 transition-colors">
                        <Mail className="w-4 h-4 text-slate-400" />
                        <input
                          readOnly
                          value={deactivationMessage.contact_email}
                          className="flex-1 bg-transparent text-sm font-bold text-slate-700 outline-none"
                        />
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg"
                          onClick={() => {
                            navigator.clipboard.writeText(deactivationMessage.contact_email)
                            toast.success('Email copiado')
                          }}
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="gap-3">
              <AlertDialogCancel className="rounded-xl font-bold uppercase text-[10px] tracking-widest border-slate-200 w-full">
                Entendido
              </AlertDialogCancel>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </DashboardLayout>
  )
}
