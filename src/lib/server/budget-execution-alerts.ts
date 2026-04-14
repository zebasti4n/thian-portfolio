import { pool } from '@/lib/server/db'
import { createNotification } from '@/lib/notifications'
import { getMetaAdsMetrics } from '@/lib/meta/meta'
import { getGoogleAdsMetrics } from '@/lib/google/ads'

type AlertLevel = 'AT_80' | 'AT_90' | 'AT_100' | 'OVER_100'
type Channel = 'system' | 'n8n'

type Recipient = {
  id: string
  name: string
  email: string | null
  role: string
}

const UUID_RX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

const ALLOWED_USER_ROLES = new Set([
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

const BUDGET_WEBHOOK_URL =
  process.env.N8N_BUDGET_ALERT_WEBHOOK_URL ||
  process.env.N8N_WEBHOOK_URL ||
  'https://n8n.mt-agencia.com/webhook/notificador'

function isUuid(value: unknown): value is string {
  return UUID_RX.test(String(value || ''))
}

function monthKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

function dayKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function currentMonthLabelEs(date = new Date()) {
  const month = new Intl.DateTimeFormat('es-ES', { month: 'long' }).format(date)
  return month.charAt(0).toUpperCase() + month.slice(1)
}

function monthDateRange(date = new Date()) {
  const year = date.getFullYear()
  const month = date.getMonth() + 1
  const startDate = `${year}-${String(month).padStart(2, '0')}-01`
  const lastDay = new Date(year, month, 0).getDate()
  const endDate = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`
  return { year, month, startDate, endDate }
}

async function resolveGoogleAgencyId(companyId: string | null) {
  if (isUuid(companyId)) return companyId

  const { rows: withAnalyticsScope } = await pool.query(
    `
      SELECT company_id
      FROM integration_tokens
      WHERE provider = 'google'
        AND scope ILIKE '%analytics.readonly%'
        AND company_id IS NOT NULL
      LIMIT 1
    `
  )
  return withAnalyticsScope[0]?.company_id ? String(withAnalyticsScope[0].company_id) : null
}

async function getRealAdsSpentForMonth(client: {
  id: string
  company_id: string | null
  google_ads_id: string | null
  meta_ad_account_id: string | null
}, now: Date) {
  const { year, month, startDate, endDate } = monthDateRange(now)

  const { rows: manualRows } = await pool.query(
    `
      SELECT channel, invested
      FROM funnel_manual_data
      WHERE client_id = $1
        AND year = $2
        AND month = $3
    `,
    [client.id, year, month]
  )

  const manualMap = new Map<string, number>()
  manualRows.forEach((row: any) => {
    manualMap.set(String(row.channel || ''), Number(row.invested || 0))
  })

  let googleSpent = Number(manualMap.get('google_ads') || 0)
  let metaSpent = Number(manualMap.get('meta') || 0)

  if (client.meta_ad_account_id) {
    try {
      const metaData = await getMetaAdsMetrics(client.meta_ad_account_id, startDate, endDate)
      if (metaData?.totals?.spend != null) {
        metaSpent = Number(metaData.totals.spend || 0)
      }
    } catch {
      // Keep manual fallback.
    }
  }

  if (client.google_ads_id) {
    try {
      const agencyId = await resolveGoogleAgencyId(client.company_id)
      if (agencyId) {
        const gadsData = await getGoogleAdsMetrics(
          agencyId,
          client.google_ads_id,
          startDate,
          endDate,
          client.id
        )
        if (gadsData?.totals?.spend != null) {
          googleSpent = Number(gadsData.totals.spend || 0)
        }
      }
    } catch {
      // Keep manual fallback.
    }
  }

  return Number((googleSpent + metaSpent).toFixed(2))
}

function getReachedLevels(executionPct: number): AlertLevel[] {
  const levels: AlertLevel[] = []
  if (executionPct >= 80) levels.push('AT_80')
  if (executionPct >= 90) levels.push('AT_90')
  if (executionPct >= 100) levels.push('AT_100')
  if (executionPct > 100) levels.push('OVER_100')
  return levels
}

function buildAlertContent(level: AlertLevel, params: { name: string; month: string; company: string }) {
  const { name, month, company } = params

  if (level === 'AT_80') {
    return {
      title: 'Presupuesto al 80%',
      message:
        `Tu presupuesto correspondiente a ${month} presenta una ejecución del 80%.\n` +
        `Te recomendamos monitorear el desempeño de tus campañas desde nuestro portal Growth Hub.`,
    }
  }

  if (level === 'AT_90') {
    return {
      title: 'Presupuesto al 90%',
      message:
        `Tu presupuesto correspondiente a ${month} registra una ejecución del 90%.\n` +
        `Te recomendamos monitorear la inversión para no exceder los topes presupuestales.\n` +
        `Consulta el detalle en el portal Growth Hub.`,
    }
  }

  if (level === 'AT_100') {
    return {
      title: 'Presupuesto al 100%',
      message:
        `${name} ¡Atención!, Tu presupuesto correspondiente a ${month} para ${company} ha alcanzado el 100% de ejecución.\n` +
        `Es indispensable revisar de inmediato las campañas activas para evitar sobrepasar los topes presupuestales establecidos.`,
    }
  }

  return {
    title: 'Supera presupuesto',
    message:
      `${name},\n` +
      `el presupuesto de las campañas digitales de ${company} correspondiente a ${month} ha superado el 100% de lo establecido.\n` +
      `Es necesario revisar y ajustar de inmediato los topes presupuestales para evitar una mayor sobreejecución.`,
  }
}

async function ensureBudgetAlertLogsTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS budget_execution_notification_logs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      client_id UUID NOT NULL,
      user_id UUID NOT NULL,
      month_key TEXT NOT NULL,
      alert_level TEXT NOT NULL CHECK (alert_level IN ('AT_80', 'AT_90', 'AT_100', 'OVER_100')),
      channel TEXT NOT NULL CHECK (channel IN ('system', 'n8n')),
      created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
      UNIQUE (client_id, user_id, month_key, alert_level, channel)
    );
  `)
}

async function markDispatchIfFirst(params: {
  clientId: string
  userId: string
  monthKey: string
  level: AlertLevel
  channel: Channel
}) {
  const { rows } = await pool.query(
    `
      INSERT INTO budget_execution_notification_logs (client_id, user_id, month_key, alert_level, channel)
      VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT (client_id, user_id, month_key, alert_level, channel)
      DO NOTHING
      RETURNING id
    `,
    [params.clientId, params.userId, params.monthKey, params.level, params.channel]
  )
  return rows.length > 0
}

async function resolveRecipientsForClient(client: {
  id: string
  company_id: string | null
  main_contact_id: string | null
  trafficker: string | null
  account_director: string | null
  team_assignments: any
}) {
  const candidateUserIds = new Set<string>()

  if (isUuid(client.main_contact_id)) candidateUserIds.add(client.main_contact_id)
  if (isUuid(client.trafficker)) candidateUserIds.add(client.trafficker)
  if (isUuid(client.account_director)) candidateUserIds.add(client.account_director)

  // Resolve PLANNER / TRAFFICKER role IDs to pick assigned users in team_assignments.
  const { rows: profileRows } = await pool.query(
    `SELECT id, UPPER(name) AS name
     FROM internal_profiles
     WHERE active = true
       AND UPPER(name) IN ('PLANNER', 'TRAFFICKER')`
  )
  const targetRoleIdSet = new Set(profileRows.map((r: any) => String(r.id).toLowerCase()))

  const assignments = client.team_assignments && typeof client.team_assignments === 'object'
    ? client.team_assignments
    : {}

  for (const [rawRoleId, rawUserId] of Object.entries(assignments)) {
    const roleId = String(rawRoleId || '').trim().toLowerCase()
    if (!targetRoleIdSet.has(roleId)) continue

    if (Array.isArray(rawUserId)) {
      rawUserId.forEach((id) => {
        if (isUuid(id)) candidateUserIds.add(String(id))
      })
    } else if (isUuid(rawUserId)) {
      candidateUserIds.add(String(rawUserId))
    }
  }

  // Include active administrators from the same company as the client.
  if (client.company_id) {
    const { rows: companyAdmins } = await pool.query(
      `
        SELECT id
        FROM users
        WHERE company_id = $1
          AND is_active = true
          AND LOWER(user_type) IN ('administrador', 'admin', 'super_admin', 'agency_admin', 'company_admin')
      `,
      [client.company_id]
    )
    companyAdmins.forEach((row: any) => {
      if (isUuid(row?.id)) candidateUserIds.add(String(row.id))
    })
  }

  // Always ensure a client primary contact fallback is considered.
  if (!isUuid(client.main_contact_id)) {
    const { rows: fallbackMainContact } = await pool.query(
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
    if (isUuid(fallbackMainContact[0]?.id)) {
      candidateUserIds.add(String(fallbackMainContact[0].id))
    }
  }

  if (candidateUserIds.size === 0) return [] as Recipient[]

  const userIds = Array.from(candidateUserIds)
  const { rows: users } = await pool.query(
    `
      SELECT id, name, email, user_type
      FROM users
      WHERE id = ANY($1::uuid[])
        AND is_active = true
    `,
    [userIds]
  )

  let recipients = users
    .filter((u: any) => ALLOWED_USER_ROLES.has(String(u.user_type || '').toLowerCase()))
    .map((u: any) => ({
      id: String(u.id),
      name: String(u.name || u.email || 'Usuario'),
      email: u.email ? String(u.email) : null,
      role: String(u.user_type || ''),
    }))

  // Guarantee at least one active client contact recipient.
  const hasClientRecipient = recipients.some((r) =>
    ['cliente', 'client', 'customer'].includes(String(r.role || '').toLowerCase())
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
    if (fallbackClient?.id && !recipients.some((r) => r.id === String(fallbackClient.id))) {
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

async function sendBudgetAlertToN8n(payload: Record<string, unknown>) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 8000)

  try {
    const res = await fetch(BUDGET_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify(payload),
    })
    clearTimeout(timeout)
    if (!res.ok) {
      console.warn('[budget-alerts] n8n returned non-2xx:', res.status)
      return false
    }
    return true
  } catch (err) {
    clearTimeout(timeout)
    console.warn('[budget-alerts] webhook failed:', err)
    return false
  }
}

export async function processBudgetExecutionAlerts(options?: {
  clientIds?: string[]
  now?: Date
  forceDispatch?: boolean
  includeDebug?: boolean
}) {
  await ensureBudgetAlertLogsTable()

  const now = options?.now || new Date()
  const mk = monthKey(now)
  const dk = dayKey(now)
  const monthLabel = currentMonthLabelEs(now)

  const filteredClientIds = (options?.clientIds || []).filter(isUuid)
  const useClientFilter = filteredClientIds.length > 0
  const forceDispatch = options?.forceDispatch === true
  const includeDebug = options?.includeDebug === true

  const { rows: clients } = useClientFilter
    ? await pool.query(
      `
        SELECT id, name, company_id, total_budget, remaining_budget, google_ads_id, meta_ad_account_id, main_contact_id, trafficker, account_director, team_assignments
        FROM clients
        WHERE COALESCE(is_active, true) = true
          AND total_budget > 0
          AND id = ANY($1::uuid[])
      `,
      [filteredClientIds]
    )
    : await pool.query(
      `
        SELECT id, name, company_id, total_budget, remaining_budget, google_ads_id, meta_ad_account_id, main_contact_id, trafficker, account_director, team_assignments
        FROM clients
        WHERE COALESCE(is_active, true) = true
          AND total_budget > 0
      `
    )

  let notificationsCreated = 0
  let webhooksSent = 0
  let clientsChecked = 0
  const debug: Array<Record<string, unknown>> = []

  for (const client of clients) {
    const totalBudget = Number(client.total_budget || 0)
    const remainingBudget = Number(client.remaining_budget || 0)
    if (totalBudget <= 0) continue

    const balanceConsumed = totalBudget - remainingBudget
    const balanceExecutionPct = (balanceConsumed / totalBudget) * 100

    // Align with the UI card ("EJECUCION ACTUAL PPTO ADS"):
    // prefer the higher execution between contract balance and real monthly ad spend.
    let consumed = balanceConsumed
    let executionPct = balanceExecutionPct
    let source: 'balance' | 'real_spent' = 'balance'
    const realSpent = await getRealAdsSpentForMonth(client, now)
    const realExecutionPct = totalBudget > 0 ? (realSpent / totalBudget) * 100 : 0
    if (realExecutionPct > executionPct) {
      consumed = realSpent
      executionPct = realExecutionPct
      source = 'real_spent'
    }

    const reachedLevels = getReachedLevels(executionPct)
    if (includeDebug) {
      debug.push({
        clientId: client.id,
        clientName: client.name,
        totalBudget,
        remainingBudget,
        consumed: Number(consumed.toFixed(2)),
        realSpent: Number(realSpent.toFixed(2)),
        balanceConsumed: Number(balanceConsumed.toFixed(2)),
        executionPercent: Number(executionPct.toFixed(2)),
        source,
        reachedLevels,
      })
    }
    if (reachedLevels.length === 0) continue

    const recipients = await resolveRecipientsForClient(client)
    if (recipients.length === 0) continue

    clientsChecked += 1

    for (const level of reachedLevels) {
      for (const recipient of recipients) {
        const content = buildAlertContent(level, {
          name: recipient.name,
          month: monthLabel,
          company: String(client.name || 'la empresa'),
        })

        const dedupeKey = level === 'OVER_100' ? dk : mk
        const canCreateSystemNotif = forceDispatch
          ? true
          : await markDispatchIfFirst({
            clientId: String(client.id),
            userId: recipient.id,
            monthKey: dedupeKey,
            level,
            channel: 'system',
          })

        if (canCreateSystemNotif) {
          await createNotification(
            recipient.id,
            content.title,
            content.message,
            `/dashboard/clients/${client.id}`,
            'budget-alert'
          )
          notificationsCreated += 1
        }

        if (!recipient.email) continue

        const canSendWebhook = forceDispatch
          ? true
          : await markDispatchIfFirst({
            clientId: String(client.id),
            userId: recipient.id,
            monthKey: dedupeKey,
            level,
            channel: 'n8n',
          })

        if (canSendWebhook) {
          const sent = await sendBudgetAlertToN8n({
            event: 'budget_execution_threshold',
            level,
            title: content.title,
            message: content.message,
            month: monthLabel,
            monthKey: mk,
            executionPercent: Number(executionPct.toFixed(2)),
            company_name: client.name,
            client: {
              id: client.id,
              name: client.name,
              totalBudget,
              remainingBudget,
              consumed,
            },
            recipient: {
              id: recipient.id,
              name: recipient.name,
              email: recipient.email,
              role: recipient.role,
            },
            channels: ['email', 'alert'],
          })
          if (sent) webhooksSent += 1
        }
      }
    }
  }

  return {
    success: true,
    monthKey: mk,
    clientsChecked,
    notificationsCreated,
    webhooksSent,
    ...(includeDebug ? { debug } : {}),
  }
}
