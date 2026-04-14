/**
 * Microsoft Graph API Client for Office 365 Calendar Integration
 * Handles OAuth authentication and calendar event operations
 */

import { pool } from '@/lib/server/db'

interface CalendarEvent {
    subject: string
    start: {
        dateTime: string // ISO 8601 format
        timeZone: string
    }
    end: {
        dateTime: string
        timeZone: string
    }
    attendees?: Array<{
        emailAddress: {
            address: string
            name?: string
        }
        type: 'required' | 'optional'
    }>
    body?: {
        contentType: 'HTML' | 'Text'
        content: string
    }
    // Teams meeting support
    isOnlineMeeting?: boolean
    onlineMeetingProvider?: 'teamsForBusiness' | 'skypeForBusiness' | 'skypeForConsumer'
}

interface TokenResponse {
    access_token: string
    refresh_token?: string
    expires_in: number // seconds
    token_type: string
}

const MICROSOFT_GRAPH_API = 'https://graph.microsoft.com/v1.0'
const TENANT_ID = process.env.MICROSOFT_TENANT_ID || 'common'
const MICROSOFT_TOKEN_URL = `https://login.microsoftonline.com/${TENANT_ID}/oauth2/v2.0/token`

/**
 * Get OAuth authorization URL for admin to connect their Office 365 calendar
 */
export function getAuthorizationUrl(redirectUri: string): string {
    const params = new URLSearchParams({
        client_id: process.env.MICROSOFT_CLIENT_ID!,
        response_type: 'code',
        redirect_uri: redirectUri,
        scope: 'offline_access User.Read Calendars.ReadWrite',
        response_mode: 'query',
    })

    const tenantId = process.env.MICROSOFT_TENANT_ID || 'common'
    return `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/authorize?${params.toString()}`
}

/**
 * Exchange authorization code for access and refresh tokens
 */
export async function exchangeCodeForTokens(code: string, redirectUri: string): Promise<TokenResponse> {
    const params = new URLSearchParams({
        client_id: process.env.MICROSOFT_CLIENT_ID!,
        client_secret: process.env.MICROSOFT_CLIENT_SECRET!,
        code,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
    })

    const response = await fetch(MICROSOFT_TOKEN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params.toString(),
    })

    if (!response.ok) {
        const error = await response.text()
        throw new Error(`Failed to exchange code: ${error}`)
    }

    return response.json()
}

/**
 * Refresh an expired access token using the refresh token
 */
export async function refreshAccessToken(refreshToken: string): Promise<TokenResponse> {
    const params = new URLSearchParams({
        client_id: process.env.MICROSOFT_CLIENT_ID!,
        client_secret: process.env.MICROSOFT_CLIENT_SECRET!,
        refresh_token: refreshToken,
        grant_type: 'refresh_token',
    })

    const response = await fetch(MICROSOFT_TOKEN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params.toString(),
    })

    if (!response.ok) {
        const error = await response.text()
        throw new Error(`Failed to refresh token: ${error}`)
    }

    return response.json()
}

/**
 * Get valid access token for a user, refreshing if necessary
 */
async function getValidAccessToken(userId: string): Promise<string> {
    const result = await pool.query(
        `SELECT office365_access_token, office365_refresh_token, office365_token_expires_at
         FROM admin_calendar_config
         WHERE user_id = $1 AND is_enabled = true`,
        [userId]
    )

    if (result.rows.length === 0) {
        throw new Error('Office 365 not connected for this user')
    }

    const { office365_access_token, office365_refresh_token, office365_token_expires_at } = result.rows[0]

    // Check if token is expired (with 5 minute buffer)
    const now = new Date()
    const expiresAt = new Date(office365_token_expires_at)
    const bufferTime = 5 * 60 * 1000 // 5 minutes in milliseconds

    if (expiresAt.getTime() - now.getTime() < bufferTime) {
        // Token expired or about to expire, refresh it
        const newTokens = await refreshAccessToken(office365_refresh_token)
        const new_expires_at = new Date(Date.now() + newTokens.expires_in * 1000)

        await pool.query(
            `UPDATE admin_calendar_config
             SET office365_access_token = $1,
                 office365_token_expires_at = $2,
                 updated_at = NOW()
             WHERE user_id = $3`,
            [newTokens.access_token, new_expires_at, userId]
        )

        return newTokens.access_token
    }

    return office365_access_token
}

/**
 * Create a new calendar event in the admin's Office 365 calendar
 */
export async function createCalendarEvent(
    userId: string,
    event: CalendarEvent
): Promise<{ id: string; webLink: string }> {
    const accessToken = await getValidAccessToken(userId)

    const response = await fetch(`${MICROSOFT_GRAPH_API}/me/calendar/events`, {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(event),
    })

    if (!response.ok) {
        const error = await response.text()
        throw new Error(`Failed to create calendar event: ${error}`)
    }

    const result = await response.json()
    return {
        id: result.id,
        webLink: result.webLink,
    }
}

/**
 * Delete a calendar event from Office 365
 */
export async function deleteCalendarEvent(userId: string, eventId: string): Promise<void> {
    const accessToken = await getValidAccessToken(userId)

    const response = await fetch(`${MICROSOFT_GRAPH_API}/me/calendar/events/${eventId}`, {
        method: 'DELETE',
        headers: {
            Authorization: `Bearer ${accessToken}`,
        },
    })

    if (!response.ok && response.status !== 404) {
        const error = await response.text()
        throw new Error(`Failed to delete calendar event: ${error}`)
    }
}

/**
 * Get user's calendar events for a date range (optional, for future sync)
 */
export async function getCalendarEvents(
    userId: string,
    startDate: Date,
    endDate: Date
): Promise<any[]> {
    const accessToken = await getValidAccessToken(userId)

    const params = new URLSearchParams({
        startDateTime: startDate.toISOString(),
        endDateTime: endDate.toISOString(),
    })

    const response = await fetch(
        `${MICROSOFT_GRAPH_API}/me/calendar/calendarView?${params.toString()}`,
        {
            headers: {
                Authorization: `Bearer ${accessToken}`,
            },
        }
    )

    if (!response.ok) {
        const error = await response.text()
        throw new Error(`Failed to get calendar events: ${error}`)
    }

    const result = await response.json()
    return result.value || []
}

/**
 * Save OAuth tokens to database after successful authentication
 */
export async function saveOAuthTokens(
    userId: string,
    tokens: TokenResponse
): Promise<void> {
    const expiresAt = new Date(Date.now() + tokens.expires_in * 1000)

    await pool.query(
        `INSERT INTO admin_calendar_config (
            user_id,
            office365_access_token,
            office365_refresh_token,
            office365_token_expires_at,
            is_enabled,
            updated_at
        )
        VALUES ($1, $2, $3, $4, true, NOW())
        ON CONFLICT (user_id)
        DO UPDATE SET
            office365_access_token = EXCLUDED.office365_access_token,
            office365_refresh_token = EXCLUDED.office365_refresh_token,
            office365_token_expires_at = EXCLUDED.office365_token_expires_at,
            is_enabled = true,
            updated_at = NOW()`,
        [userId, tokens.access_token, tokens.refresh_token, expiresAt]
    )
}

/**
 * Send meeting notification email to admin using Microsoft Graph Mail API
 */
export async function sendMeetingNotificationEmail(
    senderUserId: string,
    recipientEmail: string,
    recipientName: string,
    meetingDetails: {
        meetingType: string
        clientName: string
        scheduledDate: string
        scheduledTime: string
        teamsLink?: string
        isRecurring?: boolean
        meetingCount?: number
    }
): Promise<void> {
    try {
        const accessToken = await getValidAccessToken(senderUserId)

        const { meetingType, clientName, scheduledDate, scheduledTime, teamsLink, isRecurring, meetingCount } = meetingDetails

        // Format date for display
        const dateObj = new Date(scheduledDate + 'T00:00:00')
        const formattedDate = dateObj.toLocaleDateString('es-CO', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        })

        const recurringText = isRecurring && meetingCount && meetingCount > 1
            ? `<p><strong>📅 Serie:</strong> ${meetingCount} reuniones mensuales</p>`
            : ''

        const teamsLinkHtml = teamsLink
            ? `<p><a href="${teamsLink}" style="background-color: #6264A7; color: white; padding: 10px 20px; text-decoration: none; border-radius: 4px;">Unirse a la reunión de Teams</a></p>`
            : ''

        const htmlContent = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #333;">Nueva Reunión Agendada 📅</h2>
                <div style="background-color: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0;">
                    <p><strong>📋 Tipo:</strong> ${meetingType}</p>
                    <p><strong>👤 Cliente:</strong> ${clientName}</p>
                    <p><strong>📆 Fecha:</strong> ${formattedDate}</p>
                    <p><strong>🕐 Hora:</strong> ${scheduledTime}</p>
                    ${recurringText}
                </div>
                ${teamsLinkHtml}
                <p style="color: #666; font-size: 12px; margin-top: 20px;">
                    Esta reunión fue agendada a través del portal ScaleHackerLab.
                </p>
            </div>
        `

        const subject = isRecurring && meetingCount && meetingCount > 1
            ? `Nueva serie de ${meetingCount} reuniones: ${meetingType} - ${clientName}`
            : `Nueva Reunión: ${meetingType} - ${clientName}`

        const emailPayload = {
            message: {
                subject,
                body: {
                    contentType: 'HTML',
                    content: htmlContent,
                },
                toRecipients: [
                    {
                        emailAddress: {
                            address: recipientEmail,
                            name: recipientName,
                        },
                    },
                ],
            },
            saveToSentItems: false, // Don't pollute sent items
        }

        const response = await fetch(`${MICROSOFT_GRAPH_API}/me/sendMail`, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${accessToken}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(emailPayload),
        })

        if (!response.ok) {
            const error = await response.text()
            console.error('[sendMeetingNotificationEmail] Failed to send email:', error)
            throw new Error(`Failed to send email: ${error}`)
        }

        console.log(`[sendMeetingNotificationEmail] ✓ Email sent to ${recipientEmail}`)
    } catch (error) {
        console.error('[sendMeetingNotificationEmail] Error:', error)
        // Don't throw - email is not critical, meeting is already created
    }
}
