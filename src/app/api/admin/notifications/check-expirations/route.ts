
import { NextRequest, NextResponse } from 'next/server'
import { pool } from '@/lib/server/db'
import { createNotification } from '@/lib/notifications'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
    try {
        // 1. Get all clients with contract_end_date nearing or expired
        // Specifically: Expired, Expiring in 7 days, Expiring in 30 days
        const { rows: expiringClients } = await pool.query(`
            SELECT id, name, contract_end_date
            FROM clients
            WHERE contract_end_date IS NOT NULL
            AND (
                contract_end_date <= CURRENT_DATE + INTERVAL '30 days'
            )
        `)

        if (expiringClients.length === 0) {
            return NextResponse.json({ success: true, checked: 0, notificationsCreated: 0 })
        }

        // 2. Get all administrators
        const adminRoles = ['administrador', 'admin', 'super_admin', 'agency_admin']
        const { rows: admins } = await pool.query(`
            SELECT id, email, name FROM users 
            WHERE LOWER(user_type) = ANY($1)
            AND is_active = true
        `, [adminRoles])

        if (admins.length === 0) {
            return NextResponse.json({ success: true, checked: expiringClients.length, message: 'No admins found' })
        }

        let createdCount = 0

        for (const client of expiringClients) {
            const endDate = new Date(client.contract_end_date)
            const today = new Date()
            const diffTime = endDate.getTime() - today.getTime()
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))

            let title = ''
            let message = ''
            let type = 'admin-overdue'
            let severity = ''

            if (diffDays < 0) {
                title = `🚨 Contrato Vencido: ${client.name}`
                message = `El contrato del cliente ${client.name} venció el día ${endDate.toLocaleDateString()}.`
                severity = 'expired'
            } else if (diffDays <= 7) {
                title = `⚠️ Vencimiento Próximo (7 días): ${client.name}`
                message = `El contrato de ${client.name} vence en ${diffDays} días (${endDate.toLocaleDateString()}).`
                severity = 'critical'
            } else if (diffDays <= 30) {
                title = `ℹ️ Vencimiento en 30 días: ${client.name}`
                message = `El contrato de ${client.name} vence el ${endDate.toLocaleDateString()}.`
                severity = 'warning'
                type = 'admin-info'
            } else {
                continue // Not urgent enough for a proactive alarm yet
            }

            // check if a notification for this client and severity already exists within the last 7 days to avoid spam
            // We'll use the title as a unique marker for now
            for (const admin of admins) {
                const { rows: existing } = await pool.query(`
                    SELECT id FROM notifications 
                    WHERE user_id = $1 AND title = $2 AND created_at > NOW() - INTERVAL '7 days'
                    LIMIT 1
                `, [admin.id, title])

                if (existing.length === 0) {
                    await createNotification(
                        admin.id,
                        title,
                        message,
                        `/dashboard/clients/${client.id}`,
                        type
                    )
                    createdCount++
                }
            }
        }

        return NextResponse.json({
            success: true,
            checked: expiringClients.length,
            notificationsCreated: createdCount
        })

    } catch (error: any) {
        console.error('[check-expirations] error:', error)
        return NextResponse.json({ success: false, error: error.message }, { status: 500 })
    }
}
