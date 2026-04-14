export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { getUserFromRequest } from '@/lib/supabase/server'
import { pool } from '@/lib/server/db'
import {
  deleteChatbotAgentPersonality,
  listChatbotAgentPersonalities,
  saveChatbotAgentPersonality,
} from '@/lib/server/chatbot-knowledge'

function normalizeRole(role?: string | null) {
  const value = String(role || '').toLowerCase().trim()
  if (['admin', 'administrador', 'super_admin', 'agency_admin', 'company_admin', 'agente', 'agent'].includes(value)) {
    return value
  }
  return 'cliente'
}

async function ensureAdminAccess() {
  const authUser = await getUserFromRequest()
  if (!authUser) return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }

  const result = await pool.query(
    `SELECT user_type FROM users WHERE id = $1 LIMIT 1`,
    [authUser.id]
  )

  const role = normalizeRole(result.rows[0]?.user_type)
  if (role === 'cliente') {
    return { error: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) }
  }

  return { authUser }
}

export async function GET() {
  try {
    const access = await ensureAdminAccess()
    if (access.error) return access.error

    const personalities = await listChatbotAgentPersonalities()
    return NextResponse.json({ success: true, personalities })
  } catch (error) {
    console.error('Admin chatbot personality GET error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const access = await ensureAdminAccess()
    if (access.error) return access.error

    const body = await request.json() as Record<string, unknown>
    const companyId = typeof body.companyId === 'string' && body.companyId.trim()
      ? body.companyId.trim()
      : null
    const displayName = typeof body.displayName === 'string' ? body.displayName.trim() : ''
    const tone = typeof body.tone === 'string' ? body.tone.trim() : ''
    const instructions = typeof body.instructions === 'string' ? body.instructions.trim() : ''
    const welcomeMessage = typeof body.welcomeMessage === 'string' ? body.welcomeMessage.trim() : ''

    const personality = await saveChatbotAgentPersonality({
      companyId,
      displayName,
      tone,
      instructions,
      welcomeMessage,
      isActive: body.isActive !== false,
    })

    return NextResponse.json({ success: true, personality })
  } catch (error) {
    console.error('Admin chatbot personality PUT error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const access = await ensureAdminAccess()
    if (access.error) return access.error

    const id = request.nextUrl.searchParams.get('id')?.trim()
    if (!id) {
      return NextResponse.json({ error: 'id is required' }, { status: 400 })
    }

    const deleted = await deleteChatbotAgentPersonality(id)
    if (!deleted) {
      return NextResponse.json({ error: 'Personality not found' }, { status: 404 })
    }

    return NextResponse.json({ success: true, id: deleted.id })
  } catch (error) {
    console.error('Admin chatbot personality DELETE error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
