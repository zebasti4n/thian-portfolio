export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { pool } from '@/lib/server/db'
import { getUserFromRequest } from '@/lib/supabase/server'

type Params = { params: Promise<{ id: string }> }

export async function GET(_req: NextRequest, props: Params) {
  try {
    const params = await props.params
    const user = await getUserFromRequest()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const companyId = params.id?.trim()
    if (!companyId) {
      return NextResponse.json({ error: 'Company id requerido' }, { status: 400 })
    }

    const rawRole = (user.role || '').toLowerCase()
    const isAdmin = rawRole === 'admin' || rawRole === 'administrador'
    const userCompanyId = user.user_metadata?.company_id
    if (!isAdmin && userCompanyId !== companyId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const { rows } = await pool.query(
      `SELECT id, name FROM companies WHERE id = $1 LIMIT 1`,
      [companyId]
    )

    if (rows.length === 0) {
      return NextResponse.json({ error: 'Company not found' }, { status: 404 })
    }

    return NextResponse.json({ company: rows[0] }, { status: 200 })
  } catch (err: any) {
    console.error('GET /api/companies/[id] error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
