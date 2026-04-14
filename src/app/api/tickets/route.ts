export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { pool } from '@/lib/server/db'
import { getUserFromRequest } from '@/lib/supabase/server'
import { supabaseStorage } from '@/lib/supabase/admin'
import { notifyTicketChange, fetchTicketSnapshot } from '@/lib/tickets/notifyTicketChange'
import { isInternalOnlyComponentName } from '@/lib/server/internal-components'

function toAsciiUpper(str: string) {
  return (str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9\s-]/g, '')
    .toUpperCase()
    .replace(/\s+/g, '')
    .trim()
}

function companyCodeFromName(name: string) {
  const ascii = toAsciiUpper(name)
  const words = ascii.split(/\s+/).slice(0, 3)
  return words.join('').slice(0, 5) || 'CLIENT'
}

const UUID_RX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function extractDomainFromEmail(email?: string | null): string | null {
  if (!email) return null
  const parts = email.split('@')
  return parts.length === 2 ? parts[1].toLowerCase() : null
}

async function getCompaniesSearchableColumns(): Promise<string[]> {
  const { rows } = await pool.query(`
    SELECT column_name
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'companies';
  `)

  const existing = new Set(rows.map((r: any) => r.column_name))
  const preferred = ['id', 'domain', 'website', 'code', 'subdomain', 'host', 'name']
  return preferred.filter((c) => existing.has(c))
}

async function tryExactId(idCandidate: string): Promise<string | null> {
  const { rows } = await pool.query(`SELECT id FROM companies WHERE id = $1 LIMIT 1;`, [
    idCandidate,
  ])
  return rows[0]?.id ?? null
}

async function findCompanyIdByToken(token: string): Promise<string | null> {
  const cols = await getCompaniesSearchableColumns()
  if (!cols.length) return null

  const ors = cols
    .map((c) => `(LOWER(${c}) = LOWER($1) OR LOWER(${c}) LIKE LOWER('%' || $1 || '%'))`)
    .join(' OR ')

  const { rows } = await pool.query(`SELECT id FROM companies WHERE ${ors} LIMIT 1;`, [token])
  return rows[0]?.id ?? null
}

async function findCompanyIdByCookieOrCandidate(candidate?: string | null) {
  if (!candidate) return null
  const raw = candidate.trim()
  if (!raw) return null

  const exact = await tryExactId(raw)
  if (exact) return exact

  // Don't return UUID-like strings without validating they exist
  // UUID_RX.test(raw) might be true but the company might not exist
  if (UUID_RX.test(raw)) {
    const exists = await tryExactId(raw)
    if (exists) return raw
    // If UUID doesn't exist, continue to token search
  }

  const token = raw.replace(/^company_/i, '').toLowerCase().replaceAll('_', '-')
  const noTld = token.replace(/\.[a-z0-9]+$/i, '')

  return (await findCompanyIdByToken(token)) ?? (await findCompanyIdByToken(noTld))
}

async function findCompanyIdByDomain(domain: string) {
  return (await tryExactId(domain)) ?? findCompanyIdByToken(domain.toLowerCase())
}

async function resolveCompanyId(
  req: NextRequest,
  user: { companyId?: string | null; email?: string | null }
): Promise<string> {
  if (user.companyId) {
    const byUser =
      (await tryExactId(user.companyId)) ?? (await findCompanyIdByCookieOrCandidate(user.companyId))
    if (byUser) return byUser
  }

  const headerCompany =
    req.headers.get('x-company') ||
    req.headers.get('company') ||
    req.headers.get('company_id') ||
    null

  const cookieCompany =
    req.cookies.get('x-company')?.value ||
    req.cookies.get('company')?.value ||
    req.cookies.get('company_id')?.value ||
    null

  const candidate = (headerCompany || cookieCompany)?.trim() || null
  if (candidate) {
    const byCandidate = await findCompanyIdByCookieOrCandidate(candidate)
    if (byCandidate) return byCandidate
  }

  const domain = extractDomainFromEmail(user.email)
  if (domain) {
    const byDomain = await findCompanyIdByDomain(domain)
    if (byDomain) return byDomain
  }

  throw new Error('No se pudo determinar company_id')
}

function normalizarPrioridad(priority?: string | null) {
  return (priority || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
}

function getSlaDiasPorPrioridad(priority?: string | null): number {
  const p = normalizarPrioridad(priority)
  if (p === 'critica') return 1
  if (p === 'alta') return 2
  if (p === 'media') return 3
  return 6
}

function calcularSlaDeadlineDesdeAhora(priority?: string | null): Date {
  const base = new Date()
  base.setHours(0, 0, 0, 0)
  base.setDate(base.getDate() + getSlaDiasPorPrioridad(priority))
  return base
}

async function syncTicketReasonsSequence() {
  await pool.query(`
    SELECT setval(
      pg_get_serial_sequence('ticket_reasons', 'id'),
      COALESCE((SELECT MAX(id) FROM ticket_reasons), 0),
      true
    );
  `)
}

export async function GET(request: NextRequest) {
  try {
    const supaUser = await getUserFromRequest()
    if (!supaUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const userId = supaUser.id

    // ✅ Get role from DB (source of truth)
    const { rows: uRows } = await pool.query(`SELECT user_type FROM users WHERE id=$1`, [userId])
    const dbRole = uRows[0]?.user_type?.toLowerCase() || ''

    // Fallback to metadata
    const meta = (supaUser.user_metadata || {}) as any
    const rawRole = dbRole || String(meta.role || meta.user_type || meta.userType || '').toLowerCase()

    const role =
      ['admin', 'administrador', 'super_admin', 'agency_admin', 'company_admin'].includes(rawRole)
        ? 'Administrador'
        : ['agent', 'agente', 'support_agent', 'support_manager'].includes(rawRole)
          ? 'Agente'
          : 'Cliente'

    const { searchParams } = new URL(request.url)
    const qCompanyId = searchParams.get('companyId')?.trim() || ''
    const qAgentId = searchParams.get('agentId')?.trim() || ''
    const qStatus = searchParams.get('status')?.trim() || ''

    const where: string[] = []
    const values: any[] = []
    let idx = 1

    if (role === 'Agente') {
      where.push(`
        (
          t.assigned_to_user_id = $${idx}
          OR (
            t.assigned_to_user_id IS NULL
            AND t.id IN (
              -- 1. Reglas manuales (agent_assignments)
              SELECT t2.id
              FROM tickets t2
              JOIN ticket_reasons tr2 ON t2.reason_id = tr2.id
              JOIN agent_assignments aa ON TRIM(LOWER(aa.category)) = TRIM(LOWER(tr2.category))
              WHERE aa.agent_id = $${idx}
                AND (TRIM(LOWER(aa.subcategory)) = TRIM(LOWER(tr2.subcategory)) OR aa.subcategory IS NULL OR aa.subcategory = '')
              
              UNION
              
              -- 2. Asignación por Rol (Gestor / parent_manager / component_internal_assignments)
              SELECT t3.id
              FROM tickets t3
              JOIN ticket_reasons tr3 ON t3.reason_id = tr3.id
              JOIN service_components sc ON TRIM(LOWER(sc.name)) = TRIM(LOWER(tr3.category))
              LEFT JOIN service_components sc_parent ON sc.subcategory = sc_parent.subcategory AND sc_parent.priority = 0 AND sc_parent.active = true
              JOIN (
                -- Perfiles que el usuario tiene
                SELECT uip.internal_profile_id
                FROM user_internal_profiles uip
                WHERE uip.user_id = $${idx} AND uip.active = true
              ) my_profiles ON (
                -- El perfil coincide con el parent_manager del componente
                EXISTS (SELECT 1 FROM internal_profiles ip WHERE ip.id = my_profiles.internal_profile_id AND TRIM(LOWER(ip.name)) = TRIM(LOWER(sc.parent_manager)))
                OR
                -- El perfil coincide con el parent_manager del padre
                (sc.priority != 0 AND EXISTS (SELECT 1 FROM internal_profiles ip WHERE ip.id = my_profiles.internal_profile_id AND TRIM(LOWER(ip.name)) = TRIM(LOWER(sc_parent.parent_manager))))
                OR
                -- El perfil está asignado explícitamente al componente
                EXISTS (SELECT 1 FROM component_internal_assignments cia WHERE cia.component_id = sc.id AND cia.internal_profile_id = my_profiles.internal_profile_id AND cia.active = true)
                OR
                -- El perfil está asignado explícitamente al padre
                (sc.priority != 0 AND EXISTS (SELECT 1 FROM component_internal_assignments cia WHERE cia.component_id = sc_parent.id AND cia.internal_profile_id = my_profiles.internal_profile_id AND cia.active = true))
              )
            )
          )
        )
      `)
      values.push(userId)
      idx++
    }

    if (role === 'Cliente') {
      // Get user's company_id from users table
      const { rows: userRows } = await pool.query(
        `SELECT company_id FROM users WHERE id = $1 LIMIT 1;`,
        [userId]
      )

      const userCompanyId = userRows[0]?.company_id
      if (userCompanyId) {
        where.push(`t.company_id = $${idx}`)
        values.push(userCompanyId)
        idx++
      } else {
        // If no company_id, client sees no tickets
        where.push(`1=0`)
      }

      where.push(`(tr.category IS NULL OR tr.category !~* 'comit[eé]\\s+interno')`)
    }

    if (qCompanyId) {
      where.push(`t.company_id = $${idx}`)
      values.push(qCompanyId)
      idx++
    }

    if (qAgentId) {
      where.push(`t.assigned_to_user_id = $${idx}`)
      values.push(qAgentId)
      idx++
    }

    if (qStatus) {
      where.push(`t.status = $${idx}`)
      values.push(qStatus)
      idx++
    }

    const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : ''

    const sql = `
      SELECT 
        t.id,
        t.ticket_number,
        t.title,
        t.description,
        t.status,
        tr.category,
        tr.subcategory,
        p.name AS priority,
        t.sla_due_date,
        t.closed_at,
        t.resolved_at,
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
        t.created_at,
        COALESCE(c.name, cu_company.name) AS company_name,
        t.company_id
      FROM tickets t
      LEFT JOIN users u ON t.assigned_to_user_id = u.id
      LEFT JOIN ticket_reasons tr ON t.reason_id = tr.id
      LEFT JOIN ticket_priorities p ON p.id = t.priority_id
      LEFT JOIN companies c ON t.company_id = c.id
      LEFT JOIN users cu ON t.customer_id = cu.id
      LEFT JOIN companies cu_company ON cu.company_id = cu_company.id
      ${whereClause}
      ORDER BY t.created_at DESC;
    `

    const { rows } = await pool.query(sql, values)
    return NextResponse.json({ tickets: rows }, { status: 200 })
  } catch (error: any) {
    console.error('Error fetching tickets:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const supaUser = await getUserFromRequest()
    if (!supaUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    let userId = supaUser.id
    const email = supaUser.email || null
    const meta = (supaUser.user_metadata || {}) as any
    const userName = (meta.name as string) || (email ? email.split('@')[0] : 'Usuario Ticket')
    const userType = (meta.user_type || meta.userType || meta.role || 'customer') as string
    const userCompanyId = (meta.company_id || meta.companyId || null) as string | null

    const formData = await request.formData()
    const title = (formData.get('title') as string) || ''
    const description = (formData.get('description') as string) || ''
    const category = (formData.get('category') as string) || ''
    const subcategory = (formData.get('subcategory') as string) || ''
    const clientPriority = (formData.get('priority') as string)?.trim() || ''
    const files = formData.getAll('attachments') as File[]
    const formCompanyId = (formData.get('companyId') as string) || null
    const adminAgentId = (formData.get('agent_id') as string) || null
    const adminResolutionDate = (formData.get('resolution_date') as string) || null
    const adminCustomerId = (formData.get('customer_id') as string) || null

    if (!title || !description || !category || !subcategory || !clientPriority) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    if (isInternalOnlyComponentName(category)) {
      return NextResponse.json(
        { error: 'Este componente es interno y no admite tickets desde el portal del cliente' },
        { status: 400 }
      )
    }

    let companyId: string
    try {
      if (formCompanyId) {
        companyId =
          (await tryExactId(formCompanyId)) ||
          (await findCompanyIdByCookieOrCandidate(formCompanyId)) ||
          (await resolveCompanyId(request, { companyId: userCompanyId, email }))
      } else {
        companyId = await resolveCompanyId(request, { companyId: userCompanyId, email })
      }

      // ✅ Requerimiento: Categorías "Errores" y "Nuevos requerimientos" se asignan a ScaleHackerLab
      const subLow = subcategory.toLowerCase().trim()
      if (subLow === 'errores' || subLow === 'nuevos requerimientos') {
        companyId = 'company_scalehackerlab'
      }
    } catch (err) {
      console.error('[tickets POST] company resolve error:', err)
      return NextResponse.json(
        { error: 'No se pudo determinar la empresa del usuario' },
        { status: 400 }
      )
    }

    const { rows: reasonRows } = await pool.query(
      `SELECT id AS reason_id
       FROM ticket_reasons
       WHERE TRIM(LOWER(category))=TRIM(LOWER($1))
         AND TRIM(LOWER(subcategory))=TRIM(LOWER($2))
       LIMIT 1;`,
      [category.trim(), subcategory.trim()]
    )

    const reasonId = reasonRows[0]?.reason_id

    let finalReasonId = reasonId

    if (!finalReasonId) {
      // Si no existe en ticket_reasons, verificar si es un Caso de Uso válido de un componente
      const { rows: componentRows } = await pool.query(
        `SELECT id, support_use_cases 
         FROM service_components 
         WHERE TRIM(LOWER(name))=TRIM(LOWER($1)) AND active=true
         LIMIT 1`,
        [category.trim()]
      )

      if (componentRows.length > 0) {
        const comp = componentRows[0]
        let isValidUseCase = false

        if (comp.support_use_cases) {
          try {
            const cases = JSON.parse(comp.support_use_cases)
            if (Array.isArray(cases)) {
              // Buscar coincidencias en el JSON (string simple o objeto con label)
              const match = cases.find((uc: any) => {
                const label = typeof uc === 'string' ? uc : uc.label
                return label && label.trim().toLowerCase() === subcategory.trim().toLowerCase()
              })
              if (match) isValidUseCase = true
            }
          } catch (e) {
            // Fallback para formato legacy csv
            const parts = comp.support_use_cases.split(',')
            if (parts.some((p: string) => p.trim().toLowerCase() === subcategory.trim().toLowerCase())) {
              isValidUseCase = true
            }
          }
        }

        if (isValidUseCase) {
          // Verificar si ya existe
          const { rows: existingReason } = await pool.query(
            `SELECT id FROM ticket_reasons WHERE TRIM(LOWER(category))=TRIM(LOWER($1)) AND TRIM(LOWER(subcategory))=TRIM(LOWER($2)) LIMIT 1`,
            [category.trim(), subcategory.trim()]
          )

          if (existingReason.length > 0) {
            finalReasonId = existingReason[0].id
          } else {
            await syncTicketReasonsSequence()
            // Crear si no existe
            const { rows: newReason } = await pool.query(
              `INSERT INTO ticket_reasons (category, subcategory, active)
               VALUES ($1, $2, true)
               RETURNING id;`,
              [category.trim(), subcategory.trim()]
            )
            finalReasonId = newReason[0].id
          }
        }
      }
    }

    if (!finalReasonId) {
      return NextResponse.json({ error: 'Razón no encontrada o no válida para este componente' }, { status: 400 })
    }

    // Usar finalReasonId en adelante
    const reasonIdToUse = finalReasonId

    const { rows: priorityRows } = await pool.query(
      `SELECT id, name, sla_hours
       FROM ticket_priorities
       WHERE TRIM(LOWER(name))=TRIM(LOWER($1))
       LIMIT 1;`,
      [clientPriority.toLowerCase()]
    )

    const priorityId = priorityRows[0]?.id
    const priorityName = priorityRows[0]?.name as string | undefined

    if (!priorityId) {
      return NextResponse.json({ error: 'Prioridad seleccionada no válida' }, { status: 400 })
    }

    let slaDeadline: Date
    if (adminResolutionDate) {
      slaDeadline = new Date(adminResolutionDate)
      slaDeadline.setHours(23, 59, 59, 999)
    } else {
      slaDeadline = calcularSlaDeadlineDesdeAhora(priorityName || clientPriority)
    }

    const { rows: existingUser } = await pool.query(`SELECT id FROM users WHERE id=$1 LIMIT 1;`, [
      userId,
    ])

    if (existingUser.length === 0) {
      if (email) {
        const { rows: emailUser } = await pool.query(
          `SELECT id FROM users WHERE email=$1 LIMIT 1;`,
          [email]
        )

        if (emailUser.length > 0) {
          userId = emailUser[0].id
        } else {
          // Validate company exists before inserting user
          const { rows: companyExists } = await pool.query(
            `SELECT id FROM companies WHERE id = $1 LIMIT 1;`,
            [companyId]
          )

          if (companyExists.length === 0) {
            console.warn(`[tickets POST] Company ${companyId} does not exist, skipping user insert`)
            // Don't insert user with invalid company_id - set to null instead
            await pool.query(
              `INSERT INTO users (id,name,email,user_type,company_id,is_active,created_at)
               VALUES ($1,$2,$3,$4,NULL,TRUE,NOW())
               ON CONFLICT (id) DO NOTHING;`,
              [userId, userName, email, userType]
            )
          } else {
            await pool.query(
              `INSERT INTO users (id,name,email,user_type,company_id,is_active,created_at)
               VALUES ($1,$2,$3,$4,$5,TRUE,NOW())
               ON CONFLICT (id) DO NOTHING;`,
              [userId, userName, email, userType, companyId]
            )
          }
        }
      } else {
        // Validate company exists before inserting user
        const { rows: companyExists } = await pool.query(
          `SELECT id FROM companies WHERE id = $1 LIMIT 1;`,
          [companyId]
        )

        if (companyExists.length === 0) {
          console.warn(`[tickets POST] Company ${companyId} does not exist, skipping user insert`)
          // Don't insert user with invalid company_id - set to null instead
          await pool.query(
            `INSERT INTO users (id,name,email,user_type,company_id,is_active,created_at)
             VALUES ($1,$2,$3,$4,NULL,TRUE,NOW())
             ON CONFLICT (id) DO NOTHING;`,
            [userId, userName, 'sin-email@system.local', userType]
          )
        } else {
          await pool.query(
            `INSERT INTO users (id,name,email,user_type,company_id,is_active,created_at)
             VALUES ($1,$2,$3,$4,$5,TRUE,NOW())
             ON CONFLICT (id) DO NOTHING;`,
            [userId, userName, 'sin-email@system.local', userType, companyId]
          )
        }
      }
    }

    const { rows: comp } = await pool.query(`SELECT name, code FROM companies WHERE id=$1 LIMIT 1`, [
      companyId,
    ])

    const companyLabel = comp[0]?.name || 'CLIENT'
    const companyCode =
      (comp[0]?.code as string | null)?.toUpperCase().slice(0, 5) ||
      companyCodeFromName(companyLabel)

    const year = new Date().getFullYear()

    const { rows: counter } = await pool.query(
      `INSERT INTO ticket_counters (year,company_id,last_number)
       VALUES ($1,$2,1)
       ON CONFLICT (year,company_id)
       DO UPDATE SET last_number=ticket_counters.last_number+1
       RETURNING last_number;`,
      [year, companyId]
    )

    const seq = counter[0].last_number
    const ticketNumber = `${year}-${companyCode}-${String(seq).padStart(3, '0')}`
    let uploadedAttachments: { url: string; name: string }[] = []

    if (files.length > 0) {
      for (const file of files) {
        const ext = file.name.includes('.') ? file.name.split('.').pop() : 'bin'
        const fileName = `ticket_${ticketNumber}_${Date.now()}_${Math.random()
          .toString(36)
          .slice(2)}.${ext}`

        const buffer = Buffer.from(await file.arrayBuffer())

        const { error } = await supabaseStorage.storage
          .from('tickets')
          .upload(`attachments/${fileName}`, buffer, {
            contentType: file.type,
            upsert: false,
          })

        if (!error) {
          const { data } = supabaseStorage.storage
            .from('tickets')
            .getPublicUrl(`attachments/${fileName}`)

          uploadedAttachments.push({
            url: data.publicUrl,
            name: file.name,
          })
        }
      }
    }

    // ✅ Resolver customer_id obligatorio
    let finalCustomerId = adminCustomerId

    if (!finalCustomerId) {
      const adminRoles = ['admin', 'administrador', 'super_admin', 'agency_admin', 'company_admin', 'agente', 'agent', 'support_agent']
      const isStaff = adminRoles.some(r => userType.toLowerCase().includes(r)) || userType === 'staff'

      if (!isStaff) {
        // Si es cliente, él mismo es el customer afectado
        finalCustomerId = userId
      } else if (companyId) {
        // Si es admin, buscar el contacto principal de la empresa
        try {
          const { rows: clientRows } = await pool.query(
            `SELECT main_contact_id FROM clients WHERE company_id = $1 LIMIT 1`,
            [companyId]
          )
          if (clientRows[0]?.main_contact_id) {
            finalCustomerId = clientRows[0].main_contact_id
          } else {
            // Fallback: cualquier usuario de esa empresa
            const { rows: anyUser } = await pool.query(
              `SELECT id FROM users WHERE company_id = $1 AND is_active = true LIMIT 1`,
              [companyId]
            )
            if (anyUser.length > 0) {
              finalCustomerId = anyUser[0].id
            }
          }
        } catch (e) {
          console.warn('[tickets POST] Error resolving customer_id for admin:', e)
        }
      }
    }

    const insertQuery = `
      INSERT INTO tickets
        (
          company_id,
          ticket_number,
          title,
          description,
          status,
          reason_id,
          priority_id,
          customer_id,
          sla_due_date,
          attachments,
          created_by_user_id,
          created_at
        )
      VALUES
        ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,NOW())
      RETURNING id, ticket_number, priority_id;
    `

    const insertValues = [
      companyId,
      ticketNumber,
      title,
      description,
      'ABIERTO',
      reasonIdToUse,
      priorityId,
      finalCustomerId || null,
      slaDeadline.toISOString(),
      JSON.stringify(uploadedAttachments),
      userId,
    ]

    const result = await pool.query(insertQuery, insertValues)
    const ticketId = result.rows[0].id

    type AgentStrict = { id: string; name: string; email: string }
    let assignedAgent: AgentStrict | null = null

    // ✅ Diagnóstico de asignación
    console.log(`[Tickets POST] Iniciando asignación para: ${category} / ${subcategory}`);

    // ✅ Si admin asignó agente, usar ese; sino buscar por rol gestor del componente o reglas específicas
    if (adminAgentId) {
      console.log(`[Tickets POST] Admin asignó agente directamente: ${adminAgentId}`);
      const { rows: adminAgentRows } = await pool.query(
        `SELECT u.id, u.name, u.email FROM users u WHERE u.id=$1 LIMIT 1;`,
        [adminAgentId]
      )
      if (adminAgentRows.length > 0) {
        assignedAgent = adminAgentRows[0] as AgentStrict
        console.log(`[Tickets POST] Agente admin confirmado: ${assignedAgent.name}`);
      }
    } else {
      // 1. Buscar "Gestor" asignado al componente (Rol principal)
      console.log(`[Tickets POST] Buscando agente por Rol Gestor del componente...`);
      const { rows: roleBasedAgents } = await pool.query(
        `
        WITH component_info AS (
          SELECT id, priority, subcategory, parent_manager
          FROM service_components
          WHERE TRIM(LOWER(name)) = TRIM(LOWER($1))
          LIMIT 1
        ),
        resolved_components AS (
          -- El componente mismo
          SELECT id, parent_manager FROM component_info
          UNION ALL
          -- El padre (Priority 0) de la misma subcategoría para capturar herencia de roles
          SELECT sc.id, sc.parent_manager
          FROM service_components sc
          JOIN component_info ci ON sc.subcategory = ci.subcategory
          WHERE sc.priority = 0
            AND ci.priority != 0
            AND sc.active = true
        ),
        all_potential_roles AS (
          -- Roles por asignación explícita en component_internal_assignments
          SELECT cia.internal_profile_id as profile_id, 2 as priority_score
          FROM resolved_components rc
          JOIN component_internal_assignments cia ON rc.id = cia.component_id
          WHERE cia.active = true
          UNION ALL
          -- Roles definidos en parent_manager name (El "Rol Gestor" directo)
          SELECT ip.id as profile_id, 1 as priority_score
          FROM resolved_components rc
          JOIN internal_profiles ip ON TRIM(LOWER(ip.name)) = TRIM(LOWER(rc.parent_manager))
          WHERE ip.active = true
        )
        SELECT u.id, u.name, u.email, apr.priority_score
        FROM all_potential_roles apr
        JOIN user_internal_profiles uip ON apr.profile_id = uip.internal_profile_id
        JOIN users u ON uip.user_id = u.id
        WHERE uip.active = true
          AND u.is_active = true
        ORDER BY apr.priority_score ASC, RANDOM()
        LIMIT 1;
        `,
        [category.trim()]
      )

      if (roleBasedAgents.length > 0) {
        assignedAgent = roleBasedAgents[0] as AgentStrict
        console.log(`[Tickets POST] Agente encontrado por ROL GESTOR: ${assignedAgent.name} (ID: ${assignedAgent.id})`);
      } else {
        // 2. Fallback: Reglas manuales por categoría/subcategoría (agent_assignments)
        console.log(`[Tickets POST] No se encontró Gestor por rol. Buscando en agent_assignments manuales...`);
        const { rows: assigned } = await pool.query(
          `SELECT u.id, u.name, u.email
           FROM agent_assignments aa
           JOIN users u ON aa.agent_id = u.id
           WHERE TRIM(LOWER(aa.category)) = TRIM(LOWER($1))
             AND (TRIM(LOWER(aa.subcategory)) = TRIM(LOWER($2)) OR aa.subcategory IS NULL OR aa.subcategory = '')
           ORDER BY (CASE WHEN TRIM(LOWER(aa.subcategory)) = TRIM(LOWER($2)) THEN 0 ELSE 1 END) ASC
           LIMIT 1;`,
          [category.trim(), subcategory.trim()]
        )

        if (assigned.length > 0) {
          assignedAgent = assigned[0] as AgentStrict
          console.log(`[Tickets POST] Agente encontrado por agent_assignments: ${assignedAgent.name}`);
        } else {
          console.log(`[Tickets POST] ⚠️ No se encontró ningún agente sugerido para esta combinación.`);
        }
      }
    }

    if (assignedAgent) {
      console.log(`[Tickets POST] ✅ Asignando ticket ${ticketNumber} a: ${assignedAgent.name}`);
      await pool.query(`UPDATE tickets SET assigned_to_user_id=$1 WHERE id=$2;`, [
        assignedAgent.id,
        ticketId,
      ])
    } else {
      console.warn(`⚠️ No se encontró agente para ${category} → ${subcategory}`)
    }

    const assignedToPayload: AgentStrict = assignedAgent ?? {
      id: 'unassigned',
      name: 'Sin asignar',
      email: 'no-reply@system.local',
    }

    // ✅ Obtener nombre de la empresa para notificaciones
    const { rows: companyRows } = await pool.query(
      `SELECT name FROM companies WHERE id = $1 LIMIT 1;`,
      [companyId]
    )
    const companyName = companyRows[0]?.name || 'Cliente'

    const ticketCreatedPayload = {
      ticketId,
      ticketNumber,
      title,
      description,
      category,
      subcategory,
      priority: priorityName || clientPriority,
      user: {
        id: userId,
        name: userName,
        email,
      },
      company: { id: companyId, name: companyName },
      assignedTo: assignedToPayload,
      assigned_to: assignedToPayload,
      created_by: {
        id: userId,
        name: userName,
        email,
      },
      createdAt: new Date().toISOString(),
    }

    await fetch('https://n8n.mt-agencia.com/webhook/ticket-creado', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(ticketCreatedPayload),
    })
      .then(async (res) => {
        if (res.ok) {
          console.log(`[tickets POST] n8n ticket-creado delivered: ${res.status}`)
          return
        }

        const errorText = await res.text().catch(() => '')
        console.warn('[tickets POST] n8n ticket-creado non-2xx:', res.status, errorText)
      })
      .catch((e) => console.warn('[tickets POST] n8n ticket-creado failed:', e))

    // ✅ Centralized In-App & Admin Monitoring Notification
    try {
      const ticketSnapshot = await fetchTicketSnapshot(ticketId)
      if (ticketSnapshot) {
        await notifyTicketChange({
          ticketId,
          actor: {
            userId,
            email,
            name: userName,
            role: userType,
          },
          event: 'ticket_created',
          before: ticketSnapshot,
          after: ticketSnapshot,
          companyId,
        })
      }
    } catch (err) {
      console.error('[tickets POST] notification failed:', err)
    }

    const { rows: fullTicketRows } = await pool.query(
      `
      SELECT 
        t.id,
        t.ticket_number,
        t.title,
        t.description,
        t.status,
        tr.category,
        tr.subcategory,
        p.name AS priority,
        t.sla_due_date,
        t.resolved_at,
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
        t.created_at,
        COALESCE(c.name, cu_company.name) AS company_name,
        t.company_id
      FROM tickets t
      LEFT JOIN users u ON t.assigned_to_user_id = u.id
      LEFT JOIN ticket_reasons tr ON t.reason_id = tr.id
      LEFT JOIN ticket_priorities p ON p.id = t.priority_id
      LEFT JOIN companies c ON t.company_id = c.id
      LEFT JOIN users cu ON t.customer_id = cu.id
      LEFT JOIN companies cu_company ON cu.company_id = cu_company.id
      WHERE t.id = $1
      LIMIT 1;
      `,
      [ticketId]
    )

    return NextResponse.json({ success: true, ticket: fullTicketRows[0] }, { status: 201 })
  } catch (error: any) {
    console.error('[tickets POST] error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
