'use client'

import React, { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { DataTable } from '@/components/DataTable'
import DashboardLayout from '@/components/DashboardLayout'
import { Users, Shield, Plus, Edit, Trash2, Building2, Link as LinkIcon, Power, CheckCircle, XCircle, Clock, Calendar, Eye, Send } from 'lucide-react'
import { toast } from 'react-hot-toast'
import { ColumnDef } from '@tanstack/react-table'
import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'

interface Usuario {
  id: string
  name: string
  email: string
  phone: string
  role: 'administrador' | 'agente' | 'cliente'
  company: string
  status: 'activo' | 'inactivo'
  lastLogin: string | null
  hasEntered?: boolean
  createdAt: string
  roles?: { id: string, name: string, type: 'system' | 'internal' }[]
}

interface Company {
  id: string
  name: string
  ga4_property_id?: string
  gsc_domain?: string
  google_ads_id?: string
  meta_ad_account_id?: string
}

type AdminMenuPermission = 'NONE' | 'VER' | 'EDITAR_LIMITADO' | 'EDITAR_TOTAL'

const AdminPage: React.FC = () => {
  const t = useTranslations('adminPage')


  const [activeTab, setActiveTab] = useState<'users' | 'connections'>('users')
  const [usuarios, setUsuarios] = useState<Usuario[]>([])
  const [companias, setCompanias] = useState<{ id: string; name: string }[]>([])
  const [availableRoles, setAvailableRoles] = useState<{ id: string, name: string, type: 'system' | 'internal' }[]>([])
  const [loading, setLoading] = useState(true)

  // User Modals State
  const [mostrarModalCrear, setMostrarModalCrear] = useState(false)
  const [usuarioEditando, setUsuarioEditando] = useState<Usuario | null>(null)
  const [guardandoCambios, setGuardandoCambios] = useState(false)
  const [connectionStatus, setConnectionStatus] = useState<any>(null)
  const [userCompanyId, setUserCompanyId] = useState<string | null>(null)
  const [adminUsersPermission, setAdminUsersPermission] = useState<AdminMenuPermission>('NONE')
  const [isSystemAdmin, setIsSystemAdmin] = useState(false)

  // New User State
  const [nuevaCompania, setNuevaCompania] = useState('')
  const [nuevoUsuario, setNuevoUsuario] = useState({
    name: '',
    email: '',
    phone: '',
    role: 'agente' as Usuario['role'],
    company: '',
    roles: [] as string[] // role IDs
  })

  const eliminarUsuario = async (id: string) => {
    if (!confirm(t('messages.deleteConfirm'))) return

    try {
      const res = await fetch(`/api/admin/users/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      })

      const data = await res.json()

      if (res.ok) {
        toast.success(t('messages.deleteSuccess'))
        await cargarUsuarios()
      } else {
        toast.error(data?.error || t('messages.deleteError'))
      }
    } catch (error) {
      console.error('❌ Error eliminando usuario:', error)
      toast.error(t('messages.deleteError'))
    }
  }

  const formatLastLogin = (value?: string | null) => {
    if (!value) return 'No access yet'
    return new Intl.DateTimeFormat('es-CO', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(value))
  }

  const columnas: ColumnDef<Usuario>[] = [
    { accessorKey: 'name', header: t('table.name') },
    { accessorKey: 'email', header: t('table.email') },
    { accessorKey: 'company', header: t('table.company') },
    {
      accessorKey: 'role',
      header: t('table.role'), // This is the "Profile"
      cell: ({ row }) => {
        const roleMap: Record<string, string> = {
          administrador: 'administrator',
          agente: 'agent',
          cliente: 'client',
          usuario: 'client'
        }
        const roleKey = roleMap[row.original.role?.toLowerCase()] || 'client'
        return (
          <Badge className="bg-sky-100 text-sky-800 border-0 capitalize">
            {t(`roles.${roleKey}`)}
          </Badge>
        )
      },
    },
    {
      accessorKey: 'roles',
      header: 'Roles Asignados',
      cell: ({ row }) => {
        const internalRoles = (row.original.roles || []).filter(r => r.type === 'internal');
        return (
          <div className="flex flex-wrap gap-1">
            {internalRoles.length > 0 ? (
              internalRoles.map(r => (
                <Badge
                  key={r.id}
                  variant="outline"
                  className={cn(
                    "text-[9px] px-1 py-0 uppercase border-slate-200 font-bold bg-blue-50 text-blue-600 border-blue-100"
                  )}
                >
                  {r.name}
                </Badge>
              ))
            ) : (
              <span className="text-[10px] text-slate-300 italic">Sin roles</span>
            )}
          </div>
        );
      }
    },
    {
      accessorKey: 'status',
      header: t('table.status'),
      cell: ({ row }) => (
        <Badge
          className={`border-0 capitalize ${row.original.status === 'activo'
            ? 'bg-green-100 text-green-800'
            : 'bg-gray-100 text-gray-700'
            }`}
        >
          {t(`status.${row.original.status === 'activo' ? 'active' : 'inactive'}`)}
        </Badge>
      ),
    },
    {
      accessorKey: 'lastLogin',
      header: 'Ingreso al sistema',
      cell: ({ row }) => {
        const hasEntered = !!row.original.hasEntered
        return (
          <div className="flex min-w-[160px] flex-col">
            <span className={`inline-flex items-center gap-1.5 text-xs font-bold ${hasEntered ? 'text-emerald-600' : 'text-amber-600'}`}>
              {hasEntered ? <CheckCircle className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
              {hasEntered ? 'Ha ingresado' : 'No ha ingresado'}
            </span>
            <span className="mt-0.5 text-[10px] text-slate-400">
              {formatLastLogin(row.original.lastLogin)}
            </span>
          </div>
        )
      },
    },
    {
      accessorKey: 'acciones',
      header: t('table.actions'),
      cell: ({ row }) => (
        <div className="flex gap-2">
          {adminUsersPermission === 'EDITAR_TOTAL' ? (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={async () => {
                  try {
                    toast.loading('Enviando acceso...', { id: `resend-${row.original.id}` })
                    const res = await fetch(`/api/admin/users/${row.original.id}/resend-invitation`, {
                      method: 'POST',
                      credentials: 'include',
                    })
                    const data = await res.json()
                    if (!res.ok) throw new Error(data?.error || 'No se pudo reenviar el acceso')
                    toast.success(data?.message || 'Acceso reenviado correctamente', { id: `resend-${row.original.id}` })
                    await cargarUsuarios()
                  } catch (error: unknown) {
                    toast.error(error instanceof Error ? error.message : 'No se pudo reenviar el acceso', { id: `resend-${row.original.id}` })
                  }
                }}
                className="text-sky-600 hover:text-sky-800"
                title={row.original.hasEntered ? 'Reenviar acceso de recuperación' : 'Reenviar acceso inicial'}
              >
                <Send className="w-4 h-4" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setUsuarioEditando(row.original)}
                className="text-sky-600 hover:text-sky-800"
                title="Editar usuario"
              >
                <Edit className="w-4 h-4" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => eliminarUsuario(row.original.id)}
                className="text-red-500 hover:text-red-700"
                title="Eliminar usuario"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </>
          ) : (
            <span className="text-slate-400" title="Solo lectura">
              <Eye className="w-4 h-4" />
            </span>
          )}
        </div>
      ),
    },
  ]

  const cargarUsuarios = async () => {
    try {
      setLoading(true)
      const res = await fetch('/api/admin/users')
      const data = await res.json()
      if (res.ok) setUsuarios(data.users || [])
      else toast.error(data.error || t('messages.loadError'))
    } catch {
      toast.error(t('messages.loadError'))
    } finally {
      setLoading(false)
    }
  }

  const cargarCompanias = async () => {
    try {
      const res = await fetch('/api/admin/companies')
      const data = await res.json()
      if (res.ok) setCompanias(data.companies || [])
    } catch {
      // Silent error if just for dropdown
    }
  }

  const cargarConnections = async () => {
    try {
      setLoading(true)
      const res = await fetch('/api/admin/connections')
      const data = await res.json()
      if (res.ok) setConnectionStatus(data)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  const cargarRoles = async () => {
    try {
      const res = await fetch('/api/admin/roles')
      const data = await res.json()
      if (data.success) {
        // Filter to only show internal roles (component roles) as requested
        setAvailableRoles(data.roles?.filter((r: any) => r.type === 'internal') || [])
      }
    } catch {
      console.error("Error al cargar roles")
    }
  }

  useEffect(() => {
    cargarUsuarios()
    cargarCompanias()
    cargarRoles()
    cargarConnections()
    // Fetch user's company ID for OAuth flows
    fetch('/api/user/profile')
      .then(res => res.json())
      .then(data => {
        if (data.company?.id) setUserCompanyId(data.company.id)
      })
      .catch(() => { })

    fetch('/api/auth/me')
      .then(res => res.json())
      .then(data => {
        const roleRaw = String(data?.user?.role || data?.role || '').toLowerCase()
        const isAdminRole = ['administrador', 'admin', 'super_admin', 'agency_admin', 'company_admin'].includes(roleRaw)
        setIsSystemAdmin(isAdminRole)
        if (isAdminRole) {
          setAdminUsersPermission('EDITAR_TOTAL')
          return
        }
        const perms = data?.user?.dashboardMenuPermissions || {}
        const p = perms.user_mgmt || perms.module_admin || 'NONE'
        setAdminUsersPermission(p)
      })
      .catch(() => { })
  }, [])

  const canViewAdminUsers =
    isSystemAdmin ||
    adminUsersPermission === 'VER' ||
    adminUsersPermission === 'EDITAR_LIMITADO' ||
    adminUsersPermission === 'EDITAR_TOTAL'
  const canEditAdminUsers = isSystemAdmin || adminUsersPermission === 'EDITAR_TOTAL'

  const crearUsuario = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!nuevoUsuario.name || !nuevoUsuario.email) {
      toast.error(t('messages.createFieldsRequired'))
      return
    }
    const companyToSend = nuevoUsuario.company === '__new__' ? nuevaCompania : nuevoUsuario.company
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...nuevoUsuario, company: companyToSend }),
      })
      const data = await res.json()
      if (res.ok) {
        toast.success(t('messages.createSuccess'))
        setMostrarModalCrear(false)
        setNuevoUsuario({ name: '', email: '', phone: '', role: 'agente', company: '', roles: [] })
        setNuevaCompania('')
        cargarUsuarios()
        cargarCompanias()
      } else toast.error(data.error || t('messages.createError'))
    } catch {
      toast.error(t('messages.createError'))
    }
  }

  const actualizarUsuario = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!usuarioEditando) return
    try {
      setGuardandoCambios(true)
      const res = await fetch(`/api/admin/users/${usuarioEditando.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(usuarioEditando),
      })
      const data = await res.json()
      if (res.ok) {
        toast.success(t('messages.updateSuccess'))
        setUsuarioEditando(null)
        cargarUsuarios()
      } else toast.error(data.error || t('messages.updateError'))
    } catch {
      toast.error(t('messages.saveError'))
    } finally {
      setGuardandoCambios(false)
    }
  }

  return (
    <DashboardLayout>
      <div className="space-y-6 bg-gray-50 min-h-screen p-6 rounded-lg font-sans">
        <div className="flex items-center justify-between pb-4 border-b border-gray-200">
          <div>
            <h1 className="text-3xl font-black text-slate-800 tracking-tight">{t('title')}</h1>
            <p className="text-slate-500 font-bold uppercase text-[10px] tracking-[0.2em] mt-1">
              Configuración de Usuarios y Permisos
            </p>
          </div>
          <Badge className="bg-red-50 text-red-700 border border-red-200 flex items-center gap-1">
            <Shield className="w-3 h-3" /> {t('adminAccess')}
          </Badge>
        </div>

        {/* Tabs */}
        <div className="flex gap-4 border-b border-gray-200">
          <button
            onClick={() => setActiveTab('users')}
            className={cn(
              "pb-2 px-1 text-sm font-medium transition-colors border-b-2 flex items-center gap-2",
              activeTab === 'users'
                ? "border-sky-500 text-sky-600"
                : "border-transparent text-gray-500 hover:text-gray-700"
            )}
          >
            <Users className="w-4 h-4" />
            {t('userManagement.title')}
          </button>
          <button
            onClick={() => setActiveTab('connections')}
            className={cn(
              "pb-2 px-1 text-sm font-medium transition-colors border-b-2 flex items-center gap-2",
              activeTab === 'connections'
                ? "border-sky-500 text-sky-600"
                : "border-transparent text-gray-500 hover:text-gray-700"
            )}
          >
            <LinkIcon className="w-4 h-4" />
            {t('connections.title')}
          </button>
        </div>

        {/* Content */}
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-2xl font-bold text-slate-800 tracking-tight">{t('userManagement.title')}</h2>
              <p className="text-slate-500 font-medium">{t('userManagement.subtitle')}</p>
            </div>
            <Button
              onClick={() => setMostrarModalCrear(true)}
              disabled={!canEditAdminUsers}
              className="bg-slate-900 hover:bg-slate-800 text-white rounded-2xl px-6 h-12 shadow-xl shadow-slate-200 transition-all font-bold"
            >
              <Plus className="w-4 h-4 mr-2" />
              {t('userManagement.createButton')}
            </Button>
          </div>

          {!canViewAdminUsers ? (
            <Card className="rounded-3xl border-slate-200 shadow-sm">
              <CardContent className="p-8">
                <h3 className="text-xl font-black text-slate-800">Sin acceso de lectura</h3>
                <p className="text-slate-500 mt-2">
                  Este perfil no tiene permiso para ver el submenú Usuarios de Administración.
                </p>
              </CardContent>
            </Card>
          ) : activeTab === 'users' ? (
            <DataTable
              columns={columnas}
              data={usuarios}
              searchPlaceholder={t('userManagement.searchPlaceholder')}
              loading={loading}
              className="shadow-sm bg-white rounded-[2rem] border border-slate-100 overflow-hidden"
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              {/* Google Integration Card */}
              <Card className="rounded-[2.5rem] border-slate-200 shadow-xl shadow-slate-200/50 overflow-hidden group hover:border-sky-200 transition-all">
                <CardHeader className="bg-gradient-to-br from-white to-slate-50 border-b border-slate-100 p-8">
                  <div className="flex justify-between items-start">
                    <div>
                      <CardTitle className="text-xl font-black text-slate-800 tracking-tight flex items-center gap-2">
                        Google Integration
                        {connectionStatus?.google?.connected ? (
                          <Badge className="bg-green-100 text-green-700 border-green-200"><CheckCircle className="w-3 h-3 mr-1" /> Connected</Badge>
                        ) : (
                          <Badge className="bg-slate-100 text-slate-500 border-slate-200"><XCircle className="w-3 h-3 mr-1" /> Not Configured</Badge>
                        )}
                      </CardTitle>
                      <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-2">Analytics & Search Console</p>
                    </div>
                    <div className="bg-white p-3 rounded-2xl shadow-sm ring-1 ring-slate-100">
                      <img src="/icons/google.svg" alt="Google" className="w-8 h-8" onError={(e) => e.currentTarget.style.display = 'none'} />
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-8 space-y-6">
                  <div className="space-y-4">
                    <div className="flex justify-between items-center py-2 border-b border-slate-50">
                      <span className="text-sm font-bold text-slate-500">Scope Permissions</span>
                      <span className="text-xs font-mono text-slate-400 bg-slate-50 px-2 py-1 rounded-md">
                        {connectionStatus?.google?.scope ? 'Full Access' : 'None'}
                      </span>
                    </div>
                    <div className="flex justify-between items-center py-2 border-b border-slate-50">
                      <span className="text-sm font-bold text-slate-500">Last Synced</span>
                      <span className="text-sm font-bold text-slate-700">
                        {connectionStatus?.google?.last_updated ? new Date(connectionStatus.google.last_updated).toLocaleDateString() : 'Never'}
                      </span>
                    </div>
                    <div className="flex justify-between items-center py-2 border-b border-slate-50">
                      <span className="text-sm font-bold text-slate-500">Token Status</span>
                      <span className="text-sm font-bold text-slate-700 flex items-center gap-2">
                        {connectionStatus?.google?.expires_at ? (
                          <>
                            <Clock className="w-4 h-4 text-sky-500" />
                            Active
                          </>
                        ) : 'Expired / Missing'}
                      </span>
                    </div>
                  </div>

                  <div className="pt-4">
                    <Button
                      onClick={() => window.location.href = `/api/auth/google/login?scope=analytics${userCompanyId ? `&companyId=${userCompanyId}` : ''}`}
                      className="w-full bg-slate-900 text-white font-black uppercase tracking-widest h-12 rounded-xl hover:bg-sky-600 transition-colors shadow-lg shadow-slate-200"
                    >
                      {connectionStatus?.google?.connected ? 'Reconnect Account' : 'Connect Google Account'}
                    </Button>
                    <p className="text-[10px] text-center text-slate-400 mt-3 font-medium">
                      Reconnecting will refresh all permission scopes.
                    </p>
                  </div>
                </CardContent>
              </Card>

              {/* Meta Integration Card */}
              <Card className="rounded-[2.5rem] border-slate-200 shadow-xl shadow-slate-200/50 overflow-hidden group hover:border-indigo-200 transition-all">
                <CardHeader className="bg-gradient-to-br from-white to-slate-50 border-b border-slate-100 p-8">
                  <div className="flex justify-between items-start">
                    <div>
                      <CardTitle className="text-xl font-black text-slate-800 tracking-tight flex items-center gap-2">
                        Meta Integration
                        {connectionStatus?.meta?.connected ? (
                          <Badge className="bg-green-100 text-green-700 border-green-200"><CheckCircle className="w-3 h-3 mr-1" /> Connected</Badge>
                        ) : (
                          <Badge className="bg-slate-100 text-slate-500 border-slate-200"><XCircle className="w-3 h-3 mr-1" /> Not Configured</Badge>
                        )}
                      </CardTitle>
                      <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-2">Facebook & Instagram Ads</p>
                    </div>
                    <div className="bg-white p-3 rounded-2xl shadow-sm ring-1 ring-slate-100">
                      <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center text-white font-bold">f</div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-8 space-y-6">
                  <div className="space-y-4">
                    <div className="flex justify-between items-center py-2 border-b border-slate-50">
                      <span className="text-sm font-bold text-slate-500">Configuration Type</span>
                      <span className="text-xs font-mono text-slate-400 bg-slate-50 px-2 py-1 rounded-md">
                        {process.env.NEXT_PUBLIC_META_System_User ? 'System User' : 'OAuth App'}
                      </span>
                    </div>
                    <div className="flex justify-between items-center py-2 border-b border-slate-50">
                      <span className="text-sm font-bold text-slate-500">Verified</span>
                      <span className="text-sm font-bold text-slate-700">
                        {connectionStatus?.meta?.last_updated ? new Date(connectionStatus.meta.last_updated).toLocaleDateString() : 'Never'}
                      </span>
                    </div>
                  </div>

                  <div className="pt-4">
                    <Button
                      disabled={true}
                      className="w-full bg-slate-100 text-slate-400 font-black uppercase tracking-widest h-12 rounded-xl cursor-not-allowed shadow-none"
                    >
                      Managed by System Admin
                    </Button>
                    <p className="text-[10px] text-center text-slate-400 mt-3 font-medium">
                      Meta integration is configured at the environment level.
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </div>

      {/* Modal Crear Usuario */}
      {mostrarModalCrear && (
        <div className="fixed inset-0 flex items-center justify-center bg-slate-900/60 backdrop-blur-md z-50 p-4">
          <Card className="w-full max-w-6xl bg-white shadow-3xl rounded-[2.5rem] border border-slate-100 overflow-hidden animate-in fade-in zoom-in duration-300 max-h-[90vh] flex flex-col">
            <CardHeader className="p-8 pb-4 border-b border-slate-50 flex flex-row items-center justify-between shrink-0">
              <div>
                <CardTitle className="text-slate-900 text-3xl font-black tracking-tighter uppercase italic">
                  {t('createModal.title')}
                </CardTitle>
                <p className="text-[10px] font-black text-sky-500 uppercase tracking-[0.2em] mt-1">Registrar Nuevo Perfil Operativo</p>
              </div>
              <div className="bg-sky-50 p-3 rounded-2xl">
                <Users className="w-6 h-6 text-sky-600" />
              </div>
            </CardHeader>
            <CardContent className="p-8 overflow-y-auto custom-scrollbar">
              <form onSubmit={crearUsuario} className="space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="space-y-1">
                    <Label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('createModal.name')}</Label>
                    <div className="relative group">
                      <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-sky-500 transition-colors">
                        <Users className="w-4 h-4" />
                      </div>
                      <Input
                        value={nuevoUsuario.name}
                        onChange={(e) => setNuevoUsuario({ ...nuevoUsuario, name: e.target.value })}
                        required
                        className="h-11 pl-10 rounded-xl border-slate-200 focus:border-sky-500 focus:ring-4 focus:ring-sky-50 transition-all font-bold placeholder:text-slate-300 text-sm"
                        placeholder={t('createModal.namePlaceholder')}
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('createModal.email')}</Label>
                    <div className="relative group">
                      <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-sky-500 transition-colors">
                        <Shield className="w-4 h-4" />
                      </div>
                      <Input
                        type="email"
                        value={nuevoUsuario.email}
                        onChange={(e) => setNuevoUsuario({ ...nuevoUsuario, email: e.target.value })}
                        required
                        className="h-11 pl-10 rounded-xl border-slate-200 focus:border-sky-500 focus:ring-4 focus:ring-sky-50 transition-all font-bold placeholder:text-slate-300 text-sm"
                        placeholder={t('createModal.emailPlaceholder')}
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Teléfono</Label>
                    <div className="relative group">
                      <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-sky-500 transition-colors">
                        <Plus className="w-4 h-4" />
                      </div>
                      <Input
                        value={nuevoUsuario.phone}
                        onChange={(e) => setNuevoUsuario({ ...nuevoUsuario, phone: e.target.value })}
                        className="h-11 pl-10 rounded-xl border-slate-200 focus:border-sky-500 focus:ring-4 focus:ring-sky-50 transition-all font-bold placeholder:text-slate-300 text-sm"
                        placeholder="+57..."
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Perfil (Acceso)</Label>
                    <select
                      value={nuevoUsuario.role}
                      onChange={(e) =>
                        setNuevoUsuario({ ...nuevoUsuario, role: e.target.value as Usuario['role'] })
                      }
                      className="w-full h-11 bg-slate-50 border border-slate-200 rounded-xl px-4 font-bold text-slate-700 focus:ring-4 focus:ring-sky-50 focus:border-sky-500 outline-none transition-all appearance-none cursor-pointer text-sm"
                    >
                      <option value="agente">{t('roles.agent')}</option>
                      <option value="administrador">{t('roles.administrator')}</option>
                      <option value="cliente">{t('roles.client')}</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <Label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('createModal.company')}</Label>
                    <select
                      value={nuevoUsuario.company}
                      onChange={(e) => setNuevoUsuario({ ...nuevoUsuario, company: e.target.value })}
                      className="w-full h-11 bg-slate-50 border border-slate-200 rounded-xl px-4 font-bold text-slate-700 focus:ring-4 focus:ring-sky-50 focus:border-sky-500 outline-none transition-all appearance-none cursor-pointer text-sm"
                    >
                      <option value="">{t('createModal.selectCompany')}</option>
                      {companias.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
                      <option value="__new__">{t('createModal.createNewCompany')}</option>
                    </select>
                  </div>

                  {nuevoUsuario.company === '__new__' && (
                    <div className="space-y-1 animate-in slide-in-from-top-2 duration-300">
                      <Label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('createModal.newCompanyName')}</Label>
                      <Input
                        value={nuevaCompania}
                        onChange={(e) => setNuevaCompania(e.target.value)}
                        placeholder={t('createModal.newCompanyPlaceholder')}
                        className="h-11 rounded-xl border-sky-200 bg-sky-50/20 font-bold text-sm"
                        required
                      />
                    </div>
                  )}
                </div>

                <div className="space-y-4 p-6 bg-slate-50 rounded-[2rem] border border-slate-100 shadow-inner">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-black text-slate-500 uppercase tracking-widest ml-1 flex items-center gap-2">
                      <Shield className="w-4 h-4 text-sky-500" /> Roles Asignados
                    </Label>
                    <div className="flex gap-4">
                      <button
                        type="button"
                        onClick={() => setNuevoUsuario({ ...nuevoUsuario, roles: availableRoles.map(r => r.id) })}
                        className="text-[10px] font-black text-sky-600 hover:text-sky-700 uppercase tracking-tighter"
                      >
                        Seleccionar Todos
                      </button>
                      <button
                        type="button"
                        onClick={() => setNuevoUsuario({ ...nuevoUsuario, roles: [] })}
                        className="text-[10px] font-black text-slate-400 hover:text-slate-500 uppercase tracking-tighter"
                      >
                        Limpiar
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2">
                    {availableRoles.map(role => (
                      <label key={role.id} className={`flex items-center gap-2 p-2 rounded-xl border transition-all group cursor-pointer ${nuevoUsuario.roles.includes(role.id) ? 'bg-white border-sky-400 shadow-sm ring-2 ring-sky-50' : 'bg-white/50 border-slate-200 hover:border-sky-200'}`}>
                        <input
                          type="checkbox"
                          checked={nuevoUsuario.roles.includes(role.id)}
                          onChange={(e) => {
                            const newRoles = e.target.checked
                              ? [...nuevoUsuario.roles, role.id]
                              : nuevoUsuario.roles.filter(id => id !== role.id)
                            setNuevoUsuario({ ...nuevoUsuario, roles: newRoles })
                          }}
                          className="w-3 h-3 rounded text-sky-600 focus:ring-sky-500 border-slate-300"
                        />
                        <span className={`text-[9px] font-bold uppercase transition-colors ${nuevoUsuario.roles.includes(role.id) ? 'text-sky-800' : 'text-slate-500 group-hover:text-sky-600'}`}>
                          {role.name}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-6 border-t border-slate-100 sticky bottom-0 bg-white pb-2">
                  <Button type="button" variant="ghost" onClick={() => setMostrarModalCrear(false)} className="rounded-xl h-11 px-6 font-black text-slate-400 hover:text-slate-600 hover:bg-slate-50 tracking-widest uppercase text-[10px] transition-all">
                    {t('createModal.cancel')}
                  </Button>
                  <Button type="submit" className="bg-slate-900 hover:bg-black text-white rounded-xl h-11 px-8 font-black uppercase tracking-[0.2em] shadow-lg shadow-slate-200 hover:scale-[1.02] active:scale-95 transition-all text-[10px]">
                    {t('createModal.create')}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Modal Editar Usuario */}
      {usuarioEditando && (
        <div className="fixed inset-0 flex items-center justify-center bg-slate-900/60 backdrop-blur-md z-50 p-4">
          <Card className="w-full max-w-6xl bg-white shadow-3xl rounded-[2.5rem] border border-slate-100 overflow-hidden animate-in fade-in zoom-in duration-300 max-h-[90vh] flex flex-col">
            <CardHeader className="p-8 pb-4 border-b border-slate-50 flex flex-row items-center justify-between shrink-0">
              <div>
                <CardTitle className="text-slate-900 text-3xl font-black tracking-tighter uppercase italic">{t('editModal.title')}</CardTitle>
                <p className="text-[10px] font-black text-indigo-500 uppercase tracking-[0.2em] mt-1">Actualizar Capacidades Operativas</p>
              </div>
              <div className="bg-indigo-50 p-3 rounded-2xl">
                <Edit className="w-6 h-6 text-indigo-600" />
              </div>
            </CardHeader>
            <CardContent className="p-8 overflow-y-auto custom-scrollbar">
              <form onSubmit={actualizarUsuario} className="space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="space-y-1">
                    <Label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('editModal.name')}</Label>
                    <div className="relative group">
                      <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-indigo-500 transition-colors">
                        <Users className="w-4 h-4" />
                      </div>
                      <Input
                        value={usuarioEditando.name}
                        onChange={(e) =>
                          setUsuarioEditando({ ...usuarioEditando, name: e.target.value })
                        }
                        className="h-11 pl-10 rounded-xl border-slate-200 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-50 transition-all font-bold text-sm"
                        required
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('editModal.email')}</Label>
                    <div className="relative group">
                      <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-indigo-500 transition-colors">
                        <Shield className="w-4 h-4" />
                      </div>
                      <Input
                        value={usuarioEditando.email}
                        onChange={(e) =>
                          setUsuarioEditando({ ...usuarioEditando, email: e.target.value })
                        }
                        className="h-11 pl-10 rounded-xl border-slate-200 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-50 transition-all font-bold text-sm"
                        required
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Teléfono</Label>
                    <div className="relative group">
                      <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-indigo-500 transition-colors">
                        <Plus className="w-4 h-4" />
                      </div>
                      <Input
                        value={usuarioEditando.phone || ''}
                        onChange={(e) => setUsuarioEditando({ ...usuarioEditando, phone: e.target.value })}
                        className="h-11 pl-10 rounded-xl border-slate-200 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-50 transition-all font-bold text-sm"
                        placeholder="+57..."
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Perfil (Acceso)</Label>
                    <select
                      value={usuarioEditando.role}
                      onChange={(e) =>
                        setUsuarioEditando({
                          ...usuarioEditando,
                          role: e.target.value as Usuario['role'],
                        })
                      }
                      className="w-full h-11 bg-slate-50 border border-slate-200 rounded-xl px-4 font-bold text-slate-700 focus:ring-4 focus:ring-indigo-50 focus:border-indigo-500 outline-none transition-all appearance-none cursor-pointer text-sm"
                    >
                      <option value="agente">{t('roles.agent')}</option>
                      <option value="administrador">{t('roles.administrator')}</option>
                      <option value="cliente">{t('roles.client')}</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <Label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('editModal.company')}</Label>
                    <select
                      value={usuarioEditando.company}
                      onChange={(e) =>
                        setUsuarioEditando({ ...usuarioEditando, company: e.target.value })
                      }
                      className="w-full h-11 bg-slate-50 border border-slate-200 rounded-xl px-4 font-bold text-slate-700 outline-none transition-all appearance-none cursor-pointer text-sm"
                    >
                      <option value="">{t('editModal.selectCompany')}</option>
                      {companias.map((c) => (
                        <option key={c.id} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('editModal.status')}</Label>
                    <select
                      value={usuarioEditando.status}
                      onChange={(e) =>
                        setUsuarioEditando({
                          ...usuarioEditando,
                          status: e.target.value as Usuario['status'],
                        })
                      }
                      className={`w-full h-11 border rounded-xl px-4 font-bold outline-none transition-all appearance-none cursor-pointer text-sm ${usuarioEditando.status === 'activo' ? 'bg-green-50 border-green-200 text-green-700' : 'bg-slate-50 border-slate-200 text-slate-500'}`}
                    >
                      <option value="activo">{t('status.active')}</option>
                      <option value="inactivo">{t('status.inactive')}</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-4 p-6 bg-slate-50 rounded-[2rem] border border-slate-100 shadow-inner">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-black text-slate-500 uppercase tracking-widest ml-1 flex items-center gap-2">
                      <Shield className="w-4 h-4 text-indigo-500" /> Roles Asignados
                    </Label>
                    <div className="flex gap-4">
                      <button
                        type="button"
                        onClick={() => setUsuarioEditando({ ...usuarioEditando, roles: availableRoles.filter(r => r.type === 'internal') })}
                        className="text-[10px] font-black text-indigo-600 hover:text-indigo-700 uppercase tracking-tighter"
                      >
                        Seleccionar Todos
                      </button>
                      <button
                        type="button"
                        onClick={() => setUsuarioEditando({ ...usuarioEditando, roles: [] })}
                        className="text-[10px] font-black text-slate-400 hover:text-slate-500 uppercase tracking-tighter"
                      >
                        Limpiar
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2">
                    {availableRoles.map(role => {
                      const isChecked = usuarioEditando.roles?.some(r => r.id === role.id) || false
                      return (
                        <label key={role.id} className={`flex items-center gap-2 p-2 rounded-xl border transition-all group cursor-pointer ${isChecked ? 'bg-white border-indigo-400 shadow-sm ring-2 ring-indigo-50' : 'bg-white/50 border-slate-200 hover:border-indigo-200'}`}>
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              const currentRoles = usuarioEditando.roles || []
                              const newRoles = e.target.checked
                                ? [...currentRoles, role]
                                : currentRoles.filter(r => r.id !== role.id)
                              setUsuarioEditando({ ...usuarioEditando, roles: newRoles })
                            }}
                            className="w-3 h-3 rounded text-indigo-600 focus:ring-indigo-500 border-slate-300"
                          />
                          <span className={`text-[9px] font-bold uppercase transition-colors ${isChecked ? 'text-indigo-800' : 'text-slate-500 group-hover:text-indigo-600'}`}>
                            {role.name}
                          </span>
                        </label>
                      )
                    })}
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-6 border-t border-slate-100 sticky bottom-0 bg-white pb-2">
                  <Button type="button" variant="ghost" onClick={() => setUsuarioEditando(null)} className="rounded-xl h-11 px-6 font-black text-slate-400 hover:text-slate-600 hover:bg-slate-50 tracking-widest uppercase text-[10px] transition-all">
                    {t('editModal.cancel')}
                  </Button>
                  <Button type="submit" className="bg-slate-900 hover:bg-black text-white rounded-xl h-11 px-8 font-black uppercase tracking-[0.2em] shadow-lg shadow-slate-200 hover:scale-[1.02] active:scale-95 transition-all text-[10px]" disabled={guardandoCambios}>
                    {guardandoCambios ? t('editModal.saving') : t('editModal.save')}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </DashboardLayout>
  )
}

export default AdminPage
