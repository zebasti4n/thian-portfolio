import { pool } from '@/lib/server/db'

export interface Notification {
    id: string
    user_id: string
    title: string
    message: string
    link?: string
    read: boolean
    created_at: Date
}

function humanizeTicketEventLabel(value: string) {
    const normalized = String(value || '').trim().toLowerCase()
    const map: Record<string, string> = {
        ticket_updated: 'ticket actualizado',
        ticket_created: 'ticket creado',
        comment_created: 'nuevo comentario',
        status_changed: 'estado actualizado',
    }

    return map[normalized] || value
}

function normalizeNotificationCopy(notification: Notification): Notification {
    const title = String(notification.title || '')
    const message = String(notification.message || '')

    const normalizedTitle = title.replace(
        /(Ticket\s*#?[A-Za-z0-9-]+\s*-\s*)(ticket_updated|ticket_created|comment_created|status_changed)\b/gi,
        (_, prefix: string, eventName: string) => `${prefix}${humanizeTicketEventLabel(eventName)}`
    )

    const normalizedMessage = message.replace(
        /\b(ticket_updated|ticket_created|comment_created|status_changed)\b/gi,
        (eventName: string) => humanizeTicketEventLabel(eventName)
    )

    return {
        ...notification,
        title: normalizedTitle,
        message: normalizedMessage,
    }
}

// Flag for table presence
let tableChecked = false

export async function ensureNotificationsTable() {
    if (tableChecked) return
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS notifications (
              id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
              user_id UUID NOT NULL,
              title TEXT NOT NULL,
              message TEXT,
              link TEXT,
              type TEXT DEFAULT 'info',
              read BOOLEAN DEFAULT FALSE,
              created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
            );
        `)
        // Migration: Add type column if it doesn't exist
        await pool.query(`ALTER TABLE notifications ADD COLUMN IF NOT EXISTS type TEXT DEFAULT 'info'`)
        tableChecked = true
    } catch (error) {
        console.error('[ensureNotificationsTable] failed', error)
        // Don't set tableChecked to true so it can try again
    }
}

export async function createNotification(userId: string, title: string, message: string, link?: string, type: string = 'info') {
    try {
        await ensureNotificationsTable()
        await pool.query(
            `INSERT INTO notifications (user_id, title, message, link, type) VALUES ($1, $2, $3, $4, $5)`,
            [userId, title, message, link, type]
        )
    } catch (error) {
        console.error('[createNotification] failed', error)
    }
}

export async function getUnreadNotifications(userId: string): Promise<Notification[]> {
    try {
        await ensureNotificationsTable() // Checking just in case
        const { rows } = await pool.query(
            `SELECT * FROM notifications WHERE user_id = $1 AND read = FALSE ORDER BY created_at DESC LIMIT 50`,
            [userId]
        )
        return rows.map((row) => normalizeNotificationCopy(row))
    } catch (error) {
        console.error('[getUnreadNotifications] failed', error)
        return []
    }
}

export async function markAsRead(notificationId: string) {
    await pool.query(`UPDATE notifications SET read = TRUE WHERE id = $1`, [notificationId])
}

export async function markAllAsRead(userId: string) {
    await pool.query(`UPDATE notifications SET read = TRUE WHERE user_id = $1`, [userId])
}
