'use client'

/**
 * Agenda Widget for Dashboard Home
 * Shows upcoming meeting with calendar badge design
 */

import { useState, useEffect } from 'react'
import { Clock, Calendar } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'

interface Meeting {
    id: string
    meeting_type: string
    scheduled_date: string
    scheduled_time: string
    admin_host_name?: string
    client_name?: string
    teams_link?: string
}

export default function AgendaWidget({ clientId }: { clientId?: string }) {
    const router = useRouter()
    const t = useTranslations('dashboard.agenda')
    const [nextMeeting, setNextMeeting] = useState<Meeting | null>(null)
    const [loading, setLoading] = useState(true)
    const [userType, setUserType] = useState<'client' | 'admin'>('client')

    useEffect(() => {
        setLoading(true)
        fetchNextMeeting()
        checkUserType()
    }, [clientId])

    async function checkUserType() {
        try {
            const res = await fetch('/api/user/profile')
            const data = await res.json()
            const type = data.user?.userType || data.userType || 'client'
            setUserType(type === 'admin' || type === 'administrador' ? 'admin' : 'client')
        } catch (error) {
            console.error('Error fetching user type:', error)
        }
    }

    async function fetchNextMeeting() {
        try {
            const query = clientId ? `?clientId=${encodeURIComponent(clientId)}` : ''
            const res = await fetch(`/api/agenda/meetings${query}`)
            const data = await res.json()
            const meetings = data.meetings || []

            // Find next upcoming meeting
            const now = new Date()
            const upcoming = meetings
                .filter((m: Meeting) => {
                    const dateStr = m.scheduled_date.split('T')[0]
                    const meetingDateTime = new Date(`${dateStr}T${m.scheduled_time}`)
                    return meetingDateTime > now
                })
                .sort((a: Meeting, b: Meeting) => {
                    const dateA = new Date(`${a.scheduled_date.split('T')[0]}T${a.scheduled_time}`)
                    const dateB = new Date(`${b.scheduled_date.split('T')[0]}T${b.scheduled_time}`)
                    return dateA.getTime() - dateB.getTime()
                })

            setNextMeeting(upcoming[0] || null)
        } catch (error) {
            console.error('Error fetching meetings:', error)
        } finally {
            setLoading(false)
        }
    }

    // Month names are handled via translations

    if (loading) {
        return (
            <div className="dashboard-card h-full min-h-[360px] p-6 animate-pulse md:min-h-[380px] md:p-7">
                <div className="h-6 bg-gray-200 dark:bg-slate-700 rounded w-1/2 mb-4"></div>
                <div className="h-4 bg-gray-200 dark:bg-slate-700 rounded w-3/4"></div>
            </div>
        )
    }

    return (
        <div className="dashboard-card group flex h-full min-h-[360px] flex-col p-6 transition-all duration-500 md:min-h-[380px] md:p-7">
            {/* Header */}
            <div className="mb-5 flex items-center justify-between">
                <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                    <div
                        className="dashboard-muted-surface rounded-xl p-2 shadow-inner transition-colors duration-500 group-hover:text-white"
                        style={{ backgroundColor: 'color-mix(in srgb, var(--brand-primary) 12%, white)' }}
                    >
                        <Clock size={16} style={{ color: 'var(--brand-primary)' }} />
                    </div>
                    <span>{t('title')}</span>
                </div>
            </div>

            {/* Content */}
            {nextMeeting ? (
                <div className="flex-1 flex flex-col justify-center">
                    <div className="flex items-start gap-5">
                        {/* Calendar Badge */}
                        <div className="flex-shrink-0">
                            <div
                                className="rounded-2xl overflow-hidden shadow-lg"
                                style={{
                                    border: '1px solid color-mix(in srgb, var(--brand-secondary) 16%, white)',
                                }}
                            >
                                <div
                                    className="px-4 py-1 text-[10px] font-black text-white uppercase tracking-wider text-center"
                                    style={{ backgroundColor: 'var(--brand-primary)' }}
                                >
                                    {t(`months.${new Date(nextMeeting.scheduled_date).getMonth()}`)}
                                </div>
                                <div className="px-4 py-2 text-center" style={{ backgroundColor: 'var(--card)' }}>
                                    <div className="text-3xl font-black text-slate-900 dark:text-white">
                                        {new Date(nextMeeting.scheduled_date).getDate()}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Meeting Info */}
                        <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1.5">
                                <span className="text-xs text-slate-500 dark:text-slate-400">{t('event')}</span>
                                <span
                                    className="flex items-center gap-1 text-xs font-medium"
                                    style={{ color: 'var(--brand-primary)' }}
                                >
                                    <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ backgroundColor: 'var(--brand-primary)' }}></span>
                                    {nextMeeting.meeting_type.length > 20
                                        ? nextMeeting.meeting_type.substring(0, 18) + '...'
                                        : nextMeeting.meeting_type}
                                </span>
                            </div>

                            {/* Time */}
                            <div className="flex items-baseline gap-1 mb-3">
                                <span className="text-4xl font-black text-slate-900 dark:text-white tracking-tighter">
                                    {nextMeeting.scheduled_time.substring(0, 5)}
                                </span>
                                <span className="text-xs font-medium text-slate-400 uppercase">
                                    {parseInt(nextMeeting.scheduled_time.substring(0, 2)) >= 12 ? 'PM' : 'AM'}
                                </span>
                            </div>

                            {/* Attendee */}
                            <div className="flex items-center gap-2">
                                <div
                                    className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white"
                                    style={{ backgroundColor: 'var(--brand-primary)' }}
                                >
                                    {userType === 'admin' && nextMeeting.client_name
                                        ? nextMeeting.client_name.substring(0, 2).toUpperCase()
                                        : nextMeeting.admin_host_name?.substring(0, 2).toUpperCase() || 'MT'
                                    }
                                </div>
                                <span className="text-sm text-slate-600 dark:text-slate-300 truncate">
                                    {userType === 'admin' ? nextMeeting.client_name : nextMeeting.admin_host_name}
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Teams Button */}
                    <button
                        onClick={() => {
                            if (nextMeeting.teams_link) {
                                window.open(nextMeeting.teams_link, '_blank')
                            } else {
                                router.push('/dashboard/agenda')
                            }
                        }}
                        className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold text-white transition-all hover:opacity-90"
                        style={{ backgroundColor: 'var(--brand-primary)' }}
                    >
                        <Calendar className="w-4 h-4" />
                        {t('viewAgenda')}
                    </button>
                </div>
            ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-center py-6">
                    <div
                        className="w-16 h-16 rounded-2xl flex items-center justify-center mb-4"
                        style={{ backgroundColor: 'color-mix(in srgb, var(--brand-primary) 12%, white)' }}
                    >
                        <Clock className="w-8 h-8" style={{ color: 'var(--brand-primary)' }} />
                    </div>
                    <p className="text-slate-500 dark:text-slate-400 text-sm mb-4">{t('noMeetings')}</p>
                    {userType === 'client' && (
                        <button
                            onClick={() => router.push('/dashboard/agenda/book')}
                            className="px-5 py-2.5 text-white rounded-xl text-sm font-semibold transition-all hover:opacity-90"
                            style={{ backgroundColor: 'var(--brand-primary)' }}
                        >
                            {t('bookMeeting')}
                        </button>
                    )}
                </div>
            )}
        </div>
    )
}
