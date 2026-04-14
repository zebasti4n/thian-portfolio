export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { getUserFromRequest } from '@/lib/supabase/server'
import { pool } from '@/lib/server/db'
import {
  createChatbotKnowledgeEntry,
  getChatbotKnowledgePreview,
  listChatbotKnowledgeEntries,
  listChatbotAgentPersonalities,
} from '@/lib/server/chatbot-knowledge'

function formatKnowledgeDate(date = new Date()) {
  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'America/Bogota',
  }).format(date)
}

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

    const [entries, preview, personalities] = await Promise.all([
      listChatbotKnowledgeEntries(),
      getChatbotKnowledgePreview(),
      listChatbotAgentPersonalities(),
    ])

    return NextResponse.json({ success: true, entries, preview, personalities })
  } catch (error) {
    console.error('Admin chatbot knowledge GET error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const access = await ensureAdminAccess()
    if (access.error) return access.error

    const body = await request.json() as Record<string, unknown>
    const companyId = typeof body.companyId === 'string' ? body.companyId.trim() : ''
    const id = typeof body.id === 'string' ? body.id.trim() : ''
    const category = typeof body.category === 'string' ? body.category.trim() : ''
    const subcategory = typeof body.subcategory === 'string' ? body.subcategory.trim() : ''
    const clientLabel = typeof body.clientLabel === 'string' ? body.clientLabel.trim() : ''
    const question = typeof body.question === 'string' ? body.question.trim() : ''
    const answer = typeof body.answer === 'string' ? body.answer.trim() : ''
    const responseType = typeof body.responseType === 'string' ? body.responseType.trim() : ''
    const channel = typeof body.channel === 'string' ? body.channel.trim() : ''
    const accessLevel = typeof body.accessLevel === 'string' ? body.accessLevel.trim() : ''
    const status = typeof body.status === 'string' ? body.status.trim() : ''
    const priority = typeof body.priority === 'number' ? body.priority : Number(body.priority)
    const source = typeof body.source === 'string' ? body.source.trim() : ''
    const observations = typeof body.observations === 'string' ? body.observations.trim() : ''

    if (!question || !answer) {
      return NextResponse.json({ error: 'question and answer are required' }, { status: 400 })
    }

    const entry = await createChatbotKnowledgeEntry({
      companyId: companyId || null,
      id,
      category,
      subcategory,
      clientLabel,
      question,
      answer,
      responseType,
      channel,
      accessLevel,
      status,
      priority: Number.isFinite(priority) ? priority : null,
      source,
      sourceUpdatedAt: formatKnowledgeDate(),
      observations,
      isActive: status === 'activo',
    })

    return NextResponse.json({ success: true, entry })
  } catch (error) {
    console.error('Admin chatbot knowledge POST error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
