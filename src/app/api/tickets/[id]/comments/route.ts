export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { pool } from '@/lib/server/db'
import { getUserFromRequest } from '@/lib/supabase/server'
import { notifyTicketChange, fetchTicketSnapshot, type Actor } from '@/lib/tickets/notifyTicketChange'
import { isInternalOnlyComponentName } from '@/lib/server/internal-components'

type AppUser = {
  userId: string
  email: string | null
  name: string | null
  role: string | Actor['role']
}

function normalizarRol(raw?: string | null) {
  const r = String(raw || '').toLowerCase().trim()

  if (
    [
      'cliente',
      'client',
      'customer',
      'usuario',
      'user',
      'viewer',
      'read_only',
      'readonly',
    ].includes(r)
  )
    return 'cliente'

  if (
    [
      'agente',
      'agent',
      'support_agent',
      'support_manager',
      'sales_rep',
      'marketing_manager',
    ].includes(r)
  )
    return 'agente'

  if (['admin', 'administrador', 'super_admin', 'agency_admin', 'company_admin'].includes(r))
    return 'admin'

  return 'cliente'
}

function pickName(email: string | null, metaName: any) {
  const n = metaName ? String(metaName).trim() : ''
  if (n) return n
  if (email) return email.split('@')[0]
  return 'Cliente'
}

async function syncTicketCommentsSequence() {
  await pool.query(`
    SELECT setval(
      pg_get_serial_sequence('ticket_comments', 'id'),
      COALESCE((SELECT MAX(id) FROM ticket_comments), 0),
      true
    );
  `)
}

async function getAppUser(): Promise<AppUser | null> {
  const supaUser = await getUserFromRequest()
  if (!supaUser) return null

  const userId = supaUser.id
  const email = supaUser.email ?? null

  // ✅ Always check DB first for the real/current role
  try {
    const { rows } = await pool.query(
      `SELECT id, email, name, user_type FROM users WHERE id = $1 OR (email IS NOT NULL AND LOWER(email) = LOWER($2)) LIMIT 1;`,
      [userId, email]
    )

    if (rows[0]) {
      const dbUser = rows[0]
      return {
        userId: dbUser.id,
        email: dbUser.email,
        name: dbUser.name || dbUser.email?.split('@')[0] || 'Usuario',
        role: normalizarRol(dbUser.user_type),
      }
    }
  } catch (e) {
    console.warn('[getAppUser] DB lookup failed:', e)
  }

  // Fallback to metadata only if DB fails
  const meta = (supaUser.user_metadata || {}) as any
  const roleRaw =
    meta.role || meta.user_type || meta.userType || meta.rol || meta.user_role || 'cliente'

  return {
    userId,
    email,
    name: pickName(email, meta.name ?? meta.full_name),
    role: normalizarRol(roleRaw),
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAppUser()
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  try {
    const { id } = await params
    const body = await request.json()

    if (!body?.comment) {
      return NextResponse.json({ error: 'El comentario es obligatorio' }, { status: 400 })
    }

    const ticketId = id
    const userId = user.userId

    const { rows: ticketRows } = await pool.query(
      `SELECT tr.category
       FROM tickets t
       LEFT JOIN ticket_reasons tr ON tr.id = t.reason_id
       WHERE t.id = $1
       LIMIT 1;`,
      [ticketId]
    )

    if (ticketRows.length === 0) {
      return NextResponse.json({ error: 'Ticket no encontrado' }, { status: 404 })
    }

    if (user.role === 'cliente' && isInternalOnlyComponentName(ticketRows[0]?.category)) {
      return NextResponse.json({ error: 'Ticket no encontrado o sin permisos' }, { status: 404 })
    }

    const authorName =
      (user.name && user.name.trim()) ||
      (user.email && user.email.trim()) ||
      'Cliente'

    const rolNormalizado = user.role
    console.log(
      `[comments] userId=${userId} role_norm="${rolNormalizado}" email="${user.email || ''}"`
    )

    const isInternal = rolNormalizado === 'cliente' ? false : Boolean(body.is_internal) || false

    const insertSql = `
      INSERT INTO ticket_comments (ticket_id, user_id, author_name, comment, is_internal, created_at)
      VALUES ($1, $2, $3, $4, $5, NOW())
      RETURNING id, comment, author_name, is_internal, created_at;
    `
    const values = [ticketId, userId, authorName, body.comment, isInternal]
    await syncTicketCommentsSequence()
    const { rows } = await pool.query(insertSql, values)
    const comment = rows[0]

    let nuevoEstado = ''
    // ✅ Only change state if it's NOT an internal note
    if (!isInternal) {
      if (rolNormalizado === 'cliente') {
        nuevoEstado = 'ESPERA AGENTE'
      } else if (rolNormalizado === 'agente' || rolNormalizado === 'admin') {
        nuevoEstado = 'ESPERA CLIENTE'
      }
    }

    if (nuevoEstado) {
      const beforeSnapshot = await fetchTicketSnapshot(ticketId)

      // Obtener company_id del ticket
      const { rows: ticketRows } = await pool.query(
        `SELECT company_id FROM tickets WHERE id = $1;`,
        [ticketId]
      )
      const companyId = ticketRows[0]?.company_id

      await pool.query(
        `UPDATE tickets SET status = $1, updated_at = NOW() WHERE id = $2;`,
        [nuevoEstado, ticketId]
      )

      const estadoMsg = `🔄 Estado cambiado automáticamente a "${nuevoEstado}" por ${authorName}`
      await syncTicketCommentsSequence()
      await pool.query(
        `INSERT INTO ticket_comments (ticket_id, user_id, author_name, comment, is_internal, created_at)
         VALUES ($1, $2, $3, $4, true, NOW());`,
        [ticketId, userId, authorName, estadoMsg]
      )

      try {
        const afterSnapshot = await fetchTicketSnapshot(ticketId)
        await notifyTicketChange({
          ticketId,
          actor: {
            userId,
            email: user.email,
            name: user.name,
            role: user.role as Actor['role'],
          },
          event: 'status_changed',
          before: beforeSnapshot,
          after: afterSnapshot,
          companyId,
        })
      } catch (err) {
        console.error('⚠️ Error notifications from comments notifyTicketChange:', err)
      }

      try {
        const { rows: ticketData } = await pool.query(
          `
          SELECT 
            t.ticket_number, 
            t.title, 
            t.description, 
            t.status, 
            t.assigned_to_user_id,
            t.company_id,
            tr.category, 
            tr.subcategory,
            p.name AS priority,
            cu.id AS customer_id, 
            cu.name AS customer_name, 
            cu.email AS customer_email,
            cu.user_type AS customer_type,
            ag.name AS assigned_agent_name,
            ag.email AS assigned_agent_email
          FROM tickets t
          LEFT JOIN users cu ON cu.id = t.customer_id
          LEFT JOIN users ag ON ag.id = t.assigned_to_user_id
          LEFT JOIN ticket_reasons tr ON tr.id = t.reason_id
          LEFT JOIN ticket_reason_priorities trp ON trp.reason_id = tr.id
          LEFT JOIN ticket_priorities p ON p.id = trp.priority_id
          WHERE t.id = $1
          LIMIT 1;
          `,
          [ticketId]
        )

        if (!ticketData || ticketData.length === 0) {
          console.warn('⚠️ Ticket no encontrado para notificación n8n.')
        } else {
          const t = ticketData[0]
          let destinatario: { name: string; email: string } | null = null

          if (nuevoEstado === 'ESPERA AGENTE') {
            if (t.assigned_agent_email) {
              destinatario = {
                name: t.assigned_agent_name || 'Agente',
                email: t.assigned_agent_email,
              }
            } else {
              const { rows: agenteData } = await pool.query(
                `
                SELECT u.id, u.name, u.email 
                FROM agent_assignments aa
                JOIN users u ON aa.agent_id = u.id
                WHERE LOWER(aa.category) = LOWER($1)
                  AND (aa.subcategory IS NULL OR LOWER(aa.subcategory) = LOWER($2))
                LIMIT 1;
                `,
                [t.category, t.subcategory]
              )

              if (agenteData.length > 0) {
                destinatario = { name: agenteData[0].name, email: agenteData[0].email }
              }
            }
          }

          if (nuevoEstado === 'ESPERA CLIENTE') {
            const clientTypes = ['cliente', 'client', 'customer', 'usuario', 'user']
            const isClient = t.customer_type && clientTypes.includes(t.customer_type.toLowerCase())

            if (isClient && t.customer_email) {
              destinatario = { name: t.customer_name, email: t.customer_email }
            } else if (t.company_id) {
              // Si el customer es admin/agente, buscar un cliente real de la empresa
              const { rows: companyClients } = await pool.query(
                `SELECT name, email FROM users 
                 WHERE company_id = $1 
                   AND LOWER(user_type) IN ('cliente', 'client', 'customer', 'usuario', 'user')
                 LIMIT 1`,
                [t.company_id]
              )
              if (companyClients.length > 0) {
                destinatario = { name: companyClients[0].name, email: companyClients[0].email }
              }
            }
          }

          if (destinatario?.email) {
            await fetch('https://n8n.mt-agencia.com/webhook/ticket-en-espera', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                ticketNumber: t.ticket_number,
                title: t.title,
                description: t.description,
                status: nuevoEstado,
                category: t.category,
                subcategory: t.subcategory,
                priority: t.priority || 'No definida',
                destinatario,
                createdAt: new Date().toISOString(),
                message: body.comment,
                author: authorName,
              }),
            })
            console.log(`📤 Webhook enviado a n8n (ticket-en-espera) → ${destinatario.email}`)
          }
        }
      } catch (err) {
        console.error('⚠️ Error al enviar webhook a n8n especial:', err)
      }
    } else {
      try {
        const ticketSnapshot = await fetchTicketSnapshot(ticketId)
        // Obtener company_id si no se obtuvo antes
        let companyId = ''
        const { rows: ticketRows } = await pool.query(
          `SELECT company_id FROM tickets WHERE id = $1;`,
          [ticketId]
        )
        companyId = ticketRows[0]?.company_id || ''

        await notifyTicketChange({
          ticketId,
          actor: {
            userId,
            email: user.email,
            name: user.name,
            role: user.role as Actor['role'],
          },
          event: 'comment_created',
          before: ticketSnapshot,
          after: ticketSnapshot,
          companyId,
        })
      } catch (err) {
        console.error('⚠️ Error notifying new comment:', err)
      }
    }

    return NextResponse.json({ success: true, comment, newStatus: nuevoEstado }, { status: 201 })
  } catch (error: any) {
    console.error('Error al crear comentario:', error)
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 })
  }
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const { rows } = await pool.query(
      `
      SELECT 
        c.id,
        c.comment,
        COALESCE(c.author_name, 'Cliente') AS author_name,
        c.is_internal,
        c.created_at
      FROM ticket_comments c
      WHERE c.ticket_id = $1
      ORDER BY c.created_at ASC;
      `,
      [id]
    )
    return NextResponse.json({ comments: rows || [] }, { status: 200 })
  } catch (error: any) {
    console.error('Error al obtener comentarios:', error)
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 })
  }
}
