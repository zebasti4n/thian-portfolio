// src/lib/tickets/notifyTicketChange.ts
import { pool } from '@/lib/server/db'
import { createNotification } from '@/lib/notifications'

type RecipientKind = 'cliente' | 'agente' | 'admin'
type Recipient = { id?: string; name: string; email: string; kind: RecipientKind }

export type TicketAttachment = { url: string; name?: string | null }

export type TicketSnapshot = {
  id: string
  ticket_number: string | null
  title: string | null
  description: string | null
  status: string | null
  category: string | null
  subcategory: string | null
  priority: string | null
  sla_due_date: string | null
  assigned_to_user_id: string | null
  assigned_to_name: string | null
  assigned_to_email: string | null

  created_by_user_id: string | null
  created_by_name: string | null
  created_by_email: string | null

  customer_id: string | null
  customer_name: string | null
  customer_email: string | null

  attachments: TicketAttachment[]
  updated_at: string | null
}

export type Actor = {
  userId: string
  email: string | null
  name: string | null
  role: string
}

type Change = { field: string; label: string; before: any; after: any }

const WEBHOOK_URL =
  process.env.N8N_TICKETS_WEBHOOK_URL ||
  process.env.N8N_WEBHOOK_URL ||
  'https://n8n.mt-agencia.com/webhook/notificador'

const DEBUG =
  process.env.N8N_WEBHOOK_DEBUG === '1' ||
  process.env.DEBUG_N8N === '1' ||
  process.env.NODE_ENV !== 'production'

function safeLower(v: any) {
  return String(v ?? '').trim().toLowerCase()
}

function normalizeStatus(s: any) {
  const v = safeLower(s)
  if (v === 'resuelto') return 'SOLUCIONADO'
  if (v === 'aprobado por el cliente' || v === 'aprobado cliente') return 'APROBADO CLIENTE'
  if (v === 'cerrado') return 'CERRADO'
  if (v === 'abierto') return 'ABIERTO'
  if (v === 'en progreso' || v === 'en_progreso') return 'EN PROGRESO'
  if (v === 'espera cliente' || v === 'espera_cliente') return 'ESPERA CLIENTE'
  if (v === 'espera agente' || v === 'espera_agente') return 'ESPERA AGENTE'
  if (v === 'cancelado' || v === 'anulado') return 'CANCELADO'
  return String(s ?? '').trim()
}

function titleCaseEs(s: string) {
  const t = String(s || '').trim().toLowerCase()
  if (!t) return ''
  return t.replace(/\b\p{L}/gu, m => m.toUpperCase())
}

function formatStatusHuman(s: any) {
  const norm = normalizeStatus(s)
  const map: Record<string, string> = {
    ABIERTO: 'Abierto',
    'EN PROGRESO': 'En progreso',
    'ESPERA CLIENTE': 'Espera cliente',
    'ESPERA AGENTE': 'Espera agente',
    SOLUCIONADO: 'Solucionado',
    'APROBADO CLIENTE': 'Aprobado cliente',
    CERRADO: 'Cerrado',
  }
  return map[norm] || titleCaseEs(norm)
}

function fieldLabel(field: string) {
  const map: Record<string, string> = {
    status: 'Estado',
    title: 'Título',
    description: 'Descripción',
    category: 'Categoría',
    subcategory: 'Subcategoría',
    priority: 'Prioridad',
    sla_due_date: 'Fecha límite (SLA)',
    assigned_to_user_id: 'Asignación',
    attachments: 'Adjuntos',
  }
  return map[field] || field
}

function isIsoLikeDate(s: string) {
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s)
}

function formatDateHuman(v: any) {
  const s = String(v ?? '').trim()
  if (!s) return null

  const d = isIsoLikeDate(s) ? new Date(s) : new Date(s)
  if (Number.isNaN(d.getTime())) return s

  return new Intl.DateTimeFormat('es-CO', {
    timeZone: 'America/Bogota',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(d)
}

function safeParseAttachments(v: any): TicketAttachment[] {
  let arr: any[] = []
  try {
    if (Array.isArray(v)) arr = v
    else if (typeof v === 'string' && v.trim()) arr = JSON.parse(v)
  } catch {
    arr = []
  }
  if (!Array.isArray(arr)) arr = []

  const out: TicketAttachment[] = arr
    .map(x => ({
      url: String(x?.url ?? '').trim(),
      name: x?.name != null ? String(x.name).trim() : null,
    }))
    .filter(x => x.url)

  return out
}

function inferNameFromUrl(url: string) {
  try {
    const u = new URL(url)
    const last = u.pathname.split('/').pop() || ''
    return decodeURIComponent(last) || 'archivo'
  } catch {
    const last = String(url).split('/').pop() || 'archivo'
    return last
  }
}

function attachmentsKey(a: TicketAttachment) {
  return a.url
}

function diffAttachments(a: TicketAttachment[], b: TicketAttachment[]) {
  const A = new Map<string, TicketAttachment>()
  const B = new Map<string, TicketAttachment>()

    ; (a || []).forEach(x => A.set(attachmentsKey(x), x))
    ; (b || []).forEach(x => B.set(attachmentsKey(x), x))

  const added: TicketAttachment[] = []
  const removed: TicketAttachment[] = []

  for (const [k, v] of B.entries()) if (!A.has(k)) added.push(v)
  for (const [k, v] of A.entries()) if (!B.has(k)) removed.push(v)

  return { added, removed }
}

function describeAttachmentsDelta(delta: { added: TicketAttachment[]; removed: TicketAttachment[] }) {
  const added = delta.added || []
  const removed = delta.removed || []

  const addedNames = added.map(a => a.name || inferNameFromUrl(a.url))
  const removedNames = removed.map(a => a.name || inferNameFromUrl(a.url))

  const parts: string[] = []
  if (added.length) parts.push(`Se cargó${added.length === 1 ? '' : 'ron'} ${added.length} archivo${added.length === 1 ? '' : 's'}: ${addedNames.join(', ')}`)
  if (removed.length) parts.push(`Se removió${removed.length === 1 ? '' : 'ron'} ${removed.length} archivo${removed.length === 1 ? '' : 's'}: ${removedNames.join(', ')}`)

  return parts.length ? parts.join(' | ') : 'Sin cambios en adjuntos'
}

function computeChanges(before: TicketSnapshot, after: TicketSnapshot): Change[] {
  const changes: Change[] = []

  const bStatus = normalizeStatus(before.status)
  const aStatus = normalizeStatus(after.status)
  if (bStatus !== aStatus) {
    changes.push({ field: 'status', label: fieldLabel('status'), before: bStatus, after: aStatus })
  }

  const fields: Array<keyof TicketSnapshot> = [
    'title',
    'description',
    'category',
    'subcategory',
    'priority',
    'sla_due_date',
    'assigned_to_user_id',
  ]

  for (const f of fields) {
    const bv = before[f] ?? null
    const av = after[f] ?? null
    if (String(bv ?? '') !== String(av ?? '')) {
      changes.push({ field: String(f), label: fieldLabel(String(f)), before: bv, after: av })
    }
  }

  const att = diffAttachments(before.attachments || [], after.attachments || [])
  if (att.added.length || att.removed.length) {
    changes.push({
      field: 'attachments',
      label: fieldLabel('attachments'),
      before: 'Sin cambios',
      after: describeAttachmentsDelta(att),
    })
  }

  return changes
}

function formatChangeValue(field: string, val: any) {
  if (val == null) return null
  if (field === 'status') return formatStatusHuman(val)
  if (field === 'sla_due_date') return formatDateHuman(val)
  if (field === 'attachments') return String(val)
  return String(val)
}

function buildChangesPretty(changes: Change[]) {
  return changes.map(c => ({
    field: c.field,
    label: c.label,
    before: formatChangeValue(c.field, c.before),
    after: formatChangeValue(c.field, c.after),
  }))
}

export async function fetchTicketSnapshot(ticketId: string): Promise<TicketSnapshot | null> {
  const { rows } = await pool.query(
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
      t.assigned_to_user_id,
      COALESCE(
        au.name,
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
      au.email AS assigned_to_email,

      -- ✅ owner real
      t.created_by_user_id,
      cb.name AS created_by_name,
      cb.email AS created_by_email,

      -- compat
      t.customer_id,
      cu.name AS customer_name,
      cu.email AS customer_email,

      t.attachments,
      t.updated_at
    FROM tickets t
    LEFT JOIN users au ON au.id = t.assigned_to_user_id
    LEFT JOIN users cb ON cb.id = t.created_by_user_id
    LEFT JOIN users cu ON cu.id = t.customer_id
    LEFT JOIN ticket_reasons tr ON tr.id = t.reason_id
    LEFT JOIN ticket_reason_priorities trp ON trp.reason_id = tr.id
    LEFT JOIN ticket_priorities p ON p.id = trp.priority_id
    WHERE t.id = $1
    LIMIT 1;
    `,
    [ticketId]
  )

  if (!rows?.[0]) return null
  const r = rows[0]

  return {
    id: r.id,
    ticket_number: r.ticket_number ?? null,
    title: r.title ?? null,
    description: r.description ?? null,
    status: r.status ?? null,
    category: r.category ?? null,
    subcategory: r.subcategory ?? null,
    priority: r.priority ?? null,
    sla_due_date: r.sla_due_date ? new Date(r.sla_due_date).toISOString() : null,

    assigned_to_user_id: r.assigned_to_user_id ?? null,
    assigned_to_name: r.assigned_to_name ?? null,
    assigned_to_email: r.assigned_to_email ?? null,

    created_by_user_id: r.created_by_user_id ?? null,
    created_by_name: r.created_by_name ?? null,
    created_by_email: r.created_by_email ?? null,

    customer_id: r.customer_id ?? null,
    customer_name: r.customer_name ?? null,
    customer_email: r.customer_email ?? null,

    attachments: safeParseAttachments(r.attachments),
    updated_at: r.updated_at ? new Date(r.updated_at).toISOString() : null,
  }
}

async function findAgentByCategorySubcategory(category: string | null, subcategory: string | null) {
  if (!category) return null

  const { rows } = await pool.query(
    `
    SELECT u.id, u.name, u.email
    FROM agent_assignments aa
    JOIN users u ON aa.agent_id = u.id
    WHERE LOWER(aa.category) = LOWER($1)
      AND (aa.subcategory IS NULL OR LOWER(aa.subcategory) = LOWER($2))
    LIMIT 1;
    `,
    [category, subcategory || '']
  )

  if (!rows?.[0]?.email) return null
  return { id: rows[0].id, name: rows[0].name, email: rows[0].email }
}

async function resolveAssignedManager(ticket: TicketSnapshot) {
  let managerId = ticket.assigned_to_user_id
  let managerName = ticket.assigned_to_name || 'Asignacion pendiente'
  let managerEmail = ticket.assigned_to_email

  if (!managerEmail) {
    const fallback = await findAgentByCategorySubcategory(ticket.category, ticket.subcategory)
    if (fallback) {
      managerId = fallback.id || managerId
      managerName = fallback.name || managerName
      managerEmail = fallback.email || managerEmail
    }
  }

  return {
    id: managerId ?? null,
    name: managerName,
    email: managerEmail ?? null,
    role: 'GESTOR' as const,
  }
}

async function getAllAdmins(): Promise<Recipient[]> {
  try {
    const { rows } = await pool.query(
      `SELECT id, name, email FROM users WHERE LOWER(user_type) IN ('admin', 'administrador', 'super_admin', 'agency_admin', 'company_admin')`
    )
    return rows.map(r => ({ id: r.id, name: r.name, email: r.email, kind: 'admin' }))
  } catch (e) {
    console.error('[getAllAdmins] failed', e)
    return []
  }
}

async function getCompanyUsers(companyId: string): Promise<Recipient[]> {
  try {
    const { rows } = await pool.query(
      `SELECT id, name, email FROM users 
       WHERE company_id = $1 
         AND LOWER(user_type) NOT IN ('admin', 'administrador', 'super_admin', 'agency_admin', 'company_admin', 'agente', 'agent', 'support_agent')`,
      [companyId]
    )

    if (rows.length === 0) {
      const { rows: allRows } = await pool.query(
        `SELECT id, name, email FROM users WHERE company_id = $1 LIMIT 10`,
        [companyId]
      )
      return allRows.map(r => ({ id: r.id, name: r.name, email: r.email, kind: 'cliente' }))
    }

    return rows.map(r => ({ id: r.id, name: r.name, email: r.email, kind: 'cliente' }))
  } catch (e) {
    console.error('[getCompanyUsers] failed', e)
    return []
  }
}

async function getCompanyName(companyId?: string | null) {
  if (!companyId) return null

  try {
    const { rows } = await pool.query(
      'SELECT name FROM companies WHERE id = $1 LIMIT 1',
      [companyId]
    )

    const name = rows[0]?.name
    return name ? String(name) : null
  } catch (e) {
    console.error('[getCompanyName] failed', e)
    return null
  }
}

function uniqRecipients(list: Recipient[]) {
  const byIdentity = new Map<string, Recipient>()
  const byEmail = new Map<string, Recipient>()

  for (const r of list) {
    const email = safeLower(r.email)
    const id = String(r.id ?? '').trim()
    if (!email) continue

    if (id) {
      if (!byIdentity.has(id)) {
        byIdentity.set(id, r)
        byEmail.set(email, r)
      }
      continue
    }

    if (!byEmail.has(email)) byEmail.set(email, r)
  }

  return [...byEmail.values()]
}

async function pickRecipients(opts: {
  before: TicketSnapshot
  after: TicketSnapshot
  changes: Change[]
  event: string
  actor: Actor
  companyId?: string
}) {
  const { before, after, changes, event, actor, companyId } = opts
  const recipients: Recipient[] = []

  const status = normalizeStatus(after.status)
  const isOverdue = Boolean(after.sla_due_date && new Date(after.sla_due_date) < new Date())

  // 1. SIEMPRE notificar a la empresa del cliente si existe un companyId
  if (companyId) {
    const companyUsers = await getCompanyUsers(companyId)
    recipients.push(...companyUsers)
  }

  // 2. Notificar a los administradores de MT solo en eventos críticos o si no hay empresa
  const isAdminEvent = event === 'ticket_created' || status === 'ABIERTO' || isOverdue
  if (isAdminEvent || !companyId) {
    const admins = await getAllAdmins()
    recipients.push(...admins)
  }

  // 3. Notificar al asignado (Agente)
  let currentAgentEmail = after.assigned_to_email
  let currentAgentName = after.assigned_to_name || 'Agente'
  let currentAgentId = after.assigned_to_user_id

  if (!currentAgentEmail) {
    const fallback = await findAgentByCategorySubcategory(after.category, after.subcategory)
    if (fallback?.email) {
      currentAgentEmail = fallback.email
      currentAgentName = fallback.name || currentAgentName
      currentAgentId = fallback.id
    }
  }

  if (currentAgentEmail) {
    recipients.push({ id: currentAgentId || undefined, name: currentAgentName, email: currentAgentEmail, kind: 'agente' })
  }

  // 4. Notificar al anterior agente si cambió la asignación
  const assignChange = changes.find(c => c.field === 'assigned_to_user_id')
  if (assignChange) {
    const prevEmail = before.assigned_to_email
    const prevName = before.assigned_to_name || 'Agente'
    const prevId = before.assigned_to_user_id

    if (prevEmail && safeLower(prevEmail) !== safeLower(currentAgentEmail)) {
      recipients.push({ id: prevId || undefined, name: prevName, email: prevEmail, kind: 'agente' })
    }
  }

  const uniqueList = uniqRecipients(recipients)

  return uniqueList.filter(r => {
    const isActor = (r.id && r.id === actor.userId) || (safeLower(r.email) === safeLower(actor.email))
    if (isActor && event !== 'ticket_created') return false
    return true
  })
}

async function sendWebhook(payload: any) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 8000)

  try {
    const res = await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    })

    const text = await res.text().catch(() => '')
    if (!res.ok) console.warn('[notifyTicketChange] n8n returned non-2xx:', res.status)
  } catch (err) {
    console.warn('[notifyTicketChange] webhook failed:', err)
  } finally {
    clearTimeout(timeout)
  }
}

function buildHumanSummary(event: string, changesPretty: any[], after?: TicketSnapshot | null) {
  if (event === 'status_changed') {
    const status = formatStatusHuman(after?.status)
    return `El estado del ticket ha cambiado a: ${status}.`
  }
  if (event === 'comment_created') return 'Nuevo comentario en el ticket.'
  if (event === 'ticket_created') return 'Se creó un nuevo ticket.'
  if (event === 'ticket_updated') {
    const labels = (changesPretty || []).map((c: any) => c.label).filter(Boolean)
    return labels.length ? `Cambios: ${labels.join(', ')}.` : 'Se actualizó el ticket.'
  }
  return 'Actualización del ticket.'
}

function buildHumanTitle(event: string, after: TicketSnapshot, currentStatus: string, isOverdue: boolean) {
  const ticketNumber = after.ticket_number || 'N/A'

  if (event === 'ticket_created') return `Nuevo ticket: #${ticketNumber}`
  if (event === 'comment_created') return `Nuevo comentario en ticket: #${ticketNumber}`
  if (event === 'status_changed') return `Estado actualizado: #${ticketNumber}`

  if (currentStatus === 'CERRADO') return `Ticket cerrado: #${ticketNumber}`
  if (currentStatus === 'SOLUCIONADO') return `Ticket solucionado: #${ticketNumber}`
  if (currentStatus === 'CANCELADO') return `Ticket cancelado: #${ticketNumber}`
  if (isOverdue) return `Ticket vencido: #${ticketNumber}`

  return `Ticket actualizado: #${ticketNumber}`
}

export async function notifyTicketChange(opts: {
  ticketId: string
  actor: Actor
  event: 'ticket_updated' | 'comment_created' | 'ticket_created' | 'status_changed'
  before?: TicketSnapshot | null
  after?: TicketSnapshot | null
  companyId?: string
}) {
  const before = opts.before ?? (await fetchTicketSnapshot(opts.ticketId))
  const after = opts.after ?? (await fetchTicketSnapshot(opts.ticketId))
  if (!before || !after) return

  const changes = computeChanges(before, after)
  const changesPretty = buildChangesPretty(changes)

  if (opts.event !== 'comment_created' && opts.event !== 'ticket_created' && changes.length === 0) return

  const recipients = await pickRecipients({ before, after, changes, event: opts.event, actor: opts.actor, companyId: opts.companyId })
  if (!recipients.length) return

  const isOverdue = Boolean(after.sla_due_date && new Date(after.sla_due_date) < new Date())
  const currentStatus = normalizeStatus(after.status)
  const companyName = await getCompanyName(opts.companyId)
  const assignedManager = await resolveAssignedManager(after)
  const createdByName = after.created_by_name || after.customer_name || 'Usuario'
  const createdByEmail = after.created_by_email || after.customer_email || null

  const basePayload = {
    event: opts.event,
    ticketId: after.id,
    ticketNumber: after.ticket_number,
    title: after.title,
    description: after.description,
    status: formatStatusHuman(after.status),
    category: after.category,
    subcategory: after.subcategory,
    priority: after.priority,
    slaDueDate: formatDateHuman(after.sla_due_date),
    isOverdue,
    attachments: (after.attachments || []).map(a => ({
      url: a.url,
      name: a.name || inferNameFromUrl(a.url),
    })),
    changes: changesPretty,
    summary: buildHumanSummary(opts.event, changesPretty, after),
    actor: {
      id: opts.actor.userId,
      name: opts.actor.name,
      email: opts.actor.email,
      role: opts.actor.role,
    },
    created_by: {
      id: after.created_by_user_id,
      name: createdByName,
      email: createdByEmail,
    },
    created_by_name: createdByName,
    created_by_email: createdByEmail,
    assigned_to: assignedManager,
    assigned_to_name: assignedManager.name,
    assigned_to_email: assignedManager.email,
    assigned_to_role: assignedManager.role,
    company_name: companyName,
    company: companyName
      ? {
        id: opts.companyId || null,
        name: companyName,
      }
      : null,
    createdAt: new Date().toISOString(),
  }

  if (opts.event !== 'ticket_created') {
    const primaryRecipient = recipients[0] ?? null
    await sendWebhook({
      ...basePayload,
      sent_to: primaryRecipient?.email || null,
      recipient_id: primaryRecipient?.id || null,
      recipient_name: primaryRecipient?.name || null,
      recipient_kind: primaryRecipient?.kind || null,
      recipient: primaryRecipient,
      recipients,
    })
  }

  const summary = buildHumanSummary(opts.event, changesPretty, after)
  const link = `/dashboard/support/ticket/${after.id}`

  for (const r of recipients) {
    if (r.id) {
      if (r.id === opts.actor.userId && opts.event !== 'ticket_created') {
        continue
      }
      let type = 'info'
      let finalTitle = buildHumanTitle(opts.event, after, currentStatus, isOverdue)
      let finalSummary = summary

      if (r.kind === 'admin') {
        const isAbierto = currentStatus === 'ABIERTO'
        if (opts.event === 'ticket_created' || isAbierto) {
          type = 'admin-new'
          finalTitle = isAbierto && opts.event !== 'ticket_created'
            ? `🆕 Ticket Reabierto/Abierto: #${after.ticket_number}`
            : `🆕 Nuevo Ticket: #${after.ticket_number}`
        } else if (currentStatus === 'CERRADO') {
          type = 'admin-closed'
          finalTitle = `✅ Ticket Cerrado: #${after.ticket_number}`
        } else if (currentStatus === 'SOLUCIONADO') {
          type = 'admin-closed'
          finalTitle = `✅ Ticket Solucionado: #${after.ticket_number}`
        } else if (currentStatus === 'CANCELADO') {
          type = 'admin-closed'
          finalTitle = `❌ Ticket Cancelado: #${after.ticket_number}`
        } else if (isOverdue) {
          type = 'admin-overdue'
          finalTitle = `🚨 Ticket VENCIDO: #${after.ticket_number}`
          finalSummary = `El ticket se encuentra fuera de SLA. Estado: ${formatStatusHuman(after.status)}`
        }
      }

      console.log(`[notifyTicketChange] Creating notification for user ${r.id} (${r.kind}) type=${type} title=${finalTitle}`)
      await createNotification(r.id, finalTitle, finalSummary, link, type)
    }
  }
}
