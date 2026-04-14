'use client'

/**
 * Agenda Module - Main Calendar Page
 * Shows monthly calendar with user's meetings
 * Client: Can book new meetings
 * Admin: Can view all their hosted meetings
 */

import { useState, useEffect, useRef, useLayoutEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Calendar, Clock, Users, Plus, X, MapPin, Video } from 'lucide-react'
import DashboardLayout from '@/components/DashboardLayout'
import { gsap } from 'gsap/dist/gsap'
import { Flip } from 'gsap/dist/Flip'
import toast from 'react-hot-toast'

interface Meeting {
    id: string
    meeting_type: string
    scheduled_date: string
    scheduled_time: string
    service_component_name?: string
    admin_host_name?: string
    client_name?: string
    status: string
    teams_link?: string
}

export default function AgendaPage() {
    const router = useRouter()
    const [currentDate, setCurrentDate] = useState(new Date())
    const [meetings, setMeetings] = useState<Meeting[]>([])
    const [loading, setLoading] = useState(true)
    const [userType, setUserType] = useState<'client' | 'admin'>('client')
    const [selectedMeeting, setSelectedMeeting] = useState<Meeting | null>(null)
    const [isModalOpen, setIsModalOpen] = useState(false)
    const modalRef = useRef<HTMLDivElement>(null)
    const overlayRef = useRef<HTMLDivElement>(null)
    const meetingRefs = useRef<Map<string, HTMLDivElement>>(new Map())
    const flipStateRef = useRef<Flip.FlipState | null>(null)
    const [cancellingMeeting, setCancellingMeeting] = useState(false)

    // Register GSAP plugins
    useEffect(() => {
        gsap.registerPlugin(Flip)
    }, [])

    // Handle modal open with FLIP animation
    const openModal = (meeting: Meeting, element: HTMLDivElement) => {
        // Save the initial state
        flipStateRef.current = Flip.getState(element)
        setSelectedMeeting(meeting)
        setIsModalOpen(true)
    }

    // Animate modal on open
    useLayoutEffect(() => {
        if (isModalOpen && selectedMeeting && modalRef.current && overlayRef.current) {
            // Animate overlay
            gsap.fromTo(overlayRef.current,
                { opacity: 0 },
                { opacity: 1, duration: 0.6, ease: 'power2.out' }
            )

            // Animate modal with FLIP-like effect
            gsap.fromTo(modalRef.current,
                {
                    scale: 0.8,
                    opacity: 0,
                    y: 20
                },
                {
                    scale: 1,
                    opacity: 1,
                    y: 0,
                    duration: 0.8,
                    ease: 'back.out(1.7)'
                }
            )
        }
    }, [isModalOpen, selectedMeeting])

    // Close modal with animation
    const closeModal = () => {
        if (modalRef.current && overlayRef.current) {
            gsap.to(overlayRef.current, {
                opacity: 0,
                duration: 0.4,
                ease: 'power2.in'
            })

            gsap.to(modalRef.current, {
                scale: 0.9,
                opacity: 0,
                y: 10,
                duration: 0.4,
                ease: 'power2.in',
                onComplete: () => {
                    setIsModalOpen(false)
                    setSelectedMeeting(null)
                }
            })
        } else {
            setIsModalOpen(false)
            setSelectedMeeting(null)
        }
    }

    async function handleCancelMeeting(meetingId: string) {
        if (!confirm('¿Estás seguro de que deseas cancelar esta reunión? Esta acción no se puede deshacer.')) return
        setCancellingMeeting(true)
        try {
            const res = await fetch(`/api/agenda/meetings?meetingId=${meetingId}`, { method: 'DELETE' })
            const data = await res.json()
            if (res.ok) {
                toast.success('Reunión cancelada exitosamente')
                closeModal()
                fetchMeetings()
            } else {
                toast.error(data.error || 'Error al cancelar la reunión')
            }
        } catch (error) {
            toast.error('Error al cancelar la reunión')
        } finally {
            setCancellingMeeting(false)
        }
    }

    useEffect(() => {
        fetchMeetings()
        checkUserType()
    }, [currentDate])

    async function checkUserType() {
        try {
            const res = await fetch('/api/user/profile')
            const data = await res.json()
            // Check user type from the nested user object
            const type = data.user?.userType || data.userType || 'client'
            console.log('[Agenda] User type detected:', type)
            setUserType(type === 'admin' || type === 'administrador' ? 'admin' : 'client')
        } catch (error) {
            console.error('Error fetching user type:', error)
        }
    }

    async function fetchMeetings() {
        try {
            const month = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}`
            const res = await fetch(`/api/agenda/meetings?month=${month}`)
            const data = await res.json()
            console.log('[Agenda] Fetched meetings:', data.meetings)
            setMeetings(data.meetings || [])
        } catch (error) {
            console.error('Error fetching meetings:', error)
        } finally {
            setLoading(false)
        }
    }

    function getDaysInMonth(date: Date) {
        const year = date.getFullYear()
        const month = date.getMonth()
        const firstDay = new Date(year, month, 1)
        const lastDay = new Date(year, month + 1, 0)
        const daysInMonth = lastDay.getDate()
        const startingDayOfWeek = firstDay.getDay()

        const days: (number | null)[] = []

        // Add empty cells for days before the month starts
        for (let i = 0; i < startingDayOfWeek; i++) {
            days.push(null)
        }

        // Add all days of the month
        for (let day = 1; day <= daysInMonth; day++) {
            days.push(day)
        }

        return days
    }

    function getMeetingsForDay(day: number): Meeting[] {
        const dateStr = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
        const filtered = meetings.filter((m) => {
            // Extract date portion from ISO timestamp (e.g., "2026-02-09T05:00:00.000Z" -> "2026-02-09")
            const meetingDate = m.scheduled_date.split('T')[0]
            return meetingDate === dateStr
        })
        if (filtered.length > 0) {
            console.log(`[Agenda] Day ${day} (${dateStr}):`, filtered.length, 'meetings')
        }
        return filtered
    }

    function previousMonth() {
        setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1))
    }

    function nextMonth() {
        setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1))
    }

    const monthNames = [
        'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
        'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
    ]

    const weekDays = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']

    const days = getDaysInMonth(currentDate)

    return (
        <DashboardLayout>
            <div className="p-6 max-w-7xl mx-auto">
                {/* Header */}
                <div className="flex items-center justify-between mb-6">
                    <div>
                        <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-2">
                            <Calendar className="w-8 h-8" />
                            Agenda
                        </h1>
                        <p className="text-gray-600 mt-1">
                            {userType === 'admin' ? 'Gestiona tus reuniones programadas' : 'Agenda y visualiza tus reuniones'}
                        </p>
                    </div>

                    <div className="flex items-center gap-3">
                        <button
                            onClick={() => router.push('/dashboard/agenda/book')}
                            className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition flex items-center gap-2"
                        >
                            <Plus className="w-5 h-5" />
                            Agendar Reunión
                        </button>

                        {userType === 'admin' && (
                            <button
                                onClick={() => router.push('/dashboard/agenda/admin/config')}
                                className="px-6 py-3 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition"
                            >
                                Configuración
                            </button>
                        )}
                    </div>
                </div>

                {/* Calendar Navigation */}
                <div className="bg-white rounded-lg shadow-sm border p-6">
                    <div className="flex items-center justify-between mb-6">
                        <button
                            onClick={previousMonth}
                            className="px-4 py-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition"
                        >
                            ← Anterior
                        </button>

                        <h2 className="text-xl font-semibold">
                            {monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}
                        </h2>

                        <button
                            onClick={nextMonth}
                            className="px-4 py-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition"
                        >
                            Siguiente →
                        </button>
                    </div>

                    {/* Calendar Grid */}
                    <div className="grid grid-cols-7 gap-2">
                        {/* Week day headers */}
                        {weekDays.map((day) => (
                            <div
                                key={day}
                                className="text-center font-semibold text-gray-600 py-2"
                            >
                                {day}
                            </div>
                        ))}

                        {/* Calendar days */}
                        {days.map((day, index) => {
                            const dayMeetings = day ? getMeetingsForDay(day) : []
                            const hasМeetings = dayMeetings.length > 0

                            return (
                                <div
                                    key={index}
                                    className={`min-h-[120px] p-2 border rounded-lg ${day ? 'bg-white hover:bg-gray-50' : 'bg-gray-50'
                                        } border-gray-200`}
                                >
                                    {day && (
                                        <>
                                            <div className="font-semibold text-gray-900 mb-2">{day}</div>
                                            <div className="space-y-1">
                                                {dayMeetings.slice(0, 3).map((meeting) => (
                                                    <div
                                                        key={meeting.id}
                                                        ref={(el) => {
                                                            if (el) meetingRefs.current.set(meeting.id, el)
                                                        }}
                                                        onClick={(e) => openModal(meeting, e.currentTarget)}
                                                        className="text-xs px-2 py-1.5 rounded cursor-pointer transition-all hover:opacity-80 hover:scale-[1.02]"
                                                        style={{
                                                            backgroundColor: 'oklch(0.457 0.24 277.023 / 0.1)',
                                                        }}
                                                        title={`${meeting.meeting_type} - ${meeting.scheduled_time}`}
                                                    >
                                                        <div className="flex items-center justify-between gap-1">
                                                            <span
                                                                className="font-medium truncate"
                                                                style={{ color: 'oklch(0.457 0.24 277.023)' }}
                                                            >
                                                                {meeting.meeting_type.length > 15
                                                                    ? meeting.meeting_type.substring(0, 12) + '...'
                                                                    : meeting.meeting_type}
                                                            </span>
                                                            <span
                                                                className="flex-shrink-0 font-medium"
                                                                style={{ color: 'oklch(0.457 0.24 277.023)' }}
                                                            >
                                                                {meeting.scheduled_time.substring(0, 5)}
                                                            </span>
                                                        </div>
                                                    </div>
                                                ))}
                                                {dayMeetings.length > 3 && (
                                                    <div className="text-xs text-gray-500 px-2 cursor-pointer hover:text-gray-700">
                                                        {dayMeetings.length - 3} más...
                                                    </div>
                                                )}
                                            </div>
                                        </>
                                    )}
                                </div>
                            )
                        })}
                    </div>
                </div>

                {/* Upcoming Meetings List - Calendly Style */}
                {meetings.length > 0 && (
                    <div className="mt-8 bg-white rounded-lg shadow-sm border">
                        <div className="p-6 border-b">
                            <h2 className="text-xl font-semibold">Próximas Reuniones</h2>
                            <p className="text-sm text-gray-500 mt-1">
                                Tus eventos agendados del mes
                            </p>
                        </div>
                        <div className="divide-y divide-gray-100">
                            {meetings
                                .sort((a, b) => {
                                    const dateA = new Date(`${a.scheduled_date.split('T')[0]}T${a.scheduled_time}`)
                                    const dateB = new Date(`${b.scheduled_date.split('T')[0]}T${b.scheduled_time}`)
                                    return dateA.getTime() - dateB.getTime()
                                })
                                .map((meeting) => {
                                    const meetingDate = new Date(meeting.scheduled_date)
                                    const dayOfWeek = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'][meetingDate.getDay()]
                                    const day = meetingDate.getDate()

                                    // Calculate end time
                                    const startTime = meeting.scheduled_time.substring(0, 5)
                                    const [hours, minutes] = startTime.split(':').map(Number)
                                    const endDate = new Date()
                                    endDate.setHours(hours, minutes + 60) // Assume 1 hour duration
                                    const endTime = `${String(endDate.getHours()).padStart(2, '0')}:${String(endDate.getMinutes()).padStart(2, '0')}`

                                    return (
                                        <div key={meeting.id} className="px-6 py-5 hover:bg-gray-50/50 transition-colors">
                                            <div className="flex items-center gap-8">
                                                {/* Date Badge */}
                                                <div className="flex-shrink-0 text-center w-16">
                                                    <div
                                                        className="text-sm font-semibold"
                                                        style={{ color: 'oklch(0.457 0.24 277.023)' }}
                                                    >
                                                        {dayOfWeek}
                                                    </div>
                                                    <div
                                                        className="text-4xl font-bold"
                                                        style={{ color: 'oklch(0.457 0.24 277.023)' }}
                                                    >
                                                        {day}
                                                    </div>
                                                </div>

                                                {/* Time and Location Column */}
                                                <div className="flex-shrink-0 w-36 space-y-1.5">
                                                    <div className="flex items-center gap-2 text-sm text-gray-600">
                                                        <Clock className="w-4 h-4 text-gray-400" />
                                                        <span>{startTime} - {endTime}</span>
                                                    </div>
                                                    <div className="flex items-center gap-2 text-sm text-gray-500">
                                                        <svg className="w-4 h-4 text-gray-400" viewBox="0 0 24 24" fill="currentColor">
                                                            <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" />
                                                        </svg>
                                                        <span>Teams</span>
                                                    </div>
                                                </div>

                                                {/* Meeting Details */}
                                                <div className="flex-1 min-w-0">
                                                    <h3 className="font-semibold text-gray-900 text-base mb-1">
                                                        {meeting.meeting_type}
                                                    </h3>
                                                    <div className="flex items-center gap-2">
                                                        {/* Attendee Avatars */}
                                                        <div className="flex -space-x-2">
                                                            <div
                                                                className="w-7 h-7 rounded-full border-2 border-white flex items-center justify-center text-xs font-medium text-white"
                                                                style={{ backgroundColor: 'oklch(0.457 0.24 277.023)' }}
                                                            >
                                                                {userType === 'admin' && meeting.client_name
                                                                    ? meeting.client_name.substring(0, 2).toUpperCase()
                                                                    : meeting.admin_host_name?.substring(0, 2).toUpperCase() || 'MT'
                                                                }
                                                            </div>
                                                        </div>
                                                        <span className="text-sm text-gray-600">
                                                            {userType === 'admin' && meeting.client_name && meeting.client_name}
                                                            {userType === 'client' && meeting.admin_host_name && meeting.admin_host_name}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    )
                                })}
                        </div>
                    </div>
                )}

                {!loading && meetings.length === 0 && (
                    <div className="mt-6 bg-white rounded-lg shadow-sm border p-12 text-center">
                        <Calendar className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                        <p className="text-gray-500 text-lg">No tienes reuniones programadas este mes</p>
                        <button
                            onClick={() => router.push('/dashboard/agenda/book')}
                            className="mt-4 px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
                        >
                            {userType === 'admin' ? 'Agendar Reunión con Cliente' : 'Agendar Primera Reunión'}
                        </button>
                    </div>
                )}
            </div>

            {/* Meeting Details Popup with GSAP Animation */}
            {isModalOpen && selectedMeeting && (
                <div
                    ref={overlayRef}
                    className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
                    onClick={closeModal}
                    style={{ opacity: 0 }}
                >
                    <div
                        ref={modalRef}
                        className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            opacity: 0,
                            transform: 'scale(0.8) translateY(20px)'
                        }}
                    >
                        {/* Header with gradient accent */}
                        <div
                            className="relative p-5 border-b"
                            style={{
                                background: 'linear-gradient(135deg, oklch(0.457 0.24 277.023 / 0.05) 0%, transparent 100%)'
                            }}
                        >
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div
                                        className="w-10 h-10 rounded-xl flex items-center justify-center"
                                        style={{ backgroundColor: 'oklch(0.457 0.24 277.023 / 0.1)' }}
                                    >
                                        <Calendar className="w-5 h-5" style={{ color: 'oklch(0.457 0.24 277.023)' }} />
                                    </div>
                                    <div>
                                        <h2 className="text-lg font-bold text-gray-900">
                                            {selectedMeeting.meeting_type}
                                        </h2>
                                        <p className="text-xs text-gray-500">Detalles de la reunión</p>
                                    </div>
                                </div>
                                <button
                                    onClick={closeModal}
                                    className="p-2 hover:bg-gray-100 rounded-full transition-all hover:rotate-90 duration-300"
                                >
                                    <X className="w-5 h-5 text-gray-400" />
                                </button>
                            </div>
                        </div>

                        {/* Content */}
                        <div className="p-5 space-y-4">
                            {/* Participant */}
                            <div className="flex items-center gap-3 p-3 bg-gray-50/80 rounded-xl border border-gray-100">
                                <div
                                    className="w-12 h-12 rounded-full flex items-center justify-center text-white font-bold text-lg"
                                    style={{ backgroundColor: 'oklch(0.457 0.24 277.023)' }}
                                >
                                    {userType === 'admin' && selectedMeeting.client_name
                                        ? selectedMeeting.client_name.substring(0, 2).toUpperCase()
                                        : selectedMeeting.admin_host_name?.substring(0, 2).toUpperCase() || 'MT'
                                    }
                                </div>
                                <div>
                                    <p className="text-xs text-gray-500 uppercase tracking-wider font-medium">Participante</p>
                                    <p className="font-semibold text-gray-900">
                                        {userType === 'admin' ? selectedMeeting.client_name : selectedMeeting.admin_host_name}
                                    </p>
                                </div>
                            </div>

                            {/* Date and Time Grid */}
                            <div className="grid grid-cols-2 gap-3">
                                <div className="p-3 bg-gray-50/80 rounded-xl border border-gray-100">
                                    <div className="flex items-center gap-2 mb-1">
                                        <Calendar className="w-4 h-4" style={{ color: 'oklch(0.457 0.24 277.023)' }} />
                                        <p className="text-xs text-gray-500 uppercase tracking-wider font-medium">Fecha</p>
                                    </div>
                                    <p className="font-semibold text-gray-900">
                                        {new Date(selectedMeeting.scheduled_date).toLocaleDateString('es-CO', {
                                            day: '2-digit',
                                            month: 'short',
                                            year: 'numeric'
                                        })}
                                    </p>
                                </div>
                                <div className="p-3 bg-gray-50/80 rounded-xl border border-gray-100">
                                    <div className="flex items-center gap-2 mb-1">
                                        <Clock className="w-4 h-4" style={{ color: 'oklch(0.457 0.24 277.023)' }} />
                                        <p className="text-xs text-gray-500 uppercase tracking-wider font-medium">Hora</p>
                                    </div>
                                    <p className="font-semibold text-gray-900">{selectedMeeting.scheduled_time.substring(0, 5)}</p>
                                </div>
                            </div>

                            {/* Location */}
                            <div className="p-3 bg-gray-50/80 rounded-xl border border-gray-100">
                                <div className="flex items-center gap-2 mb-1">
                                    <Video className="w-4 h-4" style={{ color: 'oklch(0.457 0.24 277.023)' }} />
                                    <p className="text-xs text-gray-500 uppercase tracking-wider font-medium">Modalidad</p>
                                </div>
                                <p className="font-semibold text-gray-900">Microsoft Teams</p>
                            </div>

                            {/* Service Component */}
                            {selectedMeeting.service_component_name && (
                                <div className="p-3 bg-gray-50/80 rounded-xl border border-gray-100">
                                    <p className="text-xs text-gray-500 uppercase tracking-wider font-medium mb-1">Servicio</p>
                                    <p className="font-semibold text-gray-900">{selectedMeeting.service_component_name}</p>
                                </div>
                            )}
                        </div>

                        {/* Footer */}
                        <div className="p-4 border-t bg-gray-50/50 flex gap-3">
                            {userType === 'admin' && (
                                <button
                                    onClick={() => handleCancelMeeting(selectedMeeting.id)}
                                    disabled={cancellingMeeting}
                                    className="flex-1 px-4 py-2.5 text-white bg-red-600 rounded-xl font-medium hover:bg-red-700 transition disabled:opacity-50"
                                >
                                    {cancellingMeeting ? 'Cancelando...' : 'Cancelar Reunión'}
                                </button>
                            )}
                            <button
                                onClick={closeModal}
                                className="flex-1 px-4 py-2.5 text-gray-600 bg-white border border-gray-200 rounded-xl font-medium hover:bg-gray-50 transition"
                            >
                                Cerrar
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </DashboardLayout>
    )
}
