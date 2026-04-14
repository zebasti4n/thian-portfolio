export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { supabaseStorage } from '@/lib/supabase/admin'
import { pool } from '@/lib/server/db'
import { getUserFromRequest } from '@/lib/supabase/server'
import {
  notifyTicketChange,
  fetchTicketSnapshot,
  type Actor,
} from '@/lib/tickets/notifyTicketChange'
import { isInternalOnlyComponentName } from '@/lib/server/internal-components'

type AppUser = {
  userId: string
  companyId: string | null
  role: string
  email: string | null
  name: string | null
}

function norm(v: any) {
  return String(v || '').trim().toLowerCase()
}

function pickName(email: string | null, metaName: any) {
  return (
    (metaName ? String(metaName) : null) ||
    (email ? email.split('@')[0] : null) ||
    'usuario'
  )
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

  const meta = (supaUser.user_metadata || {}) as any
  const userId = supaUser.id
  const email = supaUser.email ?? null
  const name = pickName(email, meta.name ?? meta.full_name ?? meta.display_name)
  let companyId: string | null = meta.company_id || meta.companyId || null
  let role: string =
    meta.role || meta.user_type || meta.userType || meta.user_role || meta.userRole || ''

  if (!companyId || !role) {
    try {
      const { rows } = await pool.query(
        `
        SELECT company_id, user_type, name, email
        FROM users
        WHERE id = $1
           OR ($2::text IS NOT NULL AND LOWER(email) = LOWER($2))
        LIMIT 1;
        `,
        [userId, email]
      )

      const dbUser = rows[0]
      if (dbUser) {
        companyId = companyId || dbUser.company_id || null
        role = role || dbUser.user_type || ''
      }
    } catch (e) {
      console.warn('[getAppUser] fallback users table failed:', e)
    }
  }

  return {
    userId,
    companyId,
    role: norm(role),
    email,
    name,
  }
}

const ADMIN_ROLES = new Set([
  'admin',
  'administrador',
  'super_admin',
  'agency_admin',
  'company_admin',
])

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params

    const user = await getAppUser()
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    const userId = user.userId
    const role = user.role
    const isAdmin = ADMIN_ROLES.has(role)

    if (!isAdmin && !user.companyId) {
      return NextResponse.json(
        { error: 'No se pudo determinar company_id del usuario' },
        { status: 400 }
      )
    }

    const companyId = user.companyId

    const isAgent = ['agent', 'agente', 'support_agent', 'support_manager'].includes(role)

    const sql = `
      SELECT 
        t.id,
        t.ticket_number,
        t.title,
        t.description,
        t.company_id,
        COALESCE(t.status, 'SIN ESTADO') AS status,
        tr.category,
        tr.subcategory,
        p.name AS priority,
        p.color AS priority_color,
        t.sla_due_date,
        t.attachments,
        COALESCE(
          u.name,
          (
            SELECT 'Gestor: ' || sc.parent_manager
            FROM service_components sc
            WHERE TRIM(LOWER(sc.name)) = TRIM(LOWER(tr.category))
              AND sc.parent_manager IS NOT NULL AND sc.parent_manager != ''
            LIMIT 1
          ),
          (
            SELECT 'Gestor: ' || p.parent_manager
            FROM service_components sc
            JOIN service_components p ON sc.subcategory = p.subcategory
            WHERE TRIM(LOWER(sc.name)) = TRIM(LOWER(tr.category))
              AND sc.priority != 0 AND p.priority = 0
              AND p.parent_manager IS NOT NULL AND p.parent_manager != ''
            LIMIT 1
          ),
          (
            SELECT u2.name
            FROM agent_assignments aa
            JOIN users u2 ON aa.agent_id = u2.id
            WHERE TRIM(LOWER(aa.category)) = TRIM(LOWER(tr.category))
              AND (TRIM(LOWER(aa.subcategory)) = TRIM(LOWER(tr.subcategory)) OR aa.subcategory IS NULL OR aa.subcategory = '')
            ORDER BY (CASE WHEN TRIM(LOWER(aa.subcategory)) = TRIM(LOWER(tr.subcategory)) THEN 0 ELSE 1 END) ASC
            LIMIT 1
          ),
          'Asignación Pendiente'
        ) AS assigned_to_name,
        t.assigned_to_user_id,
        COALESCE(c.name, cu_company.name) AS company_name,
        COALESCE(creator_user.name, creator_user.email, 'Usuario') AS created_by_name,
        creator_company.name AS created_by_company_name,
        t.created_at,
        t.updated_at
      FROM tickets t
      LEFT JOIN users u ON t.assigned_to_user_id = u.id
      LEFT JOIN users creator_user ON t.created_by_user_id = creator_user.id
      LEFT JOIN companies creator_company ON creator_user.company_id = creator_company.id
      LEFT JOIN ticket_reasons tr ON t.reason_id = tr.id
      LEFT JOIN ticket_priorities p ON p.id = t.priority_id
      LEFT JOIN companies c ON t.company_id = c.id
      LEFT JOIN users cu ON t.customer_id = cu.id
      LEFT JOIN companies cu_company ON cu.company_id = cu_company.id
      WHERE t.id = $1
        ${isAdmin
        ? ''
        : `AND (
            t.company_id = $2 
            OR cu.company_id = $2 
            OR t.assigned_to_user_id = $3 
            OR t.customer_id = $3
            OR (
                t.assigned_to_user_id IS NULL AND $4 = true AND EXISTS (
                    -- Reglas manuales
                    SELECT 1 FROM agent_assignments aa 
                    WHERE aa.agent_id = $3 
                      AND TRIM(LOWER(aa.category)) = TRIM(LOWER(tr.category))
                      AND (TRIM(LOWER(aa.subcategory)) = TRIM(LOWER(tr.subcategory)) OR aa.subcategory IS NULL OR aa.subcategory = '')
                    
                    UNION ALL
                    
                    -- Asignación por Rol
                    SELECT 1
                    FROM service_components sc
                    LEFT JOIN service_components sc_parent ON sc.subcategory = sc_parent.subcategory AND sc_parent.priority = 0 AND sc_parent.active = true
                    JOIN user_internal_profiles uip ON uip.user_id = $3 AND uip.active = true
                    WHERE TRIM(LOWER(sc.name)) = TRIM(LOWER(tr.category))
                      AND (
                        EXISTS (SELECT 1 FROM internal_profiles ip WHERE ip.id = uip.internal_profile_id AND TRIM(LOWER(ip.name)) = TRIM(LOWER(sc.parent_manager)))
                        OR
                        (sc.priority != 0 AND EXISTS (SELECT 1 FROM internal_profiles ip WHERE ip.id = uip.internal_profile_id AND TRIM(LOWER(ip.name)) = TRIM(LOWER(sc_parent.parent_manager))))
                        OR
                        EXISTS (SELECT 1 FROM component_internal_assignments cia WHERE cia.component_id = sc.id AND cia.internal_profile_id = uip.internal_profile_id AND cia.active = true)
                        OR
                        (sc.priority != 0 AND EXISTS (SELECT 1 FROM component_internal_assignments cia WHERE cia.component_id = sc_parent.id AND cia.internal_profile_id = uip.internal_profile_id AND cia.active = true))
                      )
                )
            )
          )`
      }
      ORDER BY t.created_at DESC
      LIMIT 1;
    `
    const values = isAdmin ? [id] : [id, companyId, userId, isAgent]
    const { rows } = await pool.query(sql, values)
    const ticket = rows[0]

    if (!ticket)
      return NextResponse.json(
        { error: 'Ticket no encontrado o sin permisos' },
        { status: 404 }
      )

    if (!isAdmin && !isAgent && isInternalOnlyComponentName(ticket.category)) {
      return NextResponse.json(
        { error: 'Ticket no encontrado o sin permisos' },
        { status: 404 }
      )
    }

    try {
      if (typeof ticket.attachments === 'string' && ticket.attachments.trim() !== '') {
        ticket.attachments = JSON.parse(ticket.attachments)
      } else if (!Array.isArray(ticket.attachments)) {
        ticket.attachments = []
      }
    } catch {
      ticket.attachments = []
    }

    ticket.status = ticket.status || 'Sin estado'
    return NextResponse.json({ ticket }, { status: 200 })
  } catch (error: any) {
    console.error('Error obteniendo detalle del ticket:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params

    const user = await getAppUser()
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    const userId = user.userId
    const isAdmin = ADMIN_ROLES.has(user.role)
    const contentType = request.headers.get('content-type') || ''

    const { rows: currentRows } = await pool.query(
      `SELECT id, ticket_number, status, reason_id, assigned_to_user_id, customer_id, company_id
        FROM tickets
        WHERE id = $1;`,
      [id]
    )

    const current = currentRows[0]
    if (!current) return NextResponse.json({ error: 'Ticket no encontrado' }, { status: 404 })

    const ticketCompanyId = current.company_id

    const ticketNumber = current.ticket_number // ✅ ahora sí seguro

    // ✅ Snapshot BEFORE (para diff)
    const beforeSnapshot = await fetchTicketSnapshot(id)

    const oldStatus = current.status
    const oldReasonId = current.reason_id

    const isAssignedAgent = current.assigned_to_user_id === userId
    const isOwner = current.customer_id === userId

    if (!isAdmin && !isAssignedAgent && !isOwner) {
      return NextResponse.json(
        { error: 'No tienes permisos para editar este ticket' },
        { status: 403 }
      )
    }

    let title: string | null = null
    let description: string | null = null
    let status: string | null = null
    let assigned_to_user_id: string | null = null
    let category: string | null = null
    let subcategory: string | null = null
    let newAttachments: string | null = null
    let priority: string | null = null
    let sla_due_date: string | null = null

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData()
      title = (formData.get('title') as string) || null
      description = (formData.get('description') as string) || null
      status = ((formData.get('status') as string) || '').toUpperCase() || null
      assigned_to_user_id = (formData.get('assigned_to_user_id') as string) || null
      category = (formData.get('category') as string) || null
      subcategory = (formData.get('subcategory') as string) || null
      priority = (formData.get('priority') as string) || null
      sla_due_date = (formData.get('sla_due_date') as string) || null

      const rawAttachments = formData.getAll('attachments')

      const files = rawAttachments.filter((v): v is File => {
        return typeof v === 'object' && v !== null && 'arrayBuffer' in v && 'name' in v
      })

      if (files.length > 0) {
        const uploaded: { url: string; name: string }[] = []

        for (const file of files) {
          const originalName =
            typeof file.name === 'string' && file.name.length > 0
              ? file.name
              : `archivo_${Date.now()}`

          const ext = originalName.includes('.')
            ? originalName.split('.').pop()
            : 'bin'

          const safeTicket = ticketNumber || id

          const fileName = `ticket_${safeTicket}_${Date.now()}_${Math.random()
            .toString(36)
            .slice(2)}.${ext}`

          const buffer = Buffer.from(await file.arrayBuffer())

          const { error: uploadError } = await supabaseStorage.storage
            .from('tickets')
            .upload(`attachments/${fileName}`, buffer, {
              contentType: file.type,
              upsert: false,
            })

          if (uploadError) {
            console.error('❌ Error subiendo archivo:', uploadError)
            continue
          }

          const { data } = supabaseStorage.storage
            .from('tickets')
            .getPublicUrl(`attachments/${fileName}`)

          if (data?.publicUrl) {
            uploaded.push({
              url: data.publicUrl,
              name: originalName,
            })
          }
        }

        if (uploaded.length > 0) {
          newAttachments = JSON.stringify(uploaded)
        }
      }
    } else {
      const body = await request.json()
      title = body.title ?? null
      description = body.description ?? null
      status = ((body.status || '') as string).toUpperCase() || null
      assigned_to_user_id = body.assigned_to_user_id ?? null
      category = body.category ?? null
      subcategory = body.subcategory ?? null
      priority = body.priority ?? null
      sla_due_date = body.sla_due_date ?? null
    }

    if (!title || !description || !status) {
      return NextResponse.json({ error: 'Faltan campos requeridos' }, { status: 400 })
    }

    if (!isAdmin && isInternalOnlyComponentName(category)) {
      return NextResponse.json(
        { error: 'Este componente es interno y no admite edicion desde el portal del cliente' },
        { status: 403 }
      )
    }

    let reasonToUse = oldReasonId
    let autoAssigned = assigned_to_user_id

    if (category && subcategory) {
      const { rows } = await pool.query(
        `SELECT id FROM ticket_reasons
         WHERE TRIM(LOWER(category)) = TRIM(LOWER($1))
           AND TRIM(LOWER(subcategory)) = TRIM(LOWER($2))
         LIMIT 1`,
        [category, subcategory]
      )

      if (rows.length > 0 && rows[0].id !== oldReasonId) {
        reasonToUse = rows[0].id

        // 1. Prioridad: Buscar por rol gestor del componente (Y herencia de padre)
        const { rows: roleBasedAgents } = await pool.query(
          `
          WITH component_info AS (
            SELECT id, priority, subcategory, parent_manager
            FROM service_components
            WHERE TRIM(LOWER(name)) = TRIM(LOWER($1))
            LIMIT 1
          ),
          resolved_components AS (
            SELECT id, parent_manager FROM component_info
            UNION ALL
            SELECT sc.id, sc.parent_manager
            FROM service_components sc
            JOIN component_info ci ON sc.subcategory = ci.subcategory
            WHERE sc.priority = 0 AND ci.priority != 0 AND sc.active = true
          ),
          all_potential_roles AS (
            SELECT cia.internal_profile_id as profile_id, 2 as priority_score
            FROM resolved_components rc
            JOIN component_internal_assignments cia ON rc.id = cia.component_id
            WHERE cia.active = true
            UNION ALL
            SELECT ip.id as profile_id, 1 as priority_score
            FROM resolved_components rc
            JOIN internal_profiles ip ON TRIM(LOWER(ip.name)) = TRIM(LOWER(rc.parent_manager))
            WHERE ip.active = true
          )
          SELECT u.id
          FROM all_potential_roles apr
          JOIN user_internal_profiles uip ON apr.profile_id = uip.internal_profile_id
          JOIN users u ON uip.user_id = u.id
          WHERE uip.active = true AND u.is_active = true
          ORDER BY apr.priority_score ASC, RANDOM()
          LIMIT 1;
          `,
          [category.trim()]
        )

        if (!assigned_to_user_id && roleBasedAgents.length > 0) {
          autoAssigned = roleBasedAgents[0].id
        } else if (!assigned_to_user_id) {
          // 2. Fallback: agent_assignments
          const { rows: agentRows } = await pool.query(
            `SELECT agent_id FROM agent_assignments
             WHERE TRIM(LOWER(category)) = TRIM(LOWER($1))
               AND (subcategory IS NULL OR TRIM(LOWER(subcategory)) = TRIM(LOWER($2)))
             ORDER BY (CASE WHEN TRIM(LOWER(subcategory)) = TRIM(LOWER($2)) THEN 0 ELSE 1 END) ASC
             LIMIT 1`,
            [category.trim(), subcategory.trim()]
          )
          if (agentRows.length > 0) {
            autoAssigned = agentRows[0].agent_id
          }
        }
      }
    }

    let priorityIdToUse: number | null = null
    if (priority) {
      const { rows: pRows } = await pool.query(
        'SELECT id FROM ticket_priorities WHERE LOWER(name) = LOWER($1) LIMIT 1',
        [priority.trim()]
      )
      if (pRows.length > 0) {
        priorityIdToUse = pRows[0].id
      }
    }

    let mergedAttachments: string | null = null

    if (newAttachments) {
      let newList: any[] = []
      try {
        newList = JSON.parse(newAttachments)
        if (!Array.isArray(newList)) newList = []
      } catch {
        newList = []
      }

      if (newList.length > 0) {
        const { rows } = await pool.query(`SELECT attachments FROM tickets WHERE id = $1`, [id])

        let existing: any[] = []
        try {
          const raw = rows[0]?.attachments
          if (raw) {
            existing = typeof raw === 'string' ? JSON.parse(raw) : raw
            if (!Array.isArray(existing)) existing = []
          }
        } catch {
          existing = []
        }

        mergedAttachments = JSON.stringify([...existing, ...newList])
      }
    }

    const updateSql = `
      UPDATE tickets
      SET title = $1,
          description = $2,
          status = $3,
          assigned_to_user_id = COALESCE($4, $9, assigned_to_user_id),
          reason_id = $5,
          priority_id = COALESCE($10, priority_id),
          attachments = COALESCE($6, attachments),
          sla_due_date = COALESCE($8, sla_due_date),
          updated_at = NOW()
      WHERE id = $7
      RETURNING *;
    `

    const { rows: updateRows } = await pool.query(updateSql, [
      title,
      description,
      status,
      assigned_to_user_id,
      reasonToUse,
      mergedAttachments,
      id,
      sla_due_date,
      autoAssigned,
      priorityIdToUse,
    ])

    const updatedTicket = updateRows[0]

    if (oldStatus !== status) {
      const authorName = user.name || (user.email ? user.email.split('@')[0] : 'usuario')
      const msg = `🔄 Estado cambiado de "${oldStatus}" a "${status}" por ${authorName}`

      await syncTicketCommentsSequence()
      await pool.query(
        `INSERT INTO ticket_comments (ticket_id, user_id, author_name, comment, is_internal, created_at)
         VALUES ($1, $2, $3, $4, false, NOW());`,
        [id, userId, authorName, msg]
      )
    }

    if (status === 'CERRADO') {
      await pool.query(
        `UPDATE tickets 
         SET closed_at = NOW(),
             updated_at = NOW()
         WHERE id = $1`,
        [id]
      )
    }

    if (status === 'SOLUCIONADO') {
      try {
        const { rows: n8nRows } = await pool.query(
          `SELECT 
             u.email AS customer_email,
             u.name AS customer_name,
             t.ticket_number,
             t.description
           FROM tickets t
           LEFT JOIN users u ON u.id = t.customer_id
           WHERE t.id = $1
           LIMIT 1`,
          [id]
        )

        const t = n8nRows[0]

        if (t) {
          await fetch('https://n8n.mt-agencia.com/webhook/ticket-resuelto', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ticketNumber: t.ticket_number,
              description: t.description,
              customerEmail: t.customer_email,
              customerName: t.customer_name,
              approveUrl: 'https://clientes-mt-agencia.netlify.app/login',
            }),
          })

          console.log(`📤 Notificación enviada a n8n para ticket #${t.ticket_number}`)
        }
      } catch (err) {
        console.error('⚠️ ERROR enviando a n8n:', err)
      }

      setTimeout(async () => {
        try {
          const { rows: stillPending } = await pool.query(
            `SELECT status FROM tickets WHERE id = $1 LIMIT 1`,
            [id]
          )

          if (stillPending[0]?.status === 'SOLUCIONADO') {
            await pool.query(
              `UPDATE tickets 
                 SET status = 'APROBADO CLIENTE',
                     resolved_at = COALESCE(resolved_at, NOW()),
                     updated_at = NOW()
               WHERE id = $1`,
              [id]
            )

            await syncTicketCommentsSequence()
            await pool.query(
              `INSERT INTO ticket_comments 
                 (ticket_id, user_id, author_name, comment, is_internal, created_at)
               VALUES 
                 ($1, $2, 'Sistema Automático', 
                  '✅ Ticket aprobado automáticamente por el cliente después de 2 días.',
                  true,
                  NOW()
                 )`,
              [id, userId]
            )
          }
        } catch (err) {
          console.error('⚠️ Error en aprobación automática:', err)
        }
      }, 2 * 24 * 60 * 60 * 1000)
    }

    // ✅ Notificar cambios del ticket (edición)
    try {
      const role = user.role || ''

      const actorRole: Actor['role'] = isAdmin
        ? 'admin'
        : role.includes('agent') || role.includes('agente') || role.includes('support')
          ? 'agente'
          : 'cliente'

      const afterSnapshot = await fetchTicketSnapshot(id)

      await notifyTicketChange({
        ticketId: id,
        actor: {
          userId,
          email: user.email,
          name: user.name,
          role: actorRole,
        },
        event: oldStatus !== status ? 'status_changed' : 'ticket_updated',
        before: beforeSnapshot,
        after: afterSnapshot,
        companyId: ticketCompanyId,
      })
    } catch (err) {
      console.warn('⚠️ notifyTicketChange failed:', err)
    }

    return NextResponse.json({ ticket: updatedTicket }, { status: 200 })
  } catch (e: any) {
    console.error('PATCH ERROR:', e)
    return NextResponse.json({ error: e.message }, { status: 500 })
  }
}
