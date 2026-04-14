export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { pool } from '@/lib/server/db'

export async function GET(req: NextRequest) {
  const t0 = Date.now()

  let db = 'skip'
  try {
    const r = await pool.query({ text: 'select 1 as ok', query_timeout: 4000 })
    db = r?.rows?.[0]?.ok === 1 ? 'ok' : 'weird'
  } catch (e: any) {
    db = `fail:${e?.message || e}`
  }

  return NextResponse.json({
    ok: true,
    ms: Date.now() - t0,
    db,
    host: req.headers.get('host'),
  })
}
