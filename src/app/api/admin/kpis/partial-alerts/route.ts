import { NextRequest, NextResponse } from 'next/server'
import { pool } from '@/lib/server/db'
import { sendKpiNotificationEvent } from '@/lib/server/kpi-notifications'

export const dynamic = 'force-dynamic'

function getQuarterFromMonth(month: number): number {
  if (month <= 3) return 1
  if (month <= 6) return 2
  if (month <= 9) return 3
  return 4
}

function toNumber(value: any): number {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}))
    const force = body?.force === true

    const now = new Date()
    const year = now.getFullYear()
    const month = now.getMonth() + 1
    const quarter = getQuarterFromMonth(month)

    const { rows: quarterRows } = await pool.query(
      `
        SELECT q.id AS quarter_id, q.client_id
        FROM client_kpi_quarters q
        JOIN clients c ON c.id = q.client_id
        WHERE q.year = $1
          AND q.quarter = $2
          AND q.status IN ('proposed', 'approved')
          AND COALESCE(c.is_active, true) = true
      `,
      [year, quarter]
    )

    let sent = 0
    let skipped = 0

    for (const row of quarterRows) {
      const quarterId = String(row.quarter_id)
      const clientId = String(row.client_id)

      const { rows: metrics } = await pool.query(
        `
          SELECT coeficient, target_value, actual_value
          FROM client_kpi_monthly_metrics
          WHERE quarter_id = $1
            AND month = $2
        `,
        [quarterId, month]
      )

      if (!metrics.length) {
        skipped += 1
        continue
      }

      let monthKpi = 0
      for (const m of metrics) {
        const coef = toNumber(m.coeficient)
        const target = toNumber(m.target_value)
        const actual = toNumber(m.actual_value)
        if (!target) continue
        monthKpi += (actual / target) * coef
      }

      const progressPercent = monthKpi * 100

      if (!force) {
        const { rows: dedupeRows } = await pool.query(
          `
            SELECT id
            FROM kpi_notifications
            WHERE quarter_id = $1
              AND client_id = $2
              AND type = 'kpi_partial_alert'
              AND created_at::date = CURRENT_DATE
            LIMIT 1
          `,
          [quarterId, clientId]
        )

        if (dedupeRows.length > 0) {
          skipped += 1
          continue
        }
      }

      await sendKpiNotificationEvent({
        quarterId,
        clientId,
        event: 'kpi_partial_alert',
        progressPercent,
        year,
        quarter,
      })

      sent += 1
    }

    return NextResponse.json({
      success: true,
      year,
      quarter,
      month,
      processed: quarterRows.length,
      sent,
      skipped,
    })
  } catch (err: any) {
    console.error('[KPI Partial Alerts POST]', err)
    return NextResponse.json({ error: err.message || 'Internal error' }, { status: 500 })
  }
}
