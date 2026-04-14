export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { getUserFromRequestFast } from '@/lib/supabase/server'
import { pool } from '@/lib/server/db'

function normalizeRole(role?: string | null) {
  const r = String(role || '').toLowerCase().trim()
  if (['admin', 'administrador', 'super_admin', 'agency_admin', 'company_admin'].includes(r)) {
    return 'administrador'
  }
  if (['agente', 'agent'].includes(r)) return 'agente'
  return 'cliente'
}

export async function GET() {
  try {
    const authUser = await getUserFromRequestFast()
    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const userResult = await pool.query(
      `SELECT user_type, company_id, name FROM users WHERE id = $1 LIMIT 1`,
      [authUser.id]
    )
    if (!userResult.rows.length) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    const userRole = normalizeRole(userResult.rows[0].user_type)
    const currentCompanyId = userResult.rows[0].company_id || null
    const userName = userResult.rows[0].name || null

    if (userRole === 'administrador' || userRole === 'agente') {
      const companiesResult = await pool.query(
        `SELECT id, name FROM companies ORDER BY name ASC`
      )
      return NextResponse.json({
        role: userRole,
        userName,
        currentCompanyId,
        companies: companiesResult.rows,
      })
    }

    if (currentCompanyId) {
      const ownCompanyResult = await pool.query(
        `SELECT id, name FROM companies WHERE id = $1 LIMIT 1`,
        [currentCompanyId]
      )
      return NextResponse.json({
        role: userRole,
        userName,
        currentCompanyId,
        companies: ownCompanyResult.rows,
      })
    }

    return NextResponse.json({
      role: userRole,
      userName,
      currentCompanyId: null,
      companies: [],
    })
  } catch (error: unknown) {
    console.error('Chatbot companies error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
