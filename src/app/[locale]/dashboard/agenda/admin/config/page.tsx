'use client'

/**
 * Admin Calendar Configuration Page
 * Allows admins to:
 * - Connect/disconnect Office 365
 * - Configure availability per day with multiple time intervals
 * - Enable/disable calendar for bookings
 */

import { useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Calendar, Clock, Settings, Check, X, Plus, Trash2, Copy } from 'lucide-react'
import DashboardLayout from '@/components/DashboardLayout'
import toast from 'react-hot-toast'

interface TimeInterval {
    start: string
    end: string
}

interface WeeklySchedule {
    [key: string]: TimeInterval[]
}

interface CalendarConfig {
    is_connected: boolean
    is_enabled: boolean
    weekly_schedule: WeeklySchedule
    timezone: string
}

const DEFAULT_INTERVAL: TimeInterval = { start: '08:00', end: '18:00' }

const WEEK_DAYS = [
    { key: '1', label: 'Lunes' },
    { key: '2', label: 'Martes' },
    { key: '3', label: 'Miércoles' },
    { key: '4', label: 'Jueves' },
    { key: '5', label: 'Viernes' },
]

const TIME_OPTIONS = Array.from({ length: 24 }, (_, hour) =>
    ['00', '30'].map((min) => {
        const time = `${hour.toString().padStart(2, '0')}:${min}`
        const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour
        const ampm = hour < 12 ? 'AM' : 'PM'
        return { value: time, label: `${displayHour}:${min} ${ampm}` }
    })
).flat()

export default function AdminConfigPage() {
    const router = useRouter()
    const searchParams = useSearchParams()
    const [config, setConfig] = useState<CalendarConfig>({
        is_connected: false,
        is_enabled: false,
        weekly_schedule: {},
        timezone: 'America/Bogota',
    })
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)

    useEffect(() => {
        fetchConfig()

        const success = searchParams.get('success')
        const error = searchParams.get('error')

        if (success === 'connected') {
            toast.success('Office 365 conectado exitosamente')
            setTimeout(() => fetchConfig(), 500)
        } else if (error) {
            toast.error(`Error: ${error}`)
        }
    }, [])

    async function fetchConfig() {
        try {
            const res = await fetch('/api/agenda/admin/config')
            const data = await res.json()

            // Convert old format to new format if needed
            let weeklySchedule: WeeklySchedule = {}

            if (data.weekly_schedule) {
                weeklySchedule = data.weekly_schedule
            } else if (data.available_days && data.available_hours) {
                // Convert legacy format
                data.available_days.forEach((day: number) => {
                    weeklySchedule[day.toString()] = [data.available_hours]
                })
            }

            setConfig({
                is_connected: data.is_connected || false,
                is_enabled: data.is_enabled || false,
                weekly_schedule: weeklySchedule,
                timezone: data.timezone || 'America/Bogota',
            })
        } catch (error) {
            console.error('Error fetching config:', error)
            toast.error('Error al cargar configuración')
        } finally {
            setLoading(false)
        }
    }

    async function saveConfig() {
        setSaving(true)
        try {
            // Convert new format back to API format
            const availableDays = Object.keys(config.weekly_schedule)
                .filter(key => config.weekly_schedule[key].length > 0)
                .map(Number)

            const res = await fetch('/api/agenda/admin/config', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    is_enabled: config.is_enabled,
                    available_days: availableDays,
                    weekly_schedule: config.weekly_schedule,
                    timezone: config.timezone,
                }),
            })

            if (res.ok) {
                toast.success('Configuración guardada')
            } else {
                toast.error('Error al guardar')
            }
        } catch (error) {
            toast.error('Error al guardar')
        } finally {
            setSaving(false)
        }
    }

    async function connectOffice365() {
        window.location.href = '/api/agenda/admin/office365/connect'
    }

    async function disconnectOffice365() {
        if (!confirm('¿Estás seguro de desconectar Office 365?')) return

        try {
            const res = await fetch('/api/agenda/admin/config', {
                method: 'DELETE',
            })

            if (res.ok) {
                toast.success('Office 365 desconectado')
                fetchConfig()
            } else {
                toast.error('Error al desconectar')
            }
        } catch (error) {
            toast.error('Error al desconectar')
        }
    }

    function addInterval(dayKey: string) {
        const currentIntervals = config.weekly_schedule[dayKey] || []
        const newSchedule = {
            ...config.weekly_schedule,
            [dayKey]: [...currentIntervals, { ...DEFAULT_INTERVAL }],
        }
        setConfig({ ...config, weekly_schedule: newSchedule })
    }

    function removeInterval(dayKey: string, index: number) {
        const currentIntervals = config.weekly_schedule[dayKey] || []
        const newIntervals = currentIntervals.filter((_, i) => i !== index)
        const newSchedule = {
            ...config.weekly_schedule,
            [dayKey]: newIntervals,
        }
        setConfig({ ...config, weekly_schedule: newSchedule })
    }

    function updateInterval(dayKey: string, index: number, field: 'start' | 'end', value: string) {
        const currentIntervals = config.weekly_schedule[dayKey] || []
        const newIntervals = [...currentIntervals]
        newIntervals[index] = { ...newIntervals[index], [field]: value }
        const newSchedule = {
            ...config.weekly_schedule,
            [dayKey]: newIntervals,
        }
        setConfig({ ...config, weekly_schedule: newSchedule })
    }

    function copyToAllDays(sourceDayKey: string) {
        const sourceIntervals = config.weekly_schedule[sourceDayKey] || []
        if (sourceIntervals.length === 0) {
            toast.error('No hay horarios para copiar')
            return
        }

        const newSchedule: WeeklySchedule = {}
        WEEK_DAYS.forEach(day => {
            newSchedule[day.key] = sourceIntervals.map(interval => ({ ...interval }))
        })

        setConfig({ ...config, weekly_schedule: newSchedule })
        toast.success('Horario copiado a todos los días')
    }

    if (loading) {
        return (
            <DashboardLayout>
                <div className="p-6 text-center">Cargando...</div>
            </DashboardLayout>
        )
    }

    return (
        <DashboardLayout>
            <div className="p-6 max-w-4xl mx-auto">
                <div className="mb-6">
                    <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-2">
                        <Settings className="w-8 h-8" />
                        Configuración de Agenda
                    </h1>
                    <p className="text-gray-600 mt-1">
                        Conecta tu calendario de Office 365 y configura tu disponibilidad
                    </p>
                </div>

                {/* Office 365 Connection */}
                <div className="bg-white rounded-lg shadow-sm border p-6 mb-6">
                    <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                        <Calendar className="w-5 h-5" />
                        Conexión Office 365
                    </h2>

                    {config.is_connected ? (
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                                    <Check className="w-6 h-6 text-green-600" />
                                </div>
                                <div>
                                    <div className="font-medium text-gray-900">Conectado</div>
                                    <div className="text-sm text-gray-600">
                                        Tu calendario de Office 365 está sincronizado
                                    </div>
                                </div>
                            </div>
                            <button
                                onClick={disconnectOffice365}
                                className="px-4 py-2 text-red-600 border border-red-600 rounded-lg hover:bg-red-50 transition"
                            >
                                Desconectar
                            </button>
                        </div>
                    ) : (
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center">
                                    <X className="w-6 h-6 text-gray-400" />
                                </div>
                                <div>
                                    <div className="font-medium text-gray-900">No conectado</div>
                                    <div className="text-sm text-gray-600">
                                        Conecta tu calendario para recibir reuniones
                                    </div>
                                </div>
                            </div>
                            <button
                                onClick={connectOffice365}
                                className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
                            >
                                Conectar Office 365
                            </button>
                        </div>
                    )}
                </div>

                {/* Availability Settings */}
                {config.is_connected && (
                    <>
                        <div className="bg-white rounded-lg shadow-sm border p-6 mb-6">
                            <h2 className="text-lg font-semibold mb-4">Estado de Agenda</h2>

                            <label className="flex items-center gap-3 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={config.is_enabled}
                                    onChange={(e) => setConfig({ ...config, is_enabled: e.target.checked })}
                                    className="w-5 h-5 text-blue-600 rounded focus:ring-blue-500"
                                />
                                <div>
                                    <div className="font-medium">Habilitar agenda para clientes</div>
                                    <div className="text-sm text-gray-600">
                                        Los clientes podrán agendar reuniones contigo
                                    </div>
                                </div>
                            </label>
                        </div>

                        {/* Weekly Schedule */}
                        <div className="bg-white rounded-lg shadow-sm border p-6 mb-6">
                            <div className="flex items-center justify-between mb-6">
                                <div>
                                    <h2 className="text-lg font-semibold">Disponibilidad</h2>
                                    <p className="text-sm text-gray-500">Horas semanales</p>
                                </div>
                            </div>

                            <div className="space-y-4">
                                {WEEK_DAYS.map((day) => {
                                    const intervals = config.weekly_schedule[day.key] || []
                                    const hasIntervals = intervals.length > 0

                                    return (
                                        <div key={day.key} className="flex items-start gap-4 py-3 border-b border-gray-100 last:border-0">
                                            {/* Day Label */}
                                            <div className="w-24 flex-shrink-0">
                                                <span className="inline-block px-3 py-2 bg-gray-100 rounded-lg text-sm font-medium text-gray-700">
                                                    {day.label}
                                                </span>
                                            </div>

                                            {/* Intervals */}
                                            <div className="flex-1 space-y-2">
                                                {hasIntervals ? (
                                                    intervals.map((interval, index) => (
                                                        <div key={index} className="flex items-center gap-2 flex-wrap">
                                                            <select
                                                                value={interval.start}
                                                                onChange={(e) => updateInterval(day.key, index, 'start', e.target.value)}
                                                                className="px-3 py-2 border border-gray-300 rounded-lg bg-white text-sm focus:ring-2 focus:ring-blue-500"
                                                            >
                                                                {TIME_OPTIONS.map((opt) => (
                                                                    <option key={opt.value} value={opt.value}>
                                                                        {opt.label}
                                                                    </option>
                                                                ))}
                                                            </select>

                                                            <span className="text-gray-400">→</span>

                                                            <select
                                                                value={interval.end}
                                                                onChange={(e) => updateInterval(day.key, index, 'end', e.target.value)}
                                                                className="px-3 py-2 border border-gray-300 rounded-lg bg-white text-sm focus:ring-2 focus:ring-blue-500"
                                                            >
                                                                {TIME_OPTIONS.map((opt) => (
                                                                    <option key={opt.value} value={opt.value}>
                                                                        {opt.label}
                                                                    </option>
                                                                ))}
                                                            </select>

                                                            {/* Action Buttons */}
                                                            <div className="flex items-center gap-1 ml-2">
                                                                <button
                                                                    onClick={() => removeInterval(day.key, index)}
                                                                    className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition"
                                                                    title="Eliminar intervalo"
                                                                >
                                                                    <Trash2 className="w-4 h-4" />
                                                                </button>
                                                                <button
                                                                    onClick={() => addInterval(day.key)}
                                                                    className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded transition"
                                                                    title="Agregar intervalo"
                                                                >
                                                                    <Plus className="w-4 h-4" />
                                                                </button>
                                                                {index === 0 && (
                                                                    <button
                                                                        onClick={() => copyToAllDays(day.key)}
                                                                        className="p-2 text-gray-400 hover:text-green-600 hover:bg-green-50 rounded transition"
                                                                        title="Copiar a todos los días"
                                                                    >
                                                                        <Copy className="w-4 h-4" />
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </div>
                                                    ))
                                                ) : (
                                                    <div className="flex items-center gap-3">
                                                        <span className="text-gray-400 text-sm">No disponible</span>
                                                        <button
                                                            onClick={() => addInterval(day.key)}
                                                            className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded transition"
                                                            title="Agregar horario"
                                                        >
                                                            <Plus className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>
                        </div>

                        <div className="flex justify-end gap-3">
                            <button
                                onClick={() => router.push('/dashboard/agenda')}
                                className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition"
                            >
                                Cancelar
                            </button>
                            <button
                                onClick={saveConfig}
                                disabled={saving}
                                className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition disabled:opacity-50"
                            >
                                {saving ? 'Guardando...' : 'Guardar Configuración'}
                            </button>
                        </div>
                    </>
                )}
            </div>
        </DashboardLayout>
    )
}
