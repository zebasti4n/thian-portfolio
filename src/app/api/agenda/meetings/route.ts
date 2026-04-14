/**
 * Meetings API
 * GET: List meetings for the current user (client or admin)
 * POST: Create a new meeting with Teams link and notifications
 */

import { NextRequest, NextResponse } from 'next/server'
import { getUserFromRequest } from '@/lib/supabase/server'
import { pool } from '@/lib/server/db'
import { createCalendarEvent, sendMeetingNotificationEmail, deleteCalendarEvent } from '@/lib/office365'
import { isInternalOnlyComponentName } from '@/lib/server/internal-components'

// Helper to check if a string is a valid UUID
function isValidUUID(str: string): boolean {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    return uuidRegex.test(str)
}

function formatDateParts(year: number, month: number, day: number): string {
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function addDaysToDateString(date: string, days: number): string {
    const [year, month, day] = date.split('-').map(Number)
    const next = new Date(year, month - 1, day + days)
    return formatDateParts(next.getFullYear(), next.getMonth() + 1, next.getDate())
}

function addMonthsToDateString(date: string, monthsToAdd: number): string {
    const [year, month, day] = date.split('-').map(Number)
    const next = new Date(year, month - 1 + monthsToAdd, day)
    return formatDateParts(next.getFullYear(), next.getMonth() + 1, next.getDate())
}

function addMinutesToTime(time: string, minutesToAdd: number): string {
    const [rawHours, rawMinutes, rawSeconds = '00'] = time.split(':')
    const hours = Number(rawHours)
    const minutes = Number(rawMinutes)
    const seconds = Number(rawSeconds)
    const totalMinutes = hours * 60 + minutes + minutesToAdd
    const normalizedMinutes = ((totalMinutes % (24 * 60)) + (24 * 60)) % (24 * 60)
    const nextHours = Math.floor(normalizedMinutes / 60)
    const nextMinutes = normalizedMinutes % 60

    return `${String(nextHours).padStart(2, '0')}:${String(nextMinutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

function buildBogotaDateTime(date: string, time: string): string {
    const normalizedTime = time.length === 5 ? `${time}:00` : time
    return `${date}T${normalizedTime}`
}

export async function GET(request: NextRequest) {
    try {
        const user = await getUserFromRequest()

        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const { searchParams } = new URL(request.url)
        const month = searchParams.get('month') // Format: YYYY-MM
        const requestedClientId = searchParams.get('clientId')

        // Get user type and related records
        const userResult = await pool.query(
            'SELECT user_type, client_id, company_id FROM users WHERE id = $1',
            [user.id]
        )

        const userData = userResult.rows[0]
        const isAdmin = userData?.user_type === 'admin' || userData?.user_type === 'administrador'

        console.log('[Meetings GET] User:', user.id, 'Type:', userData?.user_type, 'ClientId:', userData?.client_id)

        let clientId = userData?.client_id
        let resolvedRequestedClientId: string | null = null

        if (requestedClientId) {
            if (isValidUUID(requestedClientId)) {
                resolvedRequestedClientId = requestedClientId
            } else {
                const requestedClientLookup = await pool.query(
                    `SELECT id
                     FROM clients
                     WHERE (company_id = $1 OR id::text = $1)
                       AND COALESCE(is_active, true) = true
                     LIMIT 1`,
                    [requestedClientId]
                )

                if (requestedClientLookup.rows.length > 0) {
                    resolvedRequestedClientId = requestedClientLookup.rows[0].id
                }
            }
        }

        if (!clientId && !isAdmin) {
            // Strategy 1: Find client by main_contact_id or company_id (slug) in clients table
            const clientLookup = await pool.query(
                `SELECT id FROM clients 
                 WHERE (main_contact_id = $1 OR company_id = $2 OR id::text = $2) 
                   AND COALESCE(is_active, true) = true 
                 LIMIT 1`,
                [user.id, userData?.company_id]
            )

            if (clientLookup.rows.length > 0) {
                clientId = clientLookup.rows[0].id
                console.log('[Meetings GET] Resolved clientId via clients table:', clientId)
            } else if (userData?.company_id) {
                // Strategy 2: Fallback via company group
                const fallbackLookup = await pool.query(
                    `SELECT client_id FROM users 
                     WHERE company_id = $1 AND client_id IS NOT NULL 
                     LIMIT 1`,
                    [userData.company_id]
                )
                if (fallbackLookup.rows.length > 0) {
                    clientId = fallbackLookup.rows[0].client_id
                    console.log('[Meetings GET] Resolved clientId via neighbor user:', clientId)
                }
            }
        }

        let query: string
        let params: any[]

        if (isAdmin) {
            if (resolvedRequestedClientId) {
                query = `
                    SELECT
                        m.*,
                        c.name as client_name,
                        sc.name as service_component_name,
                        u.name as admin_host_name
                    FROM meetings m
                    LEFT JOIN clients c ON m.client_id = c.id
                    LEFT JOIN service_components sc ON m.service_component_id = sc.id
                    LEFT JOIN users u ON m.admin_host_id = u.id
                    WHERE m.client_id = $1
                      AND m.status != 'cancelled'
                      ${month ? `AND TO_CHAR(m.scheduled_date, 'YYYY-MM') = $2` : ''}
                    ORDER BY m.scheduled_date, m.scheduled_time
                `
                params = month ? [resolvedRequestedClientId, month] : [resolvedRequestedClientId]
            } else {
                // Admins see meetings where they are the host
                query = `
                    SELECT 
                        m.*,
                        c.name as client_name,
                        sc.name as service_component_name
                    FROM meetings m
                    LEFT JOIN clients c ON m.client_id = c.id
                    LEFT JOIN service_components sc ON m.service_component_id = sc.id
                    WHERE m.admin_host_id = $1
                      AND m.status != 'cancelled'
                      ${month ? `AND TO_CHAR(m.scheduled_date, 'YYYY-MM') = $2` : ''}
                    ORDER BY m.scheduled_date, m.scheduled_time
                `
                params = month ? [user.id, month] : [user.id]
            }
        } else {
            // Clients see their own meetings
            if (!clientId) {
                console.log('[Meetings GET] No clientId found for user')
                return NextResponse.json({ meetings: [] })
            }

            console.log('[Meetings GET] Fetching meetings for client:', clientId)

            query = `
                SELECT 
                    m.*,
                    sc.name as service_component_name,
                    u.name as admin_host_name
                FROM meetings m
                LEFT JOIN service_components sc ON m.service_component_id = sc.id
                LEFT JOIN users u ON m.admin_host_id = u.id
                WHERE m.client_id = $1
                  AND m.status != 'cancelled'
                  AND (sc.name IS NULL OR TRIM(sc.name) = '' OR sc.name !~* 'comit[eé]\\s+interno')
                  ${month ? `AND TO_CHAR(m.scheduled_date, 'YYYY-MM') = $2` : ''}
                ORDER BY m.scheduled_date, m.scheduled_time
            `
            params = month ? [clientId, month] : [clientId]
        }

        const result = await pool.query(query, params)
        console.log('[Meetings GET] Found', result.rows.length, 'meetings')

        return NextResponse.json({ meetings: result.rows })
    } catch (error) {
        console.error('Get meetings error:', error)
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
}

export async function POST(request: NextRequest) {
    try {
        const user = await getUserFromRequest()

        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const body = await request.json()
        let {
            clientId,
            serviceComponentId,
            meetingType,
            scheduledDate,
            scheduledTime,
            durationMinutes = 60,
            adminIds, // Array of admin user IDs
            clientUserIds = [], // NEW: Array of selected client user IDs
            notes,
            isRecurring = false,
            recurrenceType = 'weekly', // 'weekly', 'biweekly', 'monthly'
            recurrenceCount = 1,
        } = body

        // Handle urgent meeting (not linked to a service component)
        if (serviceComponentId === 'urgent-meeting') {
            serviceComponentId = null
        }

        // Resolve clientId (handle slugs or authenticated user default)
        if (!clientId) {
            const userResult = await pool.query(
                'SELECT client_id, company_id FROM users WHERE id = $1',
                [user.id]
            )
            const userData = userResult.rows[0]
            clientId = userData?.client_id || userData?.company_id
        }

        if (clientId && !isValidUUID(clientId)) {
            console.log(`[Meetings POST] Attempting to resolve non-UUID clientId: ${clientId}`)
            const clientLookup = await pool.query(
                `SELECT id FROM clients 
                 WHERE (company_id = $1 OR id::text = $1) 
                   AND COALESCE(is_active, true) = true 
                 LIMIT 1`,
                [clientId]
            )
            if (clientLookup.rows.length > 0) {
                clientId = clientLookup.rows[0].id
                console.log(`[Meetings POST] Resolved to UUID: ${clientId}`)
            }
        }

        console.log('[Meetings POST] Creating meeting for client:', clientId, 'Service:', meetingType, 'Recurring:', isRecurring)
        console.log('[Meetings POST] Selected client users:', clientUserIds)

        // Calculate all dates for recurring meetings
        function getRecurringDates(startDate: string, type: string, count: number): string[] {
            const dates: string[] = [startDate]
            if (!isRecurring || count <= 1) return dates

            for (let i = 1; i < count; i++) {
                if (type === 'weekly') {
                    dates.push(addDaysToDateString(startDate, i * 7))
                } else if (type === 'biweekly') {
                    dates.push(addDaysToDateString(startDate, i * 14))
                } else if (type === 'monthly') {
                    dates.push(addMonthsToDateString(startDate, i))
                }
            }
            return dates
        }

        const meetingDates = getRecurringDates(scheduledDate, recurrenceType, recurrenceCount)
        console.log('[Meetings POST] Meeting dates:', meetingDates)

        // Validate required fields (serviceComponentId is optional for urgent meetings)
        if (!clientId || !scheduledDate || !scheduledTime || !adminIds?.length) {
            console.log('[Meetings POST] Missing fields - clientId:', clientId, 'scheduledDate:', scheduledDate, 'scheduledTime:', scheduledTime, 'adminIds:', adminIds)
            return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
        }

        if (serviceComponentId) {
            const componentResult = await pool.query(
                'SELECT id, name FROM service_components WHERE id = $1 LIMIT 1',
                [serviceComponentId]
            )

            const componentName = componentResult.rows[0]?.name || meetingType
            if (isInternalOnlyComponentName(componentName)) {
                return NextResponse.json(
                    { error: 'Este componente es interno y no se puede agendar desde el portal.' },
                    { status: 400 }
                )
            }
        } else if (isInternalOnlyComponentName(meetingType)) {
            return NextResponse.json(
                { error: 'Este componente es interno y no se puede agendar desde el portal.' },
                { status: 400 }
            )
        }

        // Check meeting limit (skip for urgent meetings or if function doesn't exist)
        if (serviceComponentId) {
            try {
                const canBook = await pool.query(
                    'SELECT check_meeting_limit($1, $2, $3) as can_book',
                    [clientId, serviceComponentId, scheduledDate]
                )
                console.log('[Meetings POST] Meeting limit check result:', canBook.rows[0]?.can_book)

                // Only block if explicitly false (allow if null/undefined or true)
                if (canBook.rows[0]?.can_book === false) {
                    return NextResponse.json(
                        { error: 'Has alcanzado el límite mensual de reuniones para este servicio' },
                        { status: 400 }
                    )
                }
            } catch (limitError) {
                // If the function doesn't exist, skip the check
                console.log('[Meetings POST] Meeting limit check skipped:', limitError)
            }
        }

        // Primary admin is the first one in the list
        const primaryAdminId = adminIds[0]

        // Get client details including email for meeting invitation
        const clientResult = await pool.query(
            'SELECT id, name FROM clients WHERE id = $1',
            [clientId]
        )
        const clientName = clientResult.rows[0]?.name || 'Client'

        // Get ONLY selected client users to add as attendees
        let clientUsers: any[] = []
        if (clientUserIds && clientUserIds.length > 0) {
            const clientUsersResult = await pool.query(
                'SELECT id, name, email FROM users WHERE id = ANY($1)',
                [clientUserIds]
            )
            clientUsers = clientUsersResult.rows
        }

        // Get admin attendees
        const adminsResult = await pool.query(
            'SELECT id, name, email FROM users WHERE id = ANY($1)',
            [adminIds]
        )

        const adminAttendees = adminsResult.rows

        console.log('[Meetings POST] Admin attendees:', adminAttendees.length, 'Client users:', clientUsers.length)

        // Combine all attendees - admins and client users
        const allAttendees = [
            ...adminAttendees.map((att) => ({
                emailAddress: {
                    address: att.email,
                    name: att.name,
                },
                type: 'required' as const,
            })),
            ...clientUsers.filter(u => u.email).map((u) => ({
                emailAddress: {
                    address: u.email,
                    name: u.name,
                },
                type: 'required' as const,
            })),
        ]

        // Create meetings for all dates (single or recurring)
        const createdMeetings = []
        let firstWebLink = ''

        for (let i = 0; i < meetingDates.length; i++) {
            const meetingDate = meetingDates[i]

            // Create event in Office 365 calendar with Teams meeting enabled
            const eventStart = buildBogotaDateTime(meetingDate, scheduledTime)
            const eventEnd = buildBogotaDateTime(meetingDate, addMinutesToTime(scheduledTime, durationMinutes))

            const recurringLabel = isRecurring && meetingDates.length > 1 ? ` (${i + 1}/${meetingDates.length})` : ''

            const calendarEvent = {
                subject: `${meetingType} - ${clientName}${recurringLabel}`,
                start: {
                    dateTime: eventStart,
                    timeZone: 'America/Bogota',
                },
                end: {
                    dateTime: eventEnd,
                    timeZone: 'America/Bogota',
                },
                attendees: allAttendees,
                body: {
                    contentType: 'HTML' as const,
                    content: notes || `<p>Reunión agendada a través del portal ScaleHackerLab.</p><p><strong>Tipo:</strong> ${meetingType}</p><p><strong>Cliente:</strong> ${clientName}</p>${isRecurring ? `<p><strong>Serie:</strong> Reunión ${i + 1} de ${meetingDates.length}</p>` : ''}`,
                },
                // Enable Teams meeting
                isOnlineMeeting: true,
                onlineMeetingProvider: 'teamsForBusiness' as const,
            }

            console.log(`[Meetings POST] Creating Office 365 event ${i + 1}/${meetingDates.length} for ${meetingDate}...`)
            const office365Event = await createCalendarEvent(primaryAdminId, calendarEvent)

            if (i === 0) {
                firstWebLink = office365Event.webLink
            }

            // Save meeting to database
            const insertResult = await pool.query(
                `INSERT INTO meetings (
                    client_id,
                    service_component_id,
                    meeting_type,
                    scheduled_date,
                    scheduled_time,
                    duration_minutes,
                    status,
                    office365_event_id,
                    admin_host_id,
                    attendees,
                    notes,
                    created_by
                )
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
                RETURNING *`,
                [
                    clientId,
                    serviceComponentId,
                    meetingType,
                    meetingDate,
                    scheduledTime,
                    durationMinutes,
                    'scheduled',
                    office365Event.id,
                    primaryAdminId,
                    JSON.stringify([...adminAttendees, ...clientUsers]),
                    notes,
                    user.id,
                ]
            )

            createdMeetings.push(insertResult.rows[0])
        }

        console.log(`[Meetings POST] Created ${createdMeetings.length} meeting(s)`)

        // Create notification for ALL selected admins
        const meetingCountText = createdMeetings.length > 1
            ? `${createdMeetings.length} reuniones recurrentes`
            : 'Nueva reunión agendada'

        console.log('[Meetings POST] About to create notifications for admins:', adminAttendees.length, 'admins')
        console.log('[Meetings POST] Admin attendees:', JSON.stringify(adminAttendees.map(a => ({ id: a.id, name: a.name }))))

        for (const admin of adminAttendees) {
            try {
                console.log(`[Meetings POST] Creating notification for admin ${admin.id} (${admin.name})`)
                await pool.query(
                    `INSERT INTO notifications (user_id, title, message, type, link)
                     VALUES ($1, $2, $3, $4, $5)`,
                    [
                        admin.id,
                        meetingCountText,
                        `${meetingType} con ${clientName} - ${createdMeetings.length > 1 ? `Primera: ${scheduledDate}` : scheduledDate} a las ${scheduledTime}`,
                        'meeting',
                        `/dashboard/agenda`
                    ]
                )
                console.log(`[Meetings POST] ✓ Notification created successfully for admin ${admin.id}`)

                // Send email notification to admin
                console.log(`[Meetings POST] Sending email to admin ${admin.email}`)
                await sendMeetingNotificationEmail(
                    primaryAdminId,
                    admin.email,
                    admin.name,
                    {
                        meetingType,
                        clientName,
                        scheduledDate,
                        scheduledTime,
                        teamsLink: firstWebLink,
                        isRecurring,
                        meetingCount: createdMeetings.length,
                    }
                )
            } catch (notifError) {
                console.error(`[Meetings POST] ✗ Failed to create notification/email for admin ${admin.id}:`, notifError)
            }
        }

        console.log('[Meetings POST] Finished creating admin notifications and emails')

        // Create notification for client users
        for (const clientUser of clientUsers) {
            try {
                await pool.query(
                    `INSERT INTO notifications (user_id, title, message, type, link)
                     VALUES ($1, $2, $3, $4, $5)`,
                    [
                        clientUser.id,
                        createdMeetings.length > 1 ? 'Reuniones recurrentes agendadas' : 'Reunión confirmada',
                        createdMeetings.length > 1
                            ? `Se han agendado ${createdMeetings.length} reuniones de ${meetingType}. Revisa tu correo para los enlaces de Teams.`
                            : `Tu ${meetingType} ha sido agendada para el ${scheduledDate} a las ${scheduledTime}. Revisa tu correo para el enlace de Teams.`,
                        'meeting',
                        `/dashboard/agenda`
                    ]
                )
            } catch (notifError) {
                console.error('[Meetings POST] Failed to create client notification:', notifError)
            }
        }

        return NextResponse.json({
            success: true,
            meeting: createdMeetings[0],
            meetingsCreated: createdMeetings.length,
            calendarLink: firstWebLink,
        })
    } catch (error) {
        console.error('Create meeting error:', error)
        return NextResponse.json(
            { error: error instanceof Error ? error.message : 'Internal server error' },
            { status: 500 }
        )
    }
}

export async function DELETE(request: NextRequest) {
    try {
        const user = await getUserFromRequest()

        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        // Verify user is an admin
        const userResult = await pool.query(
            'SELECT user_type FROM users WHERE id = $1',
            [user.id]
        )
        const userData = userResult.rows[0]
        const isAdmin = userData?.user_type === 'admin' || userData?.user_type === 'administrador'

        if (!isAdmin) {
            return NextResponse.json({ error: 'Solo los administradores pueden cancelar reuniones' }, { status: 403 })
        }

        const { searchParams } = new URL(request.url)
        const meetingId = searchParams.get('meetingId')

        if (!meetingId) {
            return NextResponse.json({ error: 'Meeting ID required' }, { status: 400 })
        }

        // Get the meeting to find its Office 365 event ID
        const meetingResult = await pool.query(
            'SELECT id, office365_event_id, admin_host_id, meeting_type, client_id, scheduled_date, scheduled_time FROM meetings WHERE id = $1',
            [meetingId]
        )

        if (meetingResult.rows.length === 0) {
            return NextResponse.json({ error: 'Meeting not found' }, { status: 404 })
        }

        const meeting = meetingResult.rows[0]

        // Cancel the Office 365 calendar event if it exists
        if (meeting.office365_event_id && meeting.admin_host_id) {
            try {
                await deleteCalendarEvent(meeting.admin_host_id, meeting.office365_event_id)
                console.log(`[Meetings DELETE] Cancelled O365 event ${meeting.office365_event_id}`)
            } catch (calError) {
                console.error('[Meetings DELETE] Failed to cancel O365 event:', calError)
                // Continue even if O365 deletion fails
            }
        }

        // Update meeting status to cancelled
        await pool.query(
            `UPDATE meetings SET status = 'cancelled', updated_at = NOW() WHERE id = $1`,
            [meetingId]
        )

        console.log(`[Meetings DELETE] Meeting ${meetingId} cancelled by admin ${user.id}`)

        return NextResponse.json({ success: true, message: 'Reunión cancelada exitosamente' })
    } catch (error) {
        console.error('Delete meeting error:', error)
        return NextResponse.json(
            { error: error instanceof Error ? error.message : 'Internal server error' },
            { status: 500 }
        )
    }
}
