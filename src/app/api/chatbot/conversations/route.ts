export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { getUserFromRequestFast } from '@/lib/supabase/server'
import {
  createChatbotConversation,
  listChatbotConversations,
  type StoredChatMessage,
} from '@/lib/server/chatbot-conversations'

function normalizeMessages(value: unknown): StoredChatMessage[] {
  if (!Array.isArray(value)) return []

  return value
    .map((item) => {
      const record = item as Record<string, unknown>
      const id = typeof record.id === 'string' ? record.id : ''
      const role = record.role === 'assistant' ? 'assistant' : 'user'
      const content = typeof record.content === 'string' ? record.content.trim() : ''
      if (!id || !content) return null
      return { id, role, content }
    })
    .filter((item): item is StoredChatMessage => Boolean(item))
}

export async function GET(request: NextRequest) {
  try {
    const authUser = await getUserFromRequestFast()
    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const companyId = request.nextUrl.searchParams.get('companyId')
    const conversations = await listChatbotConversations({
      userId: authUser.id,
      companyId,
    })

    return NextResponse.json({ success: true, conversations })
  } catch (error) {
    console.error('Chatbot conversations GET error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const authUser = await getUserFromRequestFast()
    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json() as Record<string, unknown>
    const id = typeof body.id === 'string' ? body.id.trim() : ''
    const title = typeof body.title === 'string' ? body.title.trim() : ''
    const locale = typeof body.locale === 'string' ? body.locale.trim() : 'es'
    const companyId = typeof body.companyId === 'string' && body.companyId.trim()
      ? body.companyId.trim()
      : null
    const messages = normalizeMessages(body.messages)

    if (!id || !title || messages.length === 0) {
      return NextResponse.json({ error: 'id, title and messages are required' }, { status: 400 })
    }

    const conversation = await createChatbotConversation({
      id,
      userId: authUser.id,
      companyId,
      locale,
      title,
      messages,
    })

    return NextResponse.json({ success: true, conversation })
  } catch (error) {
    console.error('Chatbot conversations POST error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
