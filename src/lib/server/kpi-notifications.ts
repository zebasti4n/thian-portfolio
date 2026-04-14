import { pool } from '@/lib/server/db'
import { createNotification } from '@/lib/notifications'

type KpiEvent =
  | 'kpi_creation'
  | 'kpi_approval_request'
  | 'kpi_closure'
  | 'kpi_modification'
  | 'kpi_partial_alert'
  | 'kpi_rejection'

type Recipient = {
  id: string
  name: string
  email: string | null
  role: string
}

type SendKpiNotificationInput = {
  quarterId: string
  clientId: string
  triggeredBy?: string | null
  event: KpiEvent
  comment?: string | null
  progressPercent?: number | null
  year?: number | null
  quarter?: number | null
}

const UUID_RX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

const ALLOWED_USER_TYPES = new Set([
  'administrador',
  'admin',
  'super_admin',
  'agency_admin',
  'company_admin',
  'agente',
  'agent',
  'cliente',
  'client',
  'customer',
])

const KPI_WEBHOOK_URL =
  process.env.N8N_KPI_WEBHOOK_URL ||
  process.env.N8N_WEBHOOK_URL ||
  'https://n8n.mt-agencia.com/webhook/notificador'

const KPI_TEST_EMAIL = (process.env.KPI_NOTIFICATION_TEST_EMAIL || '').trim() || null

let schemaChecked = false

function isUuid(value: unknown): value is string {
  return UUID_RX.test(String(value || ''))
}

function quarterLabel(q: number | null | undefined, y: number | null | undefined) {
  if (!q || !y) return 'este trimestre'
  return `Q${q} ${y}`
}

function effectiveRecipientEmail(email: string | null) {
  return KPI_TEST_EMAIL || email
}

async function ensureKpiNotificationsSchema() {
  if (schemaChecked) return

  await pool.query(`
    ALTER TABLE kpi_notifications
    ADD COLUMN IF NOT EXISTS read BOOLEAN DEFAULT FALSE;
  `)

  await pool.query(`
    ALTER TABLE kpi_notifications
    ADD COLUMN IF NOT EXISTS read_at TIMESTAMPTZ NULL;
  `)

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_kpi_notifications_read_at
    ON kpi_notifications(read_at);
  `)

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_kpi_notifications_type_created
    ON kpi_notifications(type, created_at DESC);
  `)

  schemaChecked = true
}

async function resolveRecipientsForClient(clientId: string): Promise<Recipient[]> {
  const { rows: clientRows } = await pool.query(
    `
      SELECT id, name, company_id, main_contact_id, trafficker, account_director, team_assignments
      FROM clients
      WHERE id = $1
      LIMIT 1
    `,
    [clientId]
  )

  const client = clientRows[0]
  if (!client) return []

  const candidateUserIds = new Set<string>()

  if (isUuid(client.main_contact_id)) candidateUserIds.add(client.main_contact_id)
  if (isUuid(client.trafficker)) candidateUserIds.add(client.trafficker)
  if (isUuid(client.account_director)) candidateUserIds.add(client.account_director)

  const { rows: profileRows } = await pool.query(
    `
      SELECT id
      FROM internal_profiles
      WHERE active = true
        AND UPPER(name) IN ('PLANNER', 'TRAFFICKER')
    `
  )
  const profileIdSet = new Set(profileRows.map((r: any) => String(r.id).toLowerCase()))

  const assignments = client.team_assignments && typeof client.team_assignments === 'object'
    ? client.team_assignments
    : {}

  for (const [roleIdRaw, userIdRaw] of Object.entries(assignments)) {
    const roleId = String(roleIdRaw || '').trim().toLowerCase()
    if (!profileIdSet.has(roleId)) continue

    if (Array.isArray(userIdRaw)) {
      userIdRaw.forEach((id) => {
        if (isUuid(id)) candidateUserIds.add(String(id))
      })
      continue
    }

    if (isUuid(userIdRaw)) candidateUserIds.add(String(userIdRaw))
  }

  const { rows: agencyAdmins } = await pool.query(
    `
      SELECT id
      FROM users
      WHERE is_active = true
        AND LOWER(user_type) IN ('administrador', 'admin', 'super_admin', 'agency_admin', 'company_admin')
    `
  )

  agencyAdmins.forEach((row: any) => {
    if (isUuid(row?.id)) candidateUserIds.add(String(row.id))
  })

  if (!isUuid(client.main_contact_id)) {
    const { rows: fallbackClientRows } = await pool.query(
      `
        SELECT id
        FROM users
        WHERE (client_id = $1 OR ($2::text <> '' AND company_id = $2))
          AND LOWER(user_type) IN ('cliente', 'client', 'customer')
          AND is_active = true
        ORDER BY created_at ASC
        LIMIT 1
      `,
      [client.id, client.company_id || '']
    )

    if (isUuid(fallbackClientRows[0]?.id)) {
      candidateUserIds.add(String(fallbackClientRows[0].id))
    }
  }

  if (candidateUserIds.size === 0) return []

  const { rows: users } = await pool.query(
    `
      SELECT id, name, email, user_type
      FROM users
      WHERE id = ANY($1::uuid[])
        AND is_active = true
    `,
    [Array.from(candidateUserIds)]
  )

  const recipients: Recipient[] = users
    .filter((u: any) => ALLOWED_USER_TYPES.has(String(u.user_type || '').toLowerCase()))
    .map((u: any) => ({
      id: String(u.id),
      name: String(u.name || u.email || 'Usuario'),
      email: u.email ? String(u.email) : null,
      role: String(u.user_type || ''),
    }))

  const hasClientRecipient = recipients.some((recipient) =>
    ['cliente', 'client', 'customer'].includes(String(recipient.role || '').toLowerCase())
  )

  if (!hasClientRecipient) {
    const { rows: fallbackClientRows } = await pool.query(
      `
        SELECT id, name, email, user_type
        FROM users
        WHERE (client_id = $1 OR ($2::text <> '' AND company_id = $2))
          AND LOWER(user_type) IN ('cliente', 'client', 'customer')
          AND is_active = true
        ORDER BY created_at ASC
        LIMIT 1
      `,
      [client.id, client.company_id || '']
    )

    const fallbackClient = fallbackClientRows[0]
    if (fallbackClient?.id && !recipients.some((recipient) => recipient.id === String(fallbackClient.id))) {
      recipients.push({
        id: String(fallbackClient.id),
        name: String(fallbackClient.name || fallbackClient.email || 'Usuario'),
        email: fallbackClient.email ? String(fallbackClient.email) : null,
        role: String(fallbackClient.user_type || 'cliente'),
      })
    }
  }

  return recipients
}

function buildTemplate(input: {
  event: KpiEvent
  companyName: string
  quarterText: string
  comment?: string | null
  progressPercent?: number | null
}) {
  const { event, companyName, quarterText, comment, progressPercent } = input

  if (event === 'kpi_creation') {
    return {
      subject: 'Se han configurado nuevos KPIs',
      body:
        `Se han configurado nuevos KPIs para la cuenta de ${companyName}.\n` +
        'Te invitamos a ingresar al portal Growth Hub para revisarlos y hacer seguimiento.',
      alertBody:
        `Se configuraron nuevos KPIs para ${companyName}.\n` +
        'Revisalos en el modulo de KPIs y haz seguimiento desde el portal.',
      alert: true,
    }
  }

  if (event === 'kpi_approval_request') {
    return {
      subject: 'KPIs listos para aprobacion',
      body:
        'Tus KPIs estan listos para aprobacion.\n' +
        'Ingresa al portal Growth Hub para revisarlos y aprobarlos.\n\n' +
        'Ten en cuenta que esta aprobacion es definitiva y no podra modificarse posteriormente.\n' +
        `Los indicadores aprobados regiran tu contrato durante ${quarterText} y tendran plena validez contractual.`,
      alertBody:
        `Los KPIs de ${companyName} estan listos para aprobacion.\n` +
        'Revisalos en el modulo de KPIs y completa la aprobacion si corresponde.',
      alert: true,
    }
  }

  if (event === 'kpi_closure') {
    return {
      subject: 'KPIs aprobados y firmados',
      body:
        'Tus KPIs han sido aprobados y firmados correctamente.\n' +
        'Te invitamos a monitorear su rendimiento en el portal Growth Hub.',
      alertBody:
        `Los KPIs de ${companyName} ya quedaron aprobados y firmados.\n` +
        'Puedes monitorear su rendimiento desde el modulo de KPIs.',
      alert: true,
    }
  }

  if (event === 'kpi_modification') {
    return {
      subject: 'KPIs modificados por administrador',
      body:
        'Tus KPIs han sido modificados por un administrador del portal.\n' +
        'Si requieres mas informacion, puedes solicitar una aclaracion a traves del area de soporte.',
      alertBody:
        `Se actualizaron los KPIs de ${companyName}.\n` +
        'Revisa los cambios en el modulo de KPIs.',
      alert: false,
    }
  }

  if (event === 'kpi_partial_alert') {
    const pct = Number(progressPercent || 0).toFixed(1)
    return {
      subject: 'Alerta parcial KPIs',
      body:
        `${companyName}: este mes tus KPIs registran un avance del ${pct}%.\n` +
        'Te invitamos a revisar su desempeno en el portal Growth Hub.',
      alertBody:
        `${companyName} registra un avance del ${pct}% este mes.\n` +
        'Consulta el detalle en el modulo de KPIs.',
      alert: true,
    }
  }

  return {
    subject: 'KPIs rechazados para ajuste',
    body:
      'La propuesta de KPIs fue rechazada y requiere ajustes.\n' +
      (comment ? `Comentario: ${comment}` : 'No se recibio comentario adicional.'),
    alertBody:
      `La propuesta de KPIs de ${companyName} fue rechazada.\n` +
      (comment ? `Comentario: ${comment}` : 'Revisa el detalle en el modulo de KPIs.'),
    alert: true,
  }
}
async function sendKpiWebhook(payload: Record<string, unknown>) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 8000)

  try {
    const res = await fetch(KPI_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify(payload),
    })
    clearTimeout(timeout)
    if (!res.ok) {
      console.warn('[kpi-notifications] n8n returned non-2xx:', res.status)
      return false
    }
    return true
  } catch (err) {
    clearTimeout(timeout)
    console.warn('[kpi-notifications] webhook failed:', err)
    return false
  }
}

export async function sendKpiNotificationEvent(input: SendKpiNotificationInput) {
  await ensureKpiNotificationsSchema()

  const { rows: quarterRows } = await pool.query(
    `
      SELECT q.id, q.client_id, q.year, q.quarter, c.name AS client_name
      FROM client_kpi_quarters q
      JOIN clients c ON c.id = q.client_id
      WHERE q.id = $1
      LIMIT 1
    `,
    [input.quarterId]
  )

  const quarterData = quarterRows[0]
  if (!quarterData) return { enqueued: 0, inApp: 0, webhook: 0, skipped: true }

  const clientId = String(quarterData.client_id)
  if (clientId !== input.clientId) {
    input.clientId = clientId
  }

  const recipients = await resolveRecipientsForClient(clientId)
  if (recipients.length === 0) return { enqueued: 0, inApp: 0, webhook: 0, skipped: true }

  const template = buildTemplate({
    event: input.event,
    companyName: String(quarterData.client_name || 'la empresa'),
    quarterText: quarterLabel(input.quarter ?? quarterData.quarter, input.year ?? quarterData.year),
    comment: input.comment,
    progressPercent: input.progressPercent,
  })

  let inAppCount = 0
  let queueCount = 0
  let webhookCount = 0

  if (template.alert) {
    await Promise.all(
      recipients.map(async (recipient) => {
        await createNotification(
          recipient.id,
          template.subject,
          template.alertBody,
          `/dashboard/kpis?client_id=${clientId}`,
          'kpi-alert'
        )
      })
    )
    inAppCount = recipients.length
  }

  for (const recipient of recipients) {
    const destinationEmail = effectiveRecipientEmail(recipient.email)
    if (!destinationEmail) continue

    const insertParams = [
      input.quarterId,
      clientId,
      input.event,
      destinationEmail,
      input.triggeredBy || null,
      template.body,
    ]

    const existingParams = [
      input.quarterId,
      clientId,
      input.event,
      destinationEmail,
      template.body,
    ]

    const { rows } = await pool.query(
      `
        INSERT INTO kpi_notifications (
          quarter_id,
          client_id,
          type,
          sent_to,
          sent_by,
          message,
          read,
          read_at,
          created_at
        )
        SELECT $1, $2, $3, $4, $5, $6, FALSE, NULL, NOW()
        WHERE NOT EXISTS (
          SELECT 1
          FROM kpi_notifications
          WHERE quarter_id = $1
            AND client_id = $2
            AND type = $3
            AND sent_to = $4
            AND message = $6
            AND read_at IS NULL
            AND created_at >= NOW() - INTERVAL '2 hours'
        )
        RETURNING id
      `,
      insertParams
    )

    let notificationId = rows?.[0]?.id ? String(rows[0].id) : null
    if (notificationId) {
      queueCount += rows.length
    } else {
      const { rows: existingRows } = await pool.query(
        `
          SELECT id
          FROM kpi_notifications
          WHERE quarter_id = $1
            AND client_id = $2
            AND type = $3
            AND sent_to = $4
            AND message = $5
            AND read_at IS NULL
            AND created_at >= NOW() - INTERVAL '2 hours'
          ORDER BY created_at DESC
          LIMIT 1
        `,
        existingParams
      )

      notificationId = existingRows?.[0]?.id ? String(existingRows[0].id) : null
    }

    if (!notificationId) continue

    const sent = await sendKpiWebhook({
      id: notificationId,
      type: input.event,
      message: template.body,
      sent_to: destinationEmail,
      sent_by: input.triggeredBy || null,
      client_id: clientId,
      quarter_id: input.quarterId,
      recipient_name: recipient.name,
      recipient_role: recipient.role,
      company_name: String(quarterData.client_name || 'la empresa'),
      channels: template.alert ? ['email', 'alert'] : ['email'],
      testing_override_email: KPI_TEST_EMAIL,
    })

    if (sent) webhookCount += 1
  }

  const result = { enqueued: queueCount, inApp: inAppCount, webhook: webhookCount, skipped: false }

  console.info('[kpi-notifications] dispatched', {
    event: input.event,
    clientId,
    quarterId: input.quarterId,
    recipients: recipients.map((recipient) => ({
      id: recipient.id,
      role: recipient.role,
      email: effectiveRecipientEmail(recipient.email),
    })),
    result,
    testEmailOverride: KPI_TEST_EMAIL,
  })

  return result
}




