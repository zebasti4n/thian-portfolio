'use client'

import { useState, useEffect, useCallback } from 'react'

interface ActiveUser {
    id: string
    name: string
    email: string
    user_type: string
    is_active: boolean
    updated_at: string
    created_at: string
    company_name: string | null
}

interface RecentConnection {
    provider: string
    updated_at: string
    client_name: string | null
    company_name: string | null
}

interface RecentClient {
    id: string
    name: string
    updated_at: string
    created_at: string
}

interface MonitorData {
    stats: {
        totalActiveUsers: number
        recentlyActiveUsers: number
        recentConnections: number
        recentClientUpdates: number
    }
    activeUsers: ActiveUser[]
    recentConnections: RecentConnection[]
    recentClients: RecentClient[]
    timestamp: string
}

export default function AdminMonitorPage() {
    const [password, setPassword] = useState('')
    const [isAuthenticated, setIsAuthenticated] = useState(false)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [data, setData] = useState<MonitorData | null>(null)
    const [lastUpdated, setLastUpdated] = useState<Date | null>(null)

    const fetchData = useCallback(async () => {
        if (!isAuthenticated) return

        try {
            const res = await fetch('/api/admin/monitor', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ password })
            })

            if (res.ok) {
                const result = await res.json()
                setData(result)
                setLastUpdated(new Date())
            } else {
                setIsAuthenticated(false)
                setError('Session expired')
            }
        } catch {
            console.error('Failed to fetch data')
        }
    }, [isAuthenticated, password])

    // Auto-refresh every 10 seconds
    useEffect(() => {
        if (!isAuthenticated) return

        fetchData()
        const interval = setInterval(fetchData, 10000)
        return () => clearInterval(interval)
    }, [isAuthenticated, fetchData])

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)
        setError('')

        try {
            const res = await fetch('/api/admin/monitor', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ password })
            })

            if (res.ok) {
                const result = await res.json()
                setData(result)
                setIsAuthenticated(true)
                setLastUpdated(new Date())
            } else {
                setError('Contraseña incorrecta')
            }
        } catch {
            setError('Error de conexión')
        } finally {
            setLoading(false)
        }
    }

    const formatTime = (dateStr: string) => {
        const date = new Date(dateStr)
        return date.toLocaleString('es-CO', {
            day: '2-digit',
            month: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
        })
    }

    const panelClassName = 'overflow-hidden rounded-[2rem] border border-border bg-card/95 text-foreground brand-shadow-soft'
    const statClassName = 'rounded-[1.5rem] border border-border bg-card/95 p-6 brand-shadow-soft'

    // Login Screen
    if (!isAuthenticated) {
        return (
            <div className="min-h-screen bg-background text-foreground">
                <div className="mx-auto flex min-h-screen max-w-6xl items-center justify-center px-4 py-12">
                    <div className="dashboard-card w-full max-w-md p-8 md:p-10">
                        <div className="mb-8 text-center">
                            <div className="brand-anchor-gradient mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl">
                                <svg className="h-8 w-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <title>Admin monitor</title>
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                            </svg>
                        </div>
                            <h1 className="text-2xl font-bold text-foreground">Monitor de Actividad</h1>
                            <p className="mt-2 text-sm text-muted-foreground">Acceso interno para revisar actividad reciente del sistema.</p>
                        </div>

                        <form onSubmit={handleLogin} className="space-y-4">
                            <input
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="Contraseña"
                                className="brand-field w-full rounded-xl px-4 py-3"
                                autoFocus
                            />
                            {error && (
                                <p className="text-center text-sm text-red-600">{error}</p>
                            )}
                            <button
                                type="submit"
                                disabled={loading || !password}
                                className="brand-anchor w-full rounded-xl px-4 py-3 font-bold transition-opacity disabled:opacity-60"
                            >
                                {loading ? 'Verificando...' : 'Acceder'}
                            </button>
                        </form>
                    </div>
                </div>
            </div>
        )
    }

    // Dashboard
    return (
        <div className="min-h-screen bg-background px-5 py-6 text-foreground md:px-8 md:py-8 xl:px-10">
            <div className="mx-auto max-w-7xl">
                {/* Header */}
                <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-primary">Internal Monitor</p>
                        <h1 className="mt-2 text-3xl font-bold text-foreground">Monitor de Actividad</h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Última actualización: {lastUpdated?.toLocaleTimeString('es-CO')}
                        </p>
                    </div>
                    <button
                        onClick={() => setIsAuthenticated(false)}
                        className="brand-icon-chip-soft rounded-xl px-4 py-2 text-sm font-medium transition-opacity hover:opacity-90"
                    >
                        Cerrar Sesión
                    </button>
                </div>

                {/* Stats Cards */}
                <div className="mb-8 grid grid-cols-1 gap-4 md:grid-cols-4">
                    <div className={statClassName}>
                        <p className="text-sm uppercase tracking-wider text-muted-foreground">Usuarios Totales</p>
                        <p className="mt-2 text-4xl font-bold text-foreground">{data?.stats.totalActiveUsers || 0}</p>
                    </div>
                    <div className={statClassName}>
                        <p className="text-sm uppercase tracking-wider text-muted-foreground">Activos (24h)</p>
                        <p className="mt-2 text-4xl font-bold text-green-600">{data?.stats.recentlyActiveUsers || 0}</p>
                    </div>
                    <div className={statClassName}>
                        <p className="text-sm uppercase tracking-wider text-muted-foreground">Conexiones (24h)</p>
                        <p className="mt-2 text-4xl font-bold text-primary">{data?.stats.recentConnections || 0}</p>
                    </div>
                    <div className={statClassName}>
                        <p className="text-sm uppercase tracking-wider text-muted-foreground">Clientes Actualizados</p>
                        <p className="mt-2 text-4xl font-bold" style={{ color: 'var(--brand-secondary)' }}>{data?.stats.recentClientUpdates || 0}</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                    {/* Active Users */}
                    <div className={panelClassName}>
                        <div className="border-b border-border px-6 py-4">
                            <h2 className="text-xl font-bold text-foreground">Usuarios Activos (24h)</h2>
                        </div>
                        <div className="max-h-96 p-4 overflow-y-auto">
                            {data?.activeUsers.length === 0 ? (
                                <p className="py-8 text-center text-muted-foreground">Sin actividad reciente</p>
                            ) : (
                                <div className="space-y-3">
                                    {data?.activeUsers.map((user) => (
                                        <div key={user.id} className="dashboard-muted-surface flex items-center justify-between rounded-xl p-3">
                                            <div>
                                                <p className="font-medium text-foreground">{user.name}</p>
                                                <p className="text-sm text-muted-foreground">{user.email}</p>
                                                <p className="text-xs text-muted-foreground">{user.company_name || 'Sin empresa'}</p>
                                            </div>
                                            <div className="text-right">
                                                <span className={`inline-flex rounded-full px-2 py-1 text-xs font-medium ${user.user_type === 'admin'
                                                        ? 'brand-anchor'
                                                        : user.user_type === 'agent'
                                                            ? 'brand-icon-chip-soft'
                                                            : 'brand-icon-chip-muted'
                                                    }`}>
                                                    {user.user_type}
                                                </span>
                                                <p className="mt-1 text-xs text-muted-foreground">{formatTime(user.updated_at)}</p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Recent Connections */}
                    <div className={panelClassName}>
                        <div className="border-b border-border px-6 py-4">
                            <h2 className="text-xl font-bold text-foreground">Conexiones OAuth (24h)</h2>
                        </div>
                        <div className="max-h-96 p-4 overflow-y-auto">
                            {data?.recentConnections.length === 0 ? (
                                <p className="py-8 text-center text-muted-foreground">Sin conexiones recientes</p>
                            ) : (
                                <div className="space-y-3">
                                    {data?.recentConnections.map((conn, idx) => (
                                        <div key={idx} className="dashboard-muted-surface flex items-center justify-between rounded-xl p-3">
                                            <div className="flex items-center gap-3">
                                                <div className="brand-icon-chip-soft flex h-10 w-10 items-center justify-center rounded-lg">
                                                    <span className="text-base font-semibold">
                                                        {conn.provider === 'google' ? 'G' : 'f'}
                                                    </span>
                                                </div>
                                                <div>
                                                    <p className="font-medium capitalize text-foreground">{conn.provider}</p>
                                                    <p className="text-sm text-muted-foreground">
                                                        {conn.client_name || conn.company_name || 'Desconocido'}
                                                    </p>
                                                </div>
                                            </div>
                                            <p className="text-xs text-muted-foreground">{formatTime(conn.updated_at)}</p>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Recent Clients */}
                    <div className={`${panelClassName} lg:col-span-2`}>
                        <div className="border-b border-border px-6 py-4">
                            <h2 className="text-xl font-bold text-foreground">Clientes Actualizados (24h)</h2>
                        </div>
                        <div className="max-h-64 p-4 overflow-y-auto">
                            {data?.recentClients.length === 0 ? (
                                <p className="py-8 text-center text-muted-foreground">Sin actualizaciones recientes</p>
                            ) : (
                                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                                    {data?.recentClients.map((client) => (
                                        <div key={client.id} className="dashboard-muted-surface rounded-xl p-3">
                                            <p className="font-medium text-foreground">{client.name}</p>
                                            <p className="text-xs text-muted-foreground">{formatTime(client.updated_at)}</p>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Auto-refresh indicator */}
                <div className="mt-6 text-center">
                    <p className="text-sm text-muted-foreground">
                        Auto-actualización cada 10 segundos
                    </p>
                </div>
            </div>
        </div>
    )
}
