import { NextRequest, NextResponse } from 'next/server'
import { pool } from '@/lib/server/db'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
    const cookieStore = await cookies()
    const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
            cookies: {
                get(name: string) { return cookieStore.get(name)?.value },
                set(name: string, value: string, options: any) { cookieStore.set({ name, value, ...options }) },
                remove(name: string, options: any) { cookieStore.set({ name, value: '', ...options }) },
            },
        }
    )

    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    try {
        // Get user details from DB
        const { rows: userRows } = await pool.query(
            'SELECT id, email, name, user_type as role, company_id, client_id FROM users WHERE id = $1 OR email = $2 LIMIT 1',
            [user.id, user.email]
        )

        if (userRows.length === 0) {
            return NextResponse.json({ error: 'User not found in DB' }, { status: 404 })
        }

        const dbUser = userRows[0]

        // Helper to normalize role
        const normalizarRol = (raw?: string) => {
            const r = (raw || '').toLowerCase().trim()
            const adminRoles = ['admin', 'administrador', 'super_admin', 'agency_admin', 'company_admin']
            if (adminRoles.includes(r)) return 'administrador'
            if (['agente', 'agent'].includes(r)) return 'agente'
            return 'cliente'
        }

        const role = normalizarRol(dbUser.role)

        // Check internal roles (specifically for Trafficker access)
        const { rows: internalRoles } = await pool.query(`
            SELECT ip.name 
            FROM user_internal_profiles uip 
            JOIN internal_profiles ip ON ip.id = uip.internal_profile_id 
            WHERE uip.user_id = $1
        `, [dbUser.id])
        const hasTraffickerProfile = internalRoles.some(r => r.name === 'TRAFFICKER')

        let activeTickets = 0
        let closedTicketsRate = 0
        let closedTicketsCount = 0
        let budget: { total: number, remaining: number, spent: number, breakdown: any[], clients?: any[] } = { total: 0, remaining: 0, spent: 0, breakdown: [] }

        const now = new Date()
        const currentYear = now.getFullYear()
        const currentMonth = now.getMonth() + 1
        const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1)
        const nextMonthStart = new Date(now.getFullYear(), now.getMonth() + 1, 1)

        const canSeeGlobalBudget = role === 'administrador' || role === 'agente'
        const isTrafficker = role === 'administrador' || (role === 'agente' && hasTraffickerProfile)

        const searchParams = req.nextUrl.searchParams
        const filterClientId = searchParams.get('clientId')
        let filterCompanyId: string | null = null

        if (filterClientId && filterClientId !== 'global') {
            const { rows: filterRows } = await pool.query(
                `SELECT id::text AS client_id, company_id::text AS company_id
                 FROM clients
                 WHERE id::text = $1 OR company_id::text = $1
                 LIMIT 1`,
                [filterClientId]
            )

            if (filterRows.length > 0) {
                filterCompanyId = filterRows[0].company_id || null
            }
        }

        if (canSeeGlobalBudget) {
            // Total active tickets in system
            let ticketQuery = "SELECT COUNT(*) as count FROM tickets WHERE status NOT IN ('SOLUCIONADO', 'APROBADO CLIENTE', 'CERRADO') AND closed_at IS NULL"
            const ticketParams: string[] = []
            if (filterClientId && filterClientId !== 'global') {
                ticketQuery += " AND (company_id::text = $1 OR company_id::text = $2)"
                ticketParams.push(filterClientId)
                ticketParams.push(filterCompanyId || filterClientId)
            }
            const { rows: ticketRows } = await pool.query(ticketQuery, ticketParams)
            activeTickets = parseInt(ticketRows[0].count)

            let currentMonthTicketStatsQuery = `
                SELECT
                    COUNT(*) FILTER (
                        WHERE created_at >= $1 AND created_at < $2
                    ) AS total_tickets,
                    COUNT(*) FILTER (
                        WHERE created_at >= $1 AND created_at < $2
                          AND status IN ('SOLUCIONADO', 'CERRADO')
                    ) AS closed_tickets
                FROM tickets
                WHERE 1 = 1
            `
            const currentMonthTicketStatsParams: any[] = [currentMonthStart.toISOString(), nextMonthStart.toISOString()]

            if (filterClientId && filterClientId !== 'global') {
                currentMonthTicketStatsQuery += " AND (company_id::text = $3 OR company_id::text = $4)"
                currentMonthTicketStatsParams.push(filterClientId, filterCompanyId || filterClientId)
            }

            const { rows: currentMonthTicketRows } = await pool.query(currentMonthTicketStatsQuery, currentMonthTicketStatsParams)
            const totalTickets = parseInt(currentMonthTicketRows[0]?.total_tickets || 0)
            closedTicketsCount = parseInt(currentMonthTicketRows[0]?.closed_tickets || 0)
            closedTicketsRate =
                totalTickets > 0
                    ? Math.round((closedTicketsCount / totalTickets) * 100)
                    : 0

            // Admin/Trafficker/Agent budget list:
            let clientQuery = "SELECT id, name, total_budget, remaining_budget, metadata FROM clients WHERE COALESCE(is_active, true) = true"
            if (filterClientId && filterClientId !== 'global') {
                clientQuery += " AND (id::text = $1 OR company_id = $1)"
            }
            const { rows: clientRows } = await pool.query(clientQuery, (filterClientId && filterClientId !== 'global') ? [filterClientId] : [])

            // Fetch spent for all clients in current month
            let spentQuery = "SELECT client_id, SUM(invested) as spent FROM funnel_manual_data WHERE year = $1 AND month = $2"
            const spentParams: any[] = [currentYear, currentMonth]
            if (filterClientId && filterClientId !== 'global') {
                spentQuery += " AND client_id = $3"
                spentParams.push(filterClientId)
            }
            spentQuery += " GROUP BY client_id"
            const { rows: spentRows } = await pool.query(spentQuery, spentParams)
            const spentMap: Record<string, number> = {}
            spentRows.forEach(r => { spentMap[r.client_id] = parseFloat(r.spent || 0) })

            const breakdownMap: Record<string, { channel: string; amount: number; currency: string }> = {}

            clientRows.forEach(row => {
                const total = parseFloat(row.total_budget || 0)
                const remaining = parseFloat(row.remaining_budget || 0)
                const spent = spentMap[row.id] || 0

                // Solo sumamos al total global si es Administrador o Trafficker
                // O si estamos filtrando por un cliente específico
                if (isTrafficker || (filterClientId && filterClientId !== 'global')) {
                    budget.total += total
                    budget.remaining += remaining
                    budget.spent += spent

                    // Aggregate breakdown
                    const meta = typeof row.metadata === 'string' ? JSON.parse(row.metadata) : row.metadata
                    if (meta?.ads_budget_breakdown && Array.isArray(meta.ads_budget_breakdown)) {
                        meta.ads_budget_breakdown.forEach((item: any) => {
                            const key = `${item.channel}-${item.currency}`
                            if (!breakdownMap[key]) {
                                breakdownMap[key] = { channel: item.channel, amount: 0, currency: item.currency }
                            }
                            breakdownMap[key].amount += parseFloat(item.amount || 0)
                        })
                    }
                }
            })

            if (isTrafficker || (filterClientId && filterClientId !== 'global')) {
                budget.breakdown = Object.values(breakdownMap)
            }

            // PERO TODOS (Admins y Agentes) reciben la lista de clientes para poder seleccionar uno
            const { rows: allClientRows } = await pool.query("SELECT id, name, total_budget, remaining_budget, metadata FROM clients WHERE COALESCE(is_active, true) = true")
            budget.clients = allClientRows.map(r => {
                const meta = typeof r.metadata === 'string' ? JSON.parse(r.metadata) : r.metadata
                return {
                    id: r.id,
                    name: r.name,
                    total: parseFloat(r.total_budget || 0),
                    remaining: parseFloat(r.remaining_budget || 0),
                    spent: spentMap[r.id] || 0,
                    breakdown: meta?.ads_budget_breakdown || []
                }
            })

        } else {
            // Client - Try multiple strategies to find the correct client record
            let clientRow = null

            // Strategy 1: Find client by main_contact_id, company_id (slug), or the user's direct client_id
            const { rows: clientRows } = await pool.query(
                `SELECT id, total_budget, remaining_budget, metadata, company_id as client_company_id 
                 FROM clients 
                 WHERE (main_contact_id = $1 OR id::text = $2 OR company_id = $2 OR id::text = $3) 
                   AND COALESCE(is_active, true) = true 
                 LIMIT 1`,
                [dbUser.id, dbUser.company_id, dbUser.client_id]
            )

            if (clientRows.length > 0) {
                clientRow = clientRows[0]
            } else if (dbUser.company_id) {
                // Strategy 2: Fallback via company group (find any user in same company who has a client_id)
                const { rows: fallbackRows } = await pool.query(
                    `SELECT id, total_budget, remaining_budget, metadata, company_id as client_company_id
                     FROM clients 
                     WHERE id IN (SELECT client_id FROM users WHERE company_id = $1 AND client_id IS NOT NULL)
                       AND COALESCE(is_active, true) = true
                     LIMIT 1`,
                    [dbUser.company_id]
                )
                if (fallbackRows.length > 0) {
                    clientRow = fallbackRows[0]
                }
            }

            if (clientRow) {
                const effectiveCompanyId = dbUser.company_id || clientRow.client_company_id || clientRow.id

                // Active tickets for this company/client
                // Using multiple identifiers to ensure we find all relevant tickets
                const { rows: ticketRows } = await pool.query(
                    `SELECT COUNT(*) as count FROM tickets 
                     WHERE (company_id = $1 OR company_id = $2 OR company_id = $3 OR customer_id = $4) 
                       AND status NOT IN ('SOLUCIONADO', 'APROBADO CLIENTE', 'CERRADO') 
                       AND closed_at IS NULL`,
                    [dbUser.company_id, clientRow.client_company_id, clientRow.id, dbUser.id]
                )
                activeTickets = parseInt(ticketRows[0].count)

                const { rows: currentMonthTicketRows } = await pool.query(
                    `SELECT
                        COUNT(*) FILTER (
                            WHERE created_at >= $1 AND created_at < $2
                        ) AS total_tickets,
                        COUNT(*) FILTER (
                            WHERE created_at >= $1 AND created_at < $2
                              AND status IN ('SOLUCIONADO', 'CERRADO')
                        ) AS closed_tickets
                     FROM tickets
                     WHERE (company_id = $3 OR company_id = $4 OR company_id = $5 OR customer_id = $6)`,
                    [
                        currentMonthStart.toISOString(),
                        nextMonthStart.toISOString(),
                        dbUser.company_id,
                        clientRow.client_company_id,
                        clientRow.id,
                        dbUser.id,
                    ]
                )
                const totalTickets = parseInt(currentMonthTicketRows[0]?.total_tickets || 0)
                closedTicketsCount = parseInt(currentMonthTicketRows[0]?.closed_tickets || 0)
                closedTicketsRate =
                    totalTickets > 0
                        ? Math.round((closedTicketsCount / totalTickets) * 100)
                        : 0

                const meta = typeof clientRow.metadata === 'string' ? JSON.parse(clientRow.metadata) : clientRow.metadata

                // Fetch spent for this client
                const { rows: spentRows } = await pool.query(
                    "SELECT SUM(invested) as spent FROM funnel_manual_data WHERE client_id = $1 AND year = $2 AND month = $3",
                    [clientRow.id, currentYear, currentMonth]
                )
                const spent = parseFloat(spentRows[0]?.spent || 0)

                budget = {
                    total: parseFloat(clientRow.total_budget || 0),
                    remaining: parseFloat(clientRow.remaining_budget || 0),
                    spent,
                    breakdown: meta?.ads_budget_breakdown || []
                }
            }
        }

        return NextResponse.json({
            success: true,
            activeTickets,
            closedTicketsRate,
            closedTicketsCount,
            budget,
            role,
            _debug: {
                role_db: dbUser.role,
                canSeeGlobalBudget,
                isTrafficker,
                clientsCount: budget.clients?.length || 0,
                hasTraffickerProfile,
                userId: dbUser.id,
                filterClientId
            }
        })

    } catch (error: any) {
        console.error('Error in dashboard summary:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
    }
}
