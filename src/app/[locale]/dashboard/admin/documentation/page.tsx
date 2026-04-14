'use client'

/**
 * Admin Panel - Documentation Configuration
 * Map client companies to their SharePoint folders
 */

import { useState, useEffect } from 'react'
import {
    Folder,
    Building2,
    Check,
    Link,
    Unlink,
    RefreshCw,
    Search,
    AlertCircle
} from 'lucide-react'
import DashboardLayout from '@/components/DashboardLayout'

interface SharePointFolder {
    id: string
    name: string
    webUrl: string
    childCount?: number
    assignedTo?: {
        companyId: string
        companyName: string
    } | null
}

interface Company {
    id: string
    name: string
}

interface Configuration {
    id: string
    company_id: string
    company_name: string
    folder_id: string
    folder_name: string
    folder_path: string
}

export default function AdminDocumentationPage() {
    const [folders, setFolders] = useState<SharePointFolder[]>([])
    const [companies, setCompanies] = useState<Company[]>([])
    const [configurations, setConfigurations] = useState<Configuration[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [searchQuery, setSearchQuery] = useState('')
    const [selectedCompany, setSelectedCompany] = useState<string | null>(null)
    const [assigningFolder, setAssigningFolder] = useState<string | null>(null)
    const [saving, setSaving] = useState(false)

    useEffect(() => {
        fetchData()
    }, [])

    async function fetchData() {
        setLoading(true)
        setError(null)

        try {
            // Fetch SharePoint folders
            const foldersRes = await fetch('/api/admin/sharepoint/folders')
            const foldersData = await foldersRes.json()

            if (!foldersRes.ok) {
                throw new Error(foldersData.error || 'Failed to load folders')
            }

            setFolders(foldersData.folders || [])

            // Fetch companies
            const companiesRes = await fetch('/api/companies')
            const companiesData = await companiesRes.json()
            setCompanies(companiesData.companies || companiesData || [])

            // Fetch configurations
            const configRes = await fetch('/api/admin/sharepoint/config')
            const configData = await configRes.json()
            setConfigurations(configData.configurations || [])

        } catch (err) {
            console.error('Fetch error:', err)
            setError((err as Error).message)
        } finally {
            setLoading(false)
        }
    }

    async function assignFolder(folderId: string, folderName: string, companyId: string) {
        setSaving(true)
        try {
            const res = await fetch('/api/admin/sharepoint/config', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ companyId, folderId, folderName })
            })

            if (!res.ok) {
                const data = await res.json()
                throw new Error(data.error || 'Failed to assign folder')
            }

            // Refresh data
            await fetchData()
            setSelectedCompany(null)
            setAssigningFolder(null)

        } catch (err) {
            console.error('Assign error:', err)
            alert((err as Error).message)
        } finally {
            setSaving(false)
        }
    }

    async function removeAssignment(companyId: string) {
        if (!confirm('¿Estás seguro de quitar esta asignación?')) return

        setSaving(true)
        try {
            const res = await fetch(`/api/admin/sharepoint/config?companyId=${companyId}`, {
                method: 'DELETE'
            })

            if (!res.ok) {
                throw new Error('Failed to remove assignment')
            }

            await fetchData()

        } catch (err) {
            console.error('Remove error:', err)
            alert((err as Error).message)
        } finally {
            setSaving(false)
        }
    }

    const filteredFolders = folders.filter(folder =>
        folder.name.toLowerCase().includes(searchQuery.toLowerCase())
    )

    // Get unassigned companies for dropdown
    const assignedCompanyIds = configurations.map(c => c.company_id)
    const unassignedCompanies = companies.filter(c => !assignedCompanyIds.includes(c.id))

    return (
        <DashboardLayout>
            <div className="max-w-6xl mx-auto">
                {/* Header */}
                <div className="mb-6">
                    <h1 className="text-2xl font-bold text-gray-900 mb-1">
                        Configuración de Documentación
                    </h1>
                    <p className="text-gray-500">
                        Asigna carpetas de SharePoint a cada cliente
                    </p>
                </div>

                {/* Error */}
                {error && (
                    <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-6 flex items-center gap-3">
                        <AlertCircle className="w-5 h-5 text-red-500" />
                        <div>
                            <p className="text-red-700 font-medium">Error de conexión</p>
                            <p className="text-red-600 text-sm">{error}</p>
                        </div>
                        <button
                            onClick={fetchData}
                            className="ml-auto px-4 py-2 text-red-600 hover:bg-red-100 rounded-lg"
                        >
                            Reintentar
                        </button>
                    </div>
                )}

                {/* Toolbar */}
                <div className="bg-white rounded-xl shadow-sm border p-4 mb-6">
                    <div className="flex flex-col sm:flex-row gap-4 justify-between items-center">
                        <div className="relative flex-1 max-w-md w-full">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                            <input
                                type="text"
                                placeholder="Buscar carpetas..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full pl-10 pr-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                            />
                        </div>
                        <button
                            onClick={fetchData}
                            disabled={loading}
                            className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg transition"
                        >
                            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                            Actualizar
                        </button>
                    </div>
                </div>

                {/* Loading */}
                {loading && (
                    <div className="bg-white rounded-xl shadow-sm border p-12 text-center">
                        <RefreshCw className="w-8 h-8 text-gray-400 animate-spin mx-auto mb-4" />
                        <p className="text-gray-500">Cargando carpetas de SharePoint...</p>
                    </div>
                )}

                {/* Empty */}
                {!loading && !error && filteredFolders.length === 0 && (
                    <div className="bg-white rounded-xl shadow-sm border p-12 text-center">
                        <Folder className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                        <p className="text-gray-500">No se encontraron carpetas</p>
                    </div>
                )}

                {/* Folders Grid */}
                {!loading && !error && filteredFolders.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {filteredFolders.map((folder) => (
                            <div
                                key={folder.id}
                                className={`bg-white rounded-xl shadow-sm border p-5 transition ${folder.assignedTo
                                        ? 'border-green-200 bg-green-50/50'
                                        : 'hover:shadow-md'
                                    }`}
                            >
                                {/* Folder Header */}
                                <div className="flex items-start gap-3 mb-4">
                                    <div className={`p-2 rounded-lg ${folder.assignedTo ? 'bg-green-100' : 'bg-blue-100'
                                        }`}>
                                        <Folder className={`w-6 h-6 ${folder.assignedTo ? 'text-green-600' : 'text-blue-600'
                                            }`} />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <h3 className="font-semibold text-gray-900 truncate">
                                            {folder.name}
                                        </h3>
                                        <p className="text-sm text-gray-500">
                                            {folder.childCount || 0} elementos
                                        </p>
                                    </div>
                                </div>

                                {/* Assignment Status */}
                                {folder.assignedTo ? (
                                    <div className="bg-white rounded-lg border border-green-200 p-3 mb-3">
                                        <div className="flex items-center gap-2 mb-2">
                                            <Check className="w-4 h-4 text-green-600" />
                                            <span className="text-sm font-medium text-green-700">Asignado a:</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <Building2 className="w-4 h-4 text-gray-400" />
                                            <span className="font-medium text-gray-900">
                                                {folder.assignedTo.companyName}
                                            </span>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="bg-gray-50 rounded-lg border border-dashed border-gray-300 p-3 mb-3 text-center text-sm text-gray-500">
                                        Sin asignar
                                    </div>
                                )}

                                {/* Actions */}
                                {folder.assignedTo ? (
                                    <button
                                        onClick={() => removeAssignment(folder.assignedTo!.companyId)}
                                        disabled={saving}
                                        className="w-full flex items-center justify-center gap-2 py-2 px-4 border border-red-200 text-red-600 rounded-lg hover:bg-red-50 transition"
                                    >
                                        <Unlink className="w-4 h-4" />
                                        Quitar asignación
                                    </button>
                                ) : assigningFolder === folder.id ? (
                                    <div className="space-y-2">
                                        <select
                                            value={selectedCompany || ''}
                                            onChange={(e) => setSelectedCompany(e.target.value)}
                                            className="w-full py-2 px-3 border rounded-lg"
                                        >
                                            <option value="">Selecciona un cliente...</option>
                                            {unassignedCompanies.map(company => (
                                                <option key={company.id} value={company.id}>
                                                    {company.name}
                                                </option>
                                            ))}
                                        </select>
                                        <div className="flex gap-2">
                                            <button
                                                onClick={() => {
                                                    setAssigningFolder(null)
                                                    setSelectedCompany(null)
                                                }}
                                                className="flex-1 py-2 px-4 border rounded-lg hover:bg-gray-50"
                                            >
                                                Cancelar
                                            </button>
                                            <button
                                                onClick={() => {
                                                    if (selectedCompany) {
                                                        assignFolder(folder.id, folder.name, selectedCompany)
                                                    }
                                                }}
                                                disabled={!selectedCompany || saving}
                                                className="flex-1 py-2 px-4 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                                            >
                                                {saving ? 'Guardando...' : 'Asignar'}
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    <button
                                        onClick={() => setAssigningFolder(folder.id)}
                                        className="w-full flex items-center justify-center gap-2 py-2 px-4 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
                                    >
                                        <Link className="w-4 h-4" />
                                        Asignar a cliente
                                    </button>
                                )}
                            </div>
                        ))}
                    </div>
                )}

                {/* Summary */}
                {!loading && configurations.length > 0 && (
                    <div className="mt-8 bg-white rounded-xl shadow-sm border p-6">
                        <h2 className="font-semibold text-gray-900 mb-4">Resumen de Asignaciones</h2>
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Cliente</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Carpeta</th>
                                        <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Acción</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {configurations.map(config => (
                                        <tr key={config.id}>
                                            <td className="px-4 py-3">
                                                <div className="flex items-center gap-2">
                                                    <Building2 className="w-4 h-4 text-gray-400" />
                                                    <span className="font-medium">{config.company_name}</span>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex items-center gap-2">
                                                    <Folder className="w-4 h-4 text-blue-500" />
                                                    <span>{config.folder_name}</span>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <button
                                                    onClick={() => removeAssignment(config.company_id)}
                                                    className="text-red-600 hover:bg-red-50 px-3 py-1 rounded"
                                                >
                                                    Quitar
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>
        </DashboardLayout>
    )
}
