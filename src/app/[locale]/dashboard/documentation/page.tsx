'use client'

import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  Building2,
  ChevronRight,
  Download,
  ExternalLink,
  Eye,
  File,
  FileImage,
  FileText,
  FileVideo,
  Folder,
  Grid,
  Home,
  List,
  RefreshCw,
  Search,
} from 'lucide-react'
import DashboardLayout from '@/components/DashboardLayout'

interface SharePointItem {
  id: string
  name: string
  webUrl: string
  createdDateTime: string
  lastModifiedDateTime: string
  size?: number
  isFolder: boolean
  mimeType?: string
  downloadUrl?: string
  previewUrl?: string
  childCount?: number
}

interface BreadcrumbItem {
  id: string
  name: string
}

interface ClientOption {
  id: string
  name: string
}

function hasDocumentationAccess(permission?: string) {
  return permission === 'VER' || permission === 'EDITAR_LIMITADO' || permission === 'EDITAR_TOTAL'
}

function hasExplicitMenuConfig(permissionMap?: Record<string, string>) {
  return !!permissionMap && Object.keys(permissionMap).length > 0
}

export default function DocumentationPage() {
  const [items, setItems] = useState<SharePointItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [configured, setConfigured] = useState(true)
  const [folderName, setFolderName] = useState('')
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null)
  const [rootFolderId, setRootFolderId] = useState<string | null>(null)
  const [breadcrumbs, setBreadcrumbs] = useState<BreadcrumbItem[]>([])
  const [folderCount, setFolderCount] = useState(0)
  const [fileCount, setFileCount] = useState(0)
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedItem, setSelectedItem] = useState<SharePointItem | null>(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [canSelectClient, setCanSelectClient] = useState(false)
  const [clients, setClients] = useState<ClientOption[]>([])
  const [selectedClientId, setSelectedClientId] = useState('')
  const [clientsLoading, setClientsLoading] = useState(true)
  const previewItemIdRef = useRef<string | null>(null)

  useEffect(() => {
    let active = true

    async function loadContext() {
      try {
        const resMe = await fetch('/api/auth/me')
        const dataMe = await resMe.json()
        const role = String(dataMe?.user?.role || '').toLowerCase()
        const permissionMap = dataMe?.user?.dashboardMenuPermissions || {}
        const documentationPermission = permissionMap.documentation
        const isInternalUser = ['administrador', 'admin', 'super_admin', 'agency_admin', 'company_admin', 'agente', 'agent'].includes(role)
        const allowClientSelection =
          isInternalUser &&
          (!hasExplicitMenuConfig(permissionMap) ||
            hasDocumentationAccess(documentationPermission) ||
            role === 'administrador' ||
            role === 'admin' ||
            role === 'super_admin')

        if (!active) return
        setCanSelectClient(allowClientSelection)

        if (!allowClientSelection) {
          setClientsLoading(false)
          return
        }

        const resClients = await fetch('/api/admin/clients')
        const dataClients = await resClients.json()
        const mapped = (dataClients?.clients || []).map((client: any) => ({
          id: client.id,
          name: client.company_name || client.name || client.id,
        }))

        if (!active) return
        setClients(mapped)
        setSelectedClientId('')
      } catch {
        if (!active) return
        setError('No fue posible cargar la lista de clientes')
      } finally {
        if (active) setClientsLoading(false)
      }
    }

    loadContext()
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (clientsLoading) return
    if (canSelectClient && !selectedClientId) {
      setItems([])
      setFolderName('')
      setFolderCount(0)
      setFileCount(0)
      setError(null)
      setLoading(false)
      return
    }
    fetchFiles(currentFolderId || undefined)
  }, [currentFolderId, selectedClientId, canSelectClient, clientsLoading])

  useEffect(() => {
    setCurrentFolderId(null)
    setRootFolderId(null)
    setBreadcrumbs([])
    setSelectedItem(null)
    previewItemIdRef.current = null
  }, [selectedClientId])

  async function fetchFiles(folderId?: string) {
    if (canSelectClient && !selectedClientId) {
      setItems([])
      setFolderName('')
      setFolderCount(0)
      setFileCount(0)
      setError(null)
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)

    try {
      const params = new URLSearchParams()
      if (folderId) params.set('folderId', folderId)
      if (canSelectClient && selectedClientId) params.set('client_id', selectedClientId)

      const url = params.toString() ? `/api/documentation?${params.toString()}` : '/api/documentation'
      const res = await fetch(url)
      const data = await res.json()

      if (!res.ok) {
        if (data.configured === false) {
          setConfigured(false)
        } else {
          setError(data.error || 'No fue posible cargar los archivos')
        }
        return
      }

      setItems(data.items || [])
      setFolderName(data.targetLabel || data.folderName)
      setFolderCount(data.counts?.folders || 0)
      setFileCount(data.counts?.files || 0)
      setRootFolderId(data.rootFolderId)
      setConfigured(true)

      if (data.isRoot) {
        setBreadcrumbs([{ id: data.rootFolderId, name: data.targetLabel || data.folderName }])
      }
    } catch {
      setError('No fue posible conectar con el servidor')
    } finally {
      setLoading(false)
    }
  }

  function navigateToFolder(folder: SharePointItem) {
    const existingIndex = breadcrumbs.findIndex((crumb) => crumb.id === folder.id)
    if (existingIndex >= 0) {
      navigateToBreadcrumb(existingIndex)
      return
    }

    setCurrentFolderId(folder.id)
    setBreadcrumbs((prev) => [...prev, { id: folder.id, name: folder.name }])
  }

  function navigateToBreadcrumb(index: number) {
    const crumb = breadcrumbs[index]
    setCurrentFolderId(index === 0 ? null : crumb.id)
    setBreadcrumbs((prev) => prev.slice(0, index + 1))
  }

  async function handleDownload(item: SharePointItem) {
    if (item.downloadUrl) {
      window.open(item.downloadUrl, '_blank')
      return
    }

    try {
      const res = await fetch(`/api/documentation/${item.id}`)
      const data = await res.json()
      if (data.item?.downloadUrl) {
        window.open(data.item.downloadUrl, '_blank')
      }
    } catch (err) {
      console.error('Failed to get download URL:', err)
    }
  }

  async function handlePreview(item: SharePointItem) {
    previewItemIdRef.current = item.id
    setSelectedItem(item)
    setPreviewLoading(true)

    try {
      const res = await fetch(`/api/documentation/${item.id}`)
      const data = await res.json()
      if (data.item && previewItemIdRef.current === item.id) {
        setSelectedItem(data.item)
      }
    } catch (err) {
      console.error('Failed to get preview:', err)
    } finally {
      setPreviewLoading(false)
    }
  }

  function closePreview() {
    previewItemIdRef.current = null
    setSelectedItem(null)
  }

  function getFileIcon(item: SharePointItem) {
    if (item.isFolder) return <Folder className="h-10 w-10 text-slate-500" />

    const mime = item.mimeType || ''
    const name = item.name.toLowerCase()

    if (name.endsWith('.ai')) return <FileText className="h-10 w-10 text-slate-600" />
    if (name.endsWith('.psd')) return <FileImage className="h-10 w-10 text-slate-600" />
    if (name.endsWith('.txt')) return <FileText className="h-10 w-10 text-slate-500" />
    if (mime.startsWith('image/') || /\.(jpg|jpeg|png|gif|svg|webp|bmp|tiff|ico)$/.test(name)) return <FileImage className="h-10 w-10 text-slate-600" />
    if (mime.startsWith('video/') || /\.(mp4|avi|mov|webm|mkv|wmv|flv)$/.test(name)) return <FileVideo className="h-10 w-10 text-slate-600" />
    if (mime.startsWith('audio/') || /\.(mp3|wav|flac|aac|ogg|wma)$/.test(name)) return <File className="h-10 w-10 text-slate-600" />
    if (mime.includes('pdf') || name.endsWith('.pdf')) return <FileText className="h-10 w-10 text-slate-600" />
    if (mime.includes('document') || mime.includes('word') || /\.(doc|docx)$/.test(name)) return <FileText className="h-10 w-10 text-slate-600" />
    if (mime.includes('spreadsheet') || mime.includes('excel') || /\.(xls|xlsx|csv)$/.test(name)) return <FileText className="h-10 w-10 text-slate-600" />
    if (mime.includes('presentation') || mime.includes('powerpoint') || /\.(ppt|pptx)$/.test(name)) return <FileText className="h-10 w-10 text-slate-600" />
    if (/\.(zip|rar|7z|tar|gz)$/.test(name)) return <File className="h-10 w-10 text-slate-600" />
    if (/\.(js|ts|jsx|tsx|html|css|json|xml|py|java|php)$/.test(name)) return <FileText className="h-10 w-10 text-slate-600" />

    return <File className="h-10 w-10 text-slate-500" />
  }

  function isImageFile(item: SharePointItem) {
    const mime = item.mimeType || ''
    const name = item.name.toLowerCase()
    return mime.startsWith('image/') || /\.(jpg|jpeg|png|gif|svg|webp|bmp|tiff|ico)$/.test(name)
  }

  function isPdfFile(item: SharePointItem) {
    const mime = item.mimeType || ''
    const name = item.name.toLowerCase()
    return mime.includes('pdf') || name.endsWith('.pdf')
  }

  function formatSize(bytes?: number) {
    if (!bytes) return '-'
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  function formatDate(dateStr: string) {
    return new Date(dateStr).toLocaleDateString('es-CO', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
  }

  const filteredItems = items.filter((item) =>
    item.name.toLowerCase().includes(searchQuery.toLowerCase())
  )

  if (!configured) {
    return (
      <DashboardLayout>
        <div className="flex h-[60vh] items-center justify-center rounded-3xl border border-slate-200 bg-white">
          <div className="text-center">
            <Folder className="mx-auto mb-4 h-16 w-16 text-slate-300" />
            <h2 className="mb-2 text-xl font-semibold text-slate-700">Documentacion no configurada</h2>
            <p className="text-slate-500">
              Contacta al administrador para configurar la carpeta de documentos del cliente seleccionado.
            </p>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-7xl space-y-6">
        <section className="rounded-[28px] border border-slate-200 bg-white px-8 py-10 shadow-sm">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl space-y-4">
              <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.25em] text-slate-500">
                <Folder className="h-4 w-4" />
                Documentation Hub
              </div>
              <div className="space-y-3">
                <h1 className="text-4xl font-black tracking-tight text-slate-900 sm:text-5xl">Documentacion de clientes</h1>
                <p className="max-w-2xl text-sm leading-7 text-slate-500 sm:text-base">
                  Explora archivos, creativos y entregables desde una sola vista. Si eres usuario interno,
                  primero selecciona la empresa que quieres revisar.
                </p>
              </div>
            </div>
            <div className="grid min-w-[220px] grid-cols-2 gap-3 text-sm">
              <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
                <p className="text-[11px] uppercase tracking-[0.2em] text-slate-400">Carpetas</p>
                <p className="mt-2 text-2xl font-bold text-slate-900">{folderCount}</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
                <p className="text-[11px] uppercase tracking-[0.2em] text-slate-400">Archivos</p>
                <p className="mt-2 text-2xl font-bold text-slate-900">{fileCount}</p>
              </div>
            </div>
          </div>
        </section>

        <section className="grid gap-4 lg:grid-cols-[minmax(280px,360px),1fr]">
          {canSelectClient && (
            <div className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-600">
                  <Building2 className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-400">Empresa</p>
                  <h2 className="text-lg font-bold text-slate-900">Selector de cliente</h2>
                </div>
              </div>

              <select
                value={selectedClientId}
                onChange={(e) => setSelectedClientId(e.target.value)}
                disabled={clientsLoading || clients.length === 0}
                className="h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-800 outline-none transition focus:border-slate-400"
              >
                <option value="">Selecciona un cliente</option>
                {clients.map((client) => (
                  <option key={client.id} value={client.id}>
                    {client.name}
                  </option>
                ))}
              </select>

              <div className="mt-4 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-500">
                {folderName ? (
                  <span>
                    Viendo documentacion de <span className="font-semibold text-slate-800">{folderName}</span>
                  </span>
                ) : (
                  <span>Selecciona un cliente para cargar su carpeta documental.</span>
                )}
              </div>
            </div>
          )}

          <div className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative w-full max-w-xl">
                <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Buscar archivos, carpetas o extensiones..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-12 w-full rounded-2xl border border-slate-200 bg-white pl-11 pr-4 text-sm text-slate-800 outline-none transition focus:border-slate-400"
                />
              </div>

              <div className="flex items-center gap-2 self-end lg:self-auto">
                <button
                  onClick={() => fetchFiles(currentFolderId || undefined)}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50"
                  title="Refrescar"
                >
                  <RefreshCw className={`h-5 w-5 ${loading ? 'animate-spin' : ''}`} />
                </button>
                <div className="flex overflow-hidden rounded-2xl border border-slate-200 bg-white p-1">
                  <button
                    onClick={() => setViewMode('grid')}
                    className={`inline-flex h-9 w-10 items-center justify-center rounded-xl transition ${viewMode === 'grid' ? 'border border-slate-200 bg-white text-slate-900' : 'text-slate-500 hover:text-slate-800'}`}
                  >
                    <Grid className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => setViewMode('list')}
                    className={`inline-flex h-9 w-10 items-center justify-center rounded-xl transition ${viewMode === 'list' ? 'border border-slate-200 bg-white text-slate-900' : 'text-slate-500 hover:text-slate-800'}`}
                  >
                    <List className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
              {breadcrumbs.length > 1 && (
                <button
                  onClick={() => navigateToBreadcrumb(breadcrumbs.length - 2)}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 font-medium text-slate-700 transition hover:bg-slate-50"
                  title="Volver atras"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Volver</span>
                </button>
              )}

              <button
                onClick={() => {
                  setCurrentFolderId(null)
                  setBreadcrumbs([])
                  fetchFiles()
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-600 transition hover:bg-slate-50"
              >
                <Home className="h-4 w-4" />
              </button>

              {breadcrumbs.map((crumb, index) => (
                <div key={`${crumb.id}-${index}`} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-600">
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                  <button
                    onClick={() => navigateToBreadcrumb(index)}
                    className={`${index === breadcrumbs.length - 1 ? 'font-semibold text-slate-900' : 'hover:text-slate-900'}`}
                  >
                    {crumb.name}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>

        {error && (
          <div className="rounded-[22px] border border-slate-200 bg-white px-5 py-4 text-sm text-slate-700 shadow-sm">
            {error}
          </div>
        )}

        {!loading && canSelectClient && !selectedClientId && !error && (
          <div className="rounded-[28px] border border-slate-200 bg-white px-8 py-16 text-center shadow-sm">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-[24px] border border-slate-200 bg-white text-slate-500">
              <Building2 className="h-9 w-9" />
            </div>
            <h3 className="mt-6 text-2xl font-bold text-slate-900">Elige una empresa para comenzar</h3>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-slate-500">
              Esta vista centraliza los documentos de todos los clientes. Selecciona una empresa desde el panel superior
              y cargaremos su carpeta documental.
            </p>
          </div>
        )}

        {loading && (
          <div className="rounded-[28px] border border-slate-200 bg-white px-8 py-16 shadow-sm">
            <div className="flex flex-col items-center justify-center">
              <RefreshCw className="mb-4 h-9 w-9 animate-spin text-slate-400" />
              <p className="text-sm text-slate-500">Cargando archivos...</p>
            </div>
          </div>
        )}

        {!loading && !error && filteredItems.length === 0 && (!canSelectClient || !!selectedClientId) && (
          <div className="rounded-[28px] border border-slate-200 bg-white px-8 py-16 shadow-sm">
            <div className="flex flex-col items-center justify-center text-center">
              <Folder className="mb-4 h-14 w-14 text-slate-300" />
              <p className="text-base font-semibold text-slate-800">
                {searchQuery ? 'No se encontraron archivos' : 'Esta carpeta esta vacia'}
              </p>
              <p className="mt-2 text-sm text-slate-500">
                {searchQuery ? 'Prueba con otro termino o limpia el filtro.' : 'No hay elementos disponibles en esta ubicacion.'}
              </p>
            </div>
          </div>
        )}

        {!loading && !error && filteredItems.length > 0 && viewMode === 'grid' && (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {filteredItems.map((item) => (
              <div
                key={item.id}
                onClick={() => (item.isFolder ? navigateToFolder(item) : handlePreview(item))}
                className="group cursor-pointer rounded-[22px] border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="flex flex-col items-center">
                  <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-200 bg-white">
                    {getFileIcon(item)}
                  </div>
                  <p className="mb-1 line-clamp-2 text-center text-sm font-semibold text-slate-900">{item.name}</p>
                  <p className="text-xs text-slate-400">
                    {item.isFolder ? `${item.childCount || 0} items` : formatSize(item.size)}
                  </p>
                </div>
                {!item.isFolder && (
                  <div className="mt-4 flex justify-center gap-2 opacity-0 transition group-hover:opacity-100">
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        handleDownload(item)
                      }}
                      className="rounded-xl p-2 text-slate-600 transition hover:bg-slate-100"
                      title="Descargar"
                    >
                      <Download className="h-4 w-4" />
                    </button>
                    <a
                      href={item.webUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="rounded-xl p-2 text-slate-600 transition hover:bg-slate-100"
                      title="Abrir en SharePoint"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {!loading && !error && filteredItems.length > 0 && viewMode === 'list' && (
          <div className="overflow-hidden rounded-[24px] border border-slate-200 bg-white shadow-sm">
            <table className="w-full">
              <thead className="border-b border-slate-200 bg-white">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Nombre</th>
                  <th className="hidden px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 sm:table-cell">Modificado</th>
                  <th className="hidden px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 sm:table-cell">Tamano</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredItems.map((item) => (
                  <tr
                    key={item.id}
                    className="cursor-pointer transition hover:bg-slate-50"
                    onClick={() => (item.isFolder ? navigateToFolder(item) : handlePreview(item))}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {getFileIcon(item)}
                        <span className="font-medium text-slate-900">{item.name}</span>
                      </div>
                    </td>
                    <td className="hidden px-4 py-3 text-sm text-slate-500 sm:table-cell">
                      {formatDate(item.lastModifiedDateTime)}
                    </td>
                    <td className="hidden px-4 py-3 text-sm text-slate-500 sm:table-cell">
                      {item.isFolder ? `${item.childCount || 0} items` : formatSize(item.size)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        {!item.isFolder && (
                          <>
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                handlePreview(item)
                              }}
                              className="rounded-xl p-2 text-slate-600 transition hover:bg-slate-100"
                              title="Vista previa"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                handleDownload(item)
                              }}
                              className="rounded-xl p-2 text-slate-600 transition hover:bg-slate-100"
                              title="Descargar"
                            >
                              <Download className="h-4 w-4" />
                            </button>
                          </>
                        )}
                        <a
                          href={item.webUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="rounded-xl p-2 text-slate-600 transition hover:bg-slate-100"
                          title="Abrir en SharePoint"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {selectedItem && !selectedItem.isFolder && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) {
                e.stopPropagation()
                closePreview()
              }
            }}
          >
            <div
              className="flex h-[90vh] w-full max-w-[95vw] flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
              onMouseDown={(e) => e.stopPropagation()}
            >
              <div className="z-10 flex shrink-0 items-center justify-between border-b border-slate-200 bg-white p-4">
                <div className="flex items-center gap-3">
                  {getFileIcon(selectedItem)}
                  <div>
                    <h3 className="font-semibold text-slate-900">{selectedItem.name}</h3>
                    <p className="text-sm text-slate-500">
                      {formatSize(selectedItem.size)} • {formatDate(selectedItem.lastModifiedDateTime)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      handleDownload(selectedItem)
                    }}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                  >
                    <Download className="h-4 w-4" />
                    Descargar
                  </button>
                  <a
                    href={selectedItem.webUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                  >
                    <ExternalLink className="h-4 w-4" />
                    Ver en SharePoint
                  </a>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      closePreview()
                    }}
                    className="ml-2 rounded-full p-2 text-slate-500 transition-colors hover:bg-slate-100"
                  >
                    <span className="text-2xl leading-none">×</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-1 items-center justify-center overflow-auto bg-white p-4">
                {isImageFile(selectedItem) && selectedItem.downloadUrl && (
                  <img
                    src={selectedItem.downloadUrl}
                    alt={selectedItem.name}
                    className="max-h-full max-w-full rounded-lg object-contain shadow-sm"
                    onError={(e) => {
                      ;(e.target as HTMLImageElement).style.display = 'none'
                    }}
                  />
                )}

                {isPdfFile(selectedItem) && !previewLoading && (
                  <iframe
                    src={selectedItem.previewUrl || `/api/documentation/content/${selectedItem.id}#toolbar=0`}
                    className="h-full w-full rounded-lg border border-slate-200 bg-white"
                    title={selectedItem.name}
                  />
                )}

                {(isImageFile(selectedItem) || isPdfFile(selectedItem)) && previewLoading && (
                  <div className="absolute inset-0 z-20 flex items-center justify-center bg-white/50">
                    <RefreshCw className="h-10 w-10 animate-spin text-slate-400" />
                  </div>
                )}

                {!isImageFile(selectedItem) && !isPdfFile(selectedItem) && (
                  <div className="text-center text-slate-500">
                    <File className="mx-auto mb-4 h-24 w-24 text-slate-300" />
                    <p className="text-lg">Vista previa no disponible para este tipo de archivo</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
