'use client'

/**
 * Book Meeting Page - Client Booking Flow
 * Clean design with sidebar summary and calendar grid
 */

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Clock, ChevronLeft, ChevronRight, Loader2, Search, Users } from 'lucide-react'
import DashboardLayout from '@/components/DashboardLayout'
import toast from 'react-hot-toast'

interface ServiceComponent {
    id: string
    name: string
    description: string
    max_meetings_per_month: number
}

interface Admin {
    id: string
    name: string
    email: string
    avatar_url: string
}

interface TimeSlot {
    time: string
    available: boolean
}

type BookingStep = 'client' | 'type' | 'admin' | 'client-users' | 'calendar' | 'time'
type RecurrenceType = 'monthly' // Only monthly recurrence

export default function BookMeetingPage() {
    const router = useRouter()
    const [step, setStep] = useState<BookingStep>('type')
    const [clientId, setClientId] = useState<string | null>(null)
    const [userType, setUserType] = useState<'client' | 'admin'>('client')

    // Client selection (Admin only)
    const [clients, setClients] = useState<any[]>([])
    const [clientSearch, setClientSearch] = useState('')
    const [selectedClient, setSelectedClient] = useState<any | null>(null)

    // Meeting type selection
    const [serviceComponents, setServiceComponents] = useState<ServiceComponent[]>([])
    const [selectedComponent, setSelectedComponent] = useState<ServiceComponent | null>(null)
    const [loadingComponents, setLoadingComponents] = useState(false)

    // Admin selection
    const [availableAdmins, setAvailableAdmins] = useState<Admin[]>([])
    const [selectedAdmins, setSelectedAdmins] = useState<string[]>([])

    // Client users selection
    const [availableClientUsers, setAvailableClientUsers] = useState<any[]>([])
    const [selectedClientUserIds, setSelectedClientUserIds] = useState<string[]>([])

    // Date & time selection
    const [currentMonth, setCurrentMonth] = useState(new Date())
    const [availableDays, setAvailableDays] = useState<string[]>([])
    const [selectedDate, setSelectedDate] = useState<string | null>(null)
    const [timeSlots, setTimeSlots] = useState<TimeSlot[]>([])
    const [selectedTime, setSelectedTime] = useState<string | null>(null)
    const [loadingSlots, setLoadingSlots] = useState(false)

    const [loading, setLoading] = useState(false)

    // Recurring meeting options
    const [isRecurring, setIsRecurring] = useState(false)
    const [recurrenceType, setRecurrenceType] = useState<RecurrenceType>('monthly')
    const [recurrenceCount, setRecurrenceCount] = useState(4) // Number of occurrences

    const meetingDuration = '1 hora'

    useEffect(() => {
        initFlow()
    }, [])

    useEffect(() => {
        if (selectedComponent) {
            fetchAvailableAdmins()
        }
    }, [selectedComponent])

    useEffect(() => {
        if (step === 'calendar' && selectedAdmins.length > 0) {
            fetchAvailableDays()
        }
    }, [step, selectedAdmins, currentMonth])

    useEffect(() => {
        if (selectedDate && selectedAdmins.length > 0) {
            fetchTimeSlots()
        }
    }, [selectedDate, selectedAdmins])

    async function initFlow() {
        try {
            const res = await fetch('/api/user/profile')
            const data = await res.json()

            const type = data.user?.userType || data.userType || 'client'
            const isAdmin = type === 'admin' || type === 'administrador'
            setUserType(isAdmin ? 'admin' : 'client')

            if (isAdmin) {
                setStep('client')
                fetchClients()
            } else {
                setStep('type')
                const extractedClientId = data.client?.id || data.user?.client_id || data.clientId || null
                if (extractedClientId) {
                    setClientId(extractedClientId)
                    fetchServiceComponents(extractedClientId)
                }
            }
        } catch (error) {
            console.error('[BookMeeting] Error initializing flow:', error)
        }
    }

    async function fetchClients() {
        try {
            const res = await fetch('/api/admin/clients')
            const data = await res.json()
            if (data.clients) {
                setClients(data.clients)
            }
        } catch (error) {
            toast.error('Error al cargar clientes')
        }
    }

    const filteredClients = clients.filter(c => {
        const search = clientSearch.toLowerCase()
        const nameMatch = c.name.toLowerCase().includes(search)
        const emailMatch = (c.user_emails || []).some((u: any) => (u.email || '').toLowerCase().includes(search))
        return nameMatch || emailMatch
    })

    function handleSelectClient(client: any) {
        setSelectedClient(client)
        setClientId(client.id)
        // Populate available client users from the user_emails array
        const users = (client.user_emails || []).map((u: any, idx: number) => ({
            id: u.id || `user-${idx}`,
            name: u.name || '',
            email: u.email || '',
        }))
        setAvailableClientUsers(users)
        setSelectedClientUserIds([])
        fetchServiceComponents(client.id)
        setStep('client-users')
    }

    async function fetchServiceComponents(targetClientId: string | null = clientId) {
        if (!targetClientId) return
        setLoadingComponents(true)
        try {
            // Include target client ID in fetch so the API knows whose components to load
            const res = await fetch(`/api/agenda/service-components?clientId=${targetClientId}`)
            const data = await res.json()
            setServiceComponents(data.components || [])
        } catch (error) {
            toast.error('Error al cargar servicios')
        } finally {
            setLoadingComponents(false)
        }
    }



    async function fetchAvailableAdmins() {
        try {
            const res = await fetch('/api/agenda/admins')
            const data = await res.json()
            const admins = data.admins || []
            setAvailableAdmins(admins)
            // Don't auto-select - let user choose
        } catch (error) {
            toast.error('Error al cargar administradores')
        }
    }

    async function fetchAvailableDays() {
        try {
            const month = `${currentMonth.getFullYear()}-${String(currentMonth.getMonth() + 1).padStart(2, '0')}`
            const adminIds = selectedAdmins.join(',')
            const adminParam = userType === 'admin' ? '&isAdmin=true' : ''
            const res = await fetch(`/api/agenda/availability?month=${month}&adminIds=${adminIds}${adminParam}`)
            const data = await res.json()
            setAvailableDays(data.availableDays || [])
        } catch (error) {
            toast.error('Error al cargar días disponibles')
        }
    }

    async function fetchTimeSlots() {
        setLoadingSlots(true)
        try {
            const adminIds = selectedAdmins.join(',')
            const adminParam = userType === 'admin' ? '&isAdmin=true' : ''
            const res = await fetch(`/api/agenda/availability?date=${selectedDate}&adminIds=${adminIds}${adminParam}`)
            const data = await res.json()
            setTimeSlots(data.timeSlots || [])
        } catch (error) {
            toast.error('Error al cargar horarios')
        } finally {
            setLoadingSlots(false)
        }
    }

    function handleSelectComponent(component: ServiceComponent) {
        setSelectedComponent(component)
        fetchAvailableAdmins()
        setStep('admin')
    }

    function handleSelectAdmin(adminId: string) {
        if (selectedAdmins.includes(adminId)) {
            setSelectedAdmins(selectedAdmins.filter(id => id !== adminId))
        } else {
            setSelectedAdmins([...selectedAdmins, adminId])
        }
    }

    function handleConfirmAdmins() {
        if (selectedAdmins.length > 0) {
            setStep('calendar')
        } else {
            toast.error('Selecciona al menos un administrador')
        }
    }

    async function fetchCompanyUsers() {
        if (!clientId) return
        try {
            // Pass the target clientId to ensure we get users of the selected company, not the admin's own
            const res = await fetch(`/api/agenda/company-users?clientId=${clientId}`)
            const data = await res.json()
            setAvailableClientUsers(data.users || [])
            // Auto-select first user if any available
            if (data.users && data.users.length > 0) {
                setSelectedClientUserIds([data.users[0].id])
            }
        } catch (error) {
            toast.error('Error al cargar usuarios')
        }
    }

    function handleSelectClientUser(userId: string) {
        if (selectedClientUserIds.includes(userId)) {
            setSelectedClientUserIds(selectedClientUserIds.filter(id => id !== userId))
        } else {
            setSelectedClientUserIds([...selectedClientUserIds, userId])
        }
    }

    function handleConfirmClientUsers() {
        if (selectedClientUserIds.length > 0) {
            setStep('type')
        } else {
            toast.error('Selecciona al menos un usuario')
        }
    }

    function handleSelectDate(day: string) {
        setSelectedDate(day)
        setSelectedTime(null)
        setStep('time')
    }

    function handleSelectTime(time: string) {
        setSelectedTime(time)
    }

    async function createMeeting() {
        if (!selectedComponent || !selectedDate || !selectedTime || selectedAdmins.length === 0) {
            toast.error('Por favor completa todos los campos')
            return
        }

        setLoading(true)

        try {
            const res = await fetch('/api/agenda/meetings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    clientId,
                    serviceComponentId: selectedComponent.id,
                    meetingType: selectedComponent.name,
                    scheduledDate: selectedDate,
                    scheduledTime: selectedTime,
                    adminIds: selectedAdmins,
                    clientUserIds: selectedClientUserIds, // Added selected client users
                    isRecurring,
                    recurrenceType: isRecurring ? recurrenceType : undefined,
                    recurrenceCount: isRecurring ? recurrenceCount : undefined,
                }),
            })

            const data = await res.json()

            if (res.ok) {
                const count = data.meetingsCreated || 1
                toast.success(count > 1
                    ? `${count} reuniones agendadas exitosamente`
                    : 'Reunión agendada exitosamente')
                router.push('/dashboard/agenda')
            } else {
                toast.error(data.error || 'Error al agendar reunión')
            }
        } catch (error) {
            toast.error('Error al crear reunión')
        } finally {
            setLoading(false)
        }
    }

    const monthNames = [
        'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
        'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
    ]

    const dayNames = ['Do', 'Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sa']

    // Generate calendar grid
    function generateCalendarDays() {
        const year = currentMonth.getFullYear()
        const month = currentMonth.getMonth()
        const firstDay = new Date(year, month, 1)
        const lastDay = new Date(year, month + 1, 0)
        const startDayOfWeek = firstDay.getDay()
        const daysInMonth = lastDay.getDate()

        const days: (number | null)[] = []

        // Add empty slots for days before the first day
        for (let i = 0; i < startDayOfWeek; i++) {
            days.push(null)
        }

        // Add the actual days
        for (let day = 1; day <= daysInMonth; day++) {
            days.push(day)
        }

        return days
    }

    function isDayAvailable(day: number) {
        const dateStr = `${currentMonth.getFullYear()}-${String(currentMonth.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
        return availableDays.includes(dateStr)
    }

    function formatSelectedDate() {
        if (!selectedDate) return '...'
        const date = new Date(selectedDate + 'T12:00:00')
        const dayName = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'][date.getDay()]
        const day = date.getDate()
        const month = monthNames[date.getMonth()]
        return `${dayName}, ${day} de ${month}`
    }

    return (
        <DashboardLayout>
            <div className="min-h-screen bg-gray-50">
                {/* Step 0: Client Selection (Admin ONLY) */}
                {step === 'client' && userType === 'admin' && (
                    <div className="max-w-2xl mx-auto p-6">
                        <button
                            onClick={() => router.push('/dashboard/agenda')}
                            className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-6"
                        >
                            <ArrowLeft className="w-4 h-4" />
                            Volver a Agenda
                        </button>

                        <h1 className="text-2xl font-semibold mb-2">Seleccionar Cliente</h1>
                        <p className="text-gray-600 mb-6">Elige el cliente para el cual vas a programar la reunión</p>

                        <div className="mb-6 relative">
                            <Search className="absolute left-3 top-3.5 w-5 h-5 text-gray-400" />
                            <input
                                type="text"
                                placeholder="Buscar cliente por nombre o correo..."
                                value={clientSearch}
                                onChange={(e) => setClientSearch(e.target.value)}
                                className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition"
                            />
                        </div>

                        <div className="space-y-3">
                            {clients.length === 0 ? (
                                <div className="text-center py-12 text-gray-500 bg-white rounded-xl border border-gray-200">
                                    <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-gray-400" />
                                    Cargando clientes...
                                </div>
                            ) : filteredClients.length === 0 ? (
                                <div className="text-center py-12 text-gray-500 bg-white rounded-xl border border-gray-200">
                                    No se encontraron clientes con esa búsqueda
                                </div>
                            ) : (
                                filteredClients.map((client) => {
                                    const clientEmails = client.user_emails?.map((user) => user.email).join(', ')

                                    return (
                                        <button
                                            key={client.id}
                                            onClick={() => handleSelectClient(client)}
                                            className="w-full p-5 bg-white border border-gray-200 rounded-xl text-left transition hover:border-gray-400 hover:shadow-sm group flex items-center gap-4"
                                        >
                                            <div className="w-12 h-12 rounded-full bg-blue-50 flex items-center justify-center text-blue-600 font-bold shrink-0">
                                                {client.name.substring(0, 2).toUpperCase()}
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <div className="truncate font-medium text-gray-900" title={client.name}>
                                                    {client.name}
                                                </div>
                                                <div className="mt-1 flex min-w-0 items-center gap-2 text-sm text-gray-500">
                                                    <Users className="w-4 h-4 shrink-0" />
                                                    {clientEmails
                                                        ? (
                                                            <span className="block flex-1 truncate" title={clientEmails}>
                                                                {clientEmails}
                                                            </span>
                                                        )
                                                        : 'Sin correo asociado'
                                                    }
                                                </div>
                                            </div>
                                            <ChevronRight className="h-5 w-5 shrink-0 text-gray-400 group-hover:text-gray-600" />
                                        </button>
                                    )
                                })
                            )}
                        </div>
                    </div>
                )}

                {/* Step 1: Meeting Type Selection */}
                {step === 'type' && (
                    <div className="max-w-2xl mx-auto p-6">
                        <button
                            onClick={() => {
                                if (userType === 'admin') {
                                    setStep('client-users')
                                    setSelectedComponent(null)
                                } else {
                                    router.push('/dashboard/agenda')
                                }
                            }}
                            className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-6"
                        >
                            <ArrowLeft className="w-4 h-4" />
                            Volver a Agenda
                        </button>

                        <h1 className="text-2xl font-semibold mb-6">Selecciona el tipo de reunión</h1>

                        <div className="space-y-3">
                            {loadingComponents ? (
                                <>
                                    {[1, 2, 3].map((i) => (
                                        <div key={i} className="w-full p-5 bg-white border border-gray-200 rounded-xl animate-pulse">
                                            <div className="h-5 bg-gray-200 rounded w-1/3 mb-2"></div>
                                            <div className="h-4 bg-gray-100 rounded w-1/2"></div>
                                        </div>
                                    ))}
                                </>
                            ) : serviceComponents.length === 0 ? (
                                <div className="text-center py-12 text-gray-500 bg-white rounded-xl border border-gray-200">
                                    No hay tipos de reunión disponibles
                                </div>
                            ) : (
                                serviceComponents.map((component) => (
                                    <button
                                        key={component.id}
                                        onClick={() => handleSelectComponent(component)}
                                        className="w-full p-5 bg-white border border-gray-200 rounded-xl text-left transition hover:border-gray-400 hover:shadow-sm group"
                                    >
                                        <div className="flex items-center justify-between">
                                            <div>
                                                <div className="font-medium text-gray-900">{component.name}</div>
                                                <div className="text-sm text-gray-500 mt-1 flex items-center gap-2">
                                                    <Clock className="w-4 h-4" />
                                                    {meetingDuration}
                                                </div>
                                            </div>
                                            <ChevronRight className="w-5 h-5 text-gray-400 group-hover:text-gray-600" />
                                        </div>
                                    </button>
                                ))
                            )}

                            {/* Urgent Meeting Option - Always visible */}
                            {!loadingComponents && (
                                <button
                                    onClick={() => handleSelectComponent({
                                        id: 'urgent-meeting',
                                        name: 'Reunión Extemporanea Urgente',
                                        description: 'Reunión urgente fuera del plan regular',
                                        max_meetings_per_month: 99
                                    })}
                                    className="w-full p-5 bg-red-50 border border-red-200 rounded-xl text-left transition hover:border-red-400 hover:shadow-sm group"
                                >
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <div className="font-medium text-red-700">Reunión Extemporanea Urgente</div>
                                            <div className="text-sm text-red-500 mt-1 flex items-center gap-2">
                                                <Clock className="w-4 h-4" />
                                                {meetingDuration}
                                            </div>
                                        </div>
                                        <ChevronRight className="w-5 h-5 text-red-400 group-hover:text-red-600" />
                                    </div>
                                </button>
                            )}
                        </div>
                    </div>
                )}

                {/* Step 2: Admin Selection */}
                {step === 'admin' && (
                    <div className="max-w-2xl mx-auto p-6">
                        <button
                            onClick={() => {
                                setStep('type')
                                setSelectedComponent(null)
                                setSelectedAdmins([])
                            }}
                            className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-6"
                        >
                            <ArrowLeft className="w-4 h-4" />
                            Volver
                        </button>

                        <h1 className="text-2xl font-semibold mb-2">¿Con quién quieres la reunión?</h1>
                        <p className="text-gray-600 mb-6">Selecciona uno o más administradores</p>

                        <div className="space-y-3">
                            {availableAdmins.length === 0 ? (
                                <div className="text-center py-8 text-gray-500 bg-white rounded-xl border border-gray-200">
                                    No hay administradores disponibles
                                </div>
                            ) : (
                                availableAdmins.map((admin) => (
                                    <button
                                        key={admin.id}
                                        onClick={() => handleSelectAdmin(admin.id)}
                                        className={`w-full p-5 bg-white border rounded-xl text-left transition flex items-center gap-4 ${selectedAdmins.includes(admin.id)
                                            ? 'border-blue-500 bg-blue-50 ring-2 ring-blue-200'
                                            : 'border-gray-200 hover:border-gray-400'
                                            }`}
                                    >
                                        {admin.avatar_url ? (
                                            <img
                                                src={admin.avatar_url}
                                                alt={admin.name}
                                                className="w-12 h-12 rounded-full object-cover"
                                            />
                                        ) : (
                                            <div className="w-12 h-12 rounded-full bg-gray-200 flex items-center justify-center">
                                                <span className="text-gray-500 font-medium text-lg">
                                                    {admin.name.charAt(0).toUpperCase()}
                                                </span>
                                            </div>
                                        )}
                                        <div className="min-w-0 flex-1">
                                            <div className="truncate font-medium text-gray-900" title={admin.name}>
                                                {admin.name}
                                            </div>
                                            <div className="truncate text-sm text-gray-500" title={admin.email}>
                                                {admin.email}
                                            </div>
                                        </div>
                                        {selectedAdmins.includes(admin.id) && (
                                            <div className="w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center">
                                                <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                                </svg>
                                            </div>
                                        )}
                                    </button>
                                ))
                            )}
                        </div>

                        {selectedAdmins.length > 0 && (
                            <div className="mt-6">
                                <button
                                    onClick={handleConfirmAdmins}
                                    className="w-full py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition flex items-center justify-center gap-2"
                                >
                                    Continuar
                                    <ChevronRight className="w-5 h-5" />
                                </button>
                            </div>
                        )}
                    </div>
                )}

                {/* Step 3: Client Users Selection */}
                {step === 'client-users' && (
                    <div className="max-w-2xl mx-auto p-6">
                        <button
                            onClick={() => {
                                setStep('client')
                                setSelectedClientUserIds([])
                            }}
                            className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-6"
                        >
                            <ArrowLeft className="w-4 h-4" />
                            Volver
                        </button>

                        <h1 className="text-2xl font-semibold mb-2">¿Quiénes participarán?</h1>
                        <p className="text-gray-600 mb-6">Selecciona los usuarios que estarán en la reunión</p>

                        <div className="space-y-3">
                            {availableClientUsers.length === 0 ? (
                                <div className="text-center py-8 text-gray-500 bg-white rounded-xl border border-gray-200">
                                    No hay usuarios disponibles
                                </div>
                            ) : (
                                availableClientUsers.map((clientUser) => (
                                    <button
                                        key={clientUser.id}
                                        onClick={() => handleSelectClientUser(clientUser.id)}
                                        className={`w-full p-5 bg-white border rounded-xl text-left transition flex items-center gap-4 ${selectedClientUserIds.includes(clientUser.id)
                                            ? 'border-blue-500 bg-blue-50 ring-2 ring-blue-200'
                                            : 'border-gray-200 hover:border-gray-400'
                                            }`}
                                    >
                                        {clientUser.avatar_url ? (
                                            <img
                                                src={clientUser.avatar_url}
                                                alt={clientUser.name}
                                                className="w-12 h-12 rounded-full object-cover"
                                            />
                                        ) : (
                                            <div className="w-12 h-12 rounded-full bg-gray-200 flex items-center justify-center">
                                                <span className="text-gray-500 font-medium text-lg">
                                                    {clientUser.name.charAt(0).toUpperCase()}
                                                </span>
                                            </div>
                                        )}
                                        <div className="min-w-0 flex-1">
                                            <div className="truncate font-medium text-gray-900" title={clientUser.name}>
                                                {clientUser.name}
                                            </div>
                                            <div className="truncate text-sm text-gray-500" title={clientUser.email}>
                                                {clientUser.email}
                                            </div>
                                        </div>
                                        {selectedClientUserIds.includes(clientUser.id) && (
                                            <div className="w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center">
                                                <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                                </svg>
                                            </div>
                                        )}
                                    </button>
                                ))
                            )}
                        </div>

                        {selectedClientUserIds.length > 0 && (
                            <div className="mt-6">
                                <button
                                    onClick={handleConfirmClientUsers}
                                    className="w-full py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition flex items-center justify-center gap-2"
                                >
                                    Continuar
                                    <ChevronRight className="w-5 h-5" />
                                </button>
                            </div>
                        )}
                    </div>
                )}

                {/* Step 4 & 5: Calendar & Time Selection */}
                {(step === 'calendar' || step === 'time') && (
                    <div className="flex min-h-screen">
                        {/* Left Sidebar - Summary */}
                        <div className="w-80 bg-white border-r border-gray-200 p-6 flex-shrink-0">
                            <div className="sticky top-6">
                                <h2 className="text-xl font-semibold text-gray-900 mb-1">
                                    {selectedComponent?.name}
                                </h2>
                                <p className="text-gray-500 text-sm mb-8">
                                    Cita de {meetingDuration}
                                </p>

                                <div className="space-y-6">
                                    <div>
                                        <p className="text-sm text-gray-500 mb-1">Fecha seleccionada</p>
                                        <p className="font-medium text-gray-900">
                                            {formatSelectedDate()}
                                        </p>
                                    </div>

                                    <div>
                                        <p className="text-sm text-gray-500 mb-1">Hora seleccionada</p>
                                        <p className="font-medium text-gray-900">
                                            {selectedTime || '...'}
                                        </p>
                                    </div>

                                    {/* Recurring meeting options */}
                                    {selectedDate && selectedTime && (
                                        <div className="border-t pt-4">
                                            <label className="flex items-center gap-3 cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={isRecurring}
                                                    onChange={(e) => setIsRecurring(e.target.checked)}
                                                    className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                                                />
                                                <span className="text-sm font-medium text-gray-700">
                                                    Reunión recurrente
                                                </span>
                                            </label>

                                            {isRecurring && (
                                                <div className="mt-4 space-y-3">
                                                    <div>
                                                        <p className="text-sm text-gray-500 mb-2">Frecuencia</p>
                                                        <div className="px-3 py-2 border border-gray-200 rounded-lg text-sm bg-gray-50 text-gray-700">
                                                            Mensual
                                                        </div>
                                                    </div>
                                                    <div>
                                                        <p className="text-sm text-gray-500 mb-2">Número de meses</p>
                                                        <select
                                                            value={recurrenceCount}
                                                            onChange={(e) => setRecurrenceCount(parseInt(e.target.value))}
                                                            className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                        >
                                                            {[2, 3, 4, 6, 12].map(n => (
                                                                <option key={n} value={n}>{n} meses</option>
                                                            ))}
                                                        </select>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {selectedDate && selectedTime && (
                                    <button
                                        onClick={createMeeting}
                                        disabled={loading}
                                        className="w-full mt-8 py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition disabled:opacity-50 flex items-center justify-center gap-2"
                                    >
                                        {loading ? (
                                            <>
                                                <Loader2 className="w-4 h-4 animate-spin" />
                                                Agendando...
                                            </>
                                        ) : (
                                            'Confirmar Reunión'
                                        )}
                                    </button>
                                )}

                                <button
                                    onClick={() => {
                                        if (step === 'time') {
                                            setStep('calendar')
                                            setSelectedTime(null)
                                        } else {
                                            setStep('admin')
                                            setSelectedDate(null)
                                        }
                                    }}
                                    className="w-full mt-4 py-2 text-gray-600 hover:text-gray-900 text-sm"
                                >
                                    ← Volver
                                </button>
                            </div>
                        </div>

                        {/* Right Content - Calendar or Time Slots */}
                        <div className="flex-1 p-8">
                            {step === 'calendar' && (
                                <div className="max-w-lg">
                                    <h2 className="text-2xl font-semibold mb-6">Elige una Fecha</h2>

                                    {/* Month Navigation */}
                                    <div className="flex items-center justify-between mb-6">
                                        <p className="text-lg text-gray-700">
                                            {monthNames[currentMonth.getMonth()]} de {currentMonth.getFullYear()}
                                        </p>
                                        <div className="flex gap-2">
                                            <button
                                                onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1))}
                                                className="p-2 hover:bg-gray-100 rounded-lg transition"
                                            >
                                                <ChevronLeft className="w-5 h-5 text-gray-600" />
                                            </button>
                                            <button
                                                onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1))}
                                                className="p-2 hover:bg-gray-100 rounded-lg transition"
                                            >
                                                <ChevronRight className="w-5 h-5 text-gray-600" />
                                            </button>
                                        </div>
                                    </div>

                                    {/* Calendar Grid */}
                                    <div className="grid grid-cols-7 gap-1">
                                        {/* Day headers */}
                                        {dayNames.map((day) => (
                                            <div key={day} className="text-center text-sm text-gray-500 py-2 font-medium">
                                                {day}
                                            </div>
                                        ))}

                                        {/* Calendar days */}
                                        {generateCalendarDays().map((day, index) => {
                                            if (day === null) {
                                                return <div key={`empty-${index}`} className="aspect-square" />
                                            }

                                            const isAvailable = isDayAvailable(day)
                                            const dateStr = `${currentMonth.getFullYear()}-${String(currentMonth.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
                                            const isSelected = selectedDate === dateStr

                                            return (
                                                <button
                                                    key={day}
                                                    onClick={() => isAvailable && handleSelectDate(dateStr)}
                                                    disabled={!isAvailable}
                                                    className={`aspect-square flex items-center justify-center rounded-lg text-sm font-medium transition
                                                        ${isSelected
                                                            ? 'bg-gray-900 text-white'
                                                            : isAvailable
                                                                ? 'bg-gray-100 hover:bg-gray-200 text-gray-900 cursor-pointer'
                                                                : 'text-gray-300 cursor-default'
                                                        }`}
                                                >
                                                    {day}
                                                </button>
                                            )
                                        })}
                                    </div>
                                </div>
                            )}

                            {step === 'time' && (
                                <div className="max-w-md">
                                    <button
                                        onClick={() => setStep('calendar')}
                                        className="mb-4 p-2 hover:bg-gray-100 rounded-lg transition"
                                    >
                                        <ChevronLeft className="w-5 h-5 text-gray-600" />
                                    </button>

                                    <h2 className="text-2xl font-semibold mb-2">Elige una hora</h2>
                                    <p className="text-gray-600 mb-6">{formatSelectedDate()}</p>

                                    {loadingSlots ? (
                                        <div className="flex items-center justify-center py-12">
                                            <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
                                        </div>
                                    ) : (
                                        <div className="space-y-2">
                                            {timeSlots.filter(slot => slot.available).map((slot) => (
                                                <button
                                                    key={slot.time}
                                                    onClick={() => handleSelectTime(slot.time)}
                                                    className={`w-full py-3 px-4 border rounded-lg text-center transition font-medium
                                                        ${selectedTime === slot.time
                                                            ? 'bg-gray-900 text-white border-gray-900'
                                                            : 'bg-white border-gray-200 text-gray-900 hover:border-gray-400'
                                                        }`}
                                                >
                                                    {slot.time}
                                                </button>
                                            ))}

                                            {timeSlots.filter(slot => slot.available).length === 0 && (
                                                <div className="text-center py-8 text-gray-500">
                                                    No hay horarios disponibles para esta fecha
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </DashboardLayout>
    )
}
