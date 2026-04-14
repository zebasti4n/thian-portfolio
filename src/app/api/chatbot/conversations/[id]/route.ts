export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { getUserFromRequestFast } from '@/lib/supabase/server'
import {
  deleteChatbotConversation,
  updateChatbotConversation,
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

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const authUser = await getUserFromRequestFast()
    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const params = await context.params
    const id = params.id
    const body = await request.json() as Record<string, unknown>
    const title = typeof body.title === 'string' ? body.title.trim() : ''
    const companyId = typeof body.companyId === 'string' && body.companyId.trim()
      ? body.companyId.trim()
      : null
    const messages = normalizeMessages(body.messages)

    if (!id || !title || messages.length === 0) {
      return NextResponse.json({ error: 'title and messages are required' }, { status: 400 })
    }

    const conversation = await updateChatbotConversation({
      id,
      userId: authUser.id,
      companyId,
      title,
      messages,
    })

    if (!conversation) {
      return NextResponse.json({ error: 'Conversation not found' }, { status: 404 })
    }

    return NextResponse.json({ success: true, conversation })
  } catch (error) {
    console.error('Chatbot conversations PATCH error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const authUser = await getUserFromRequestFast()
    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const params = await context.params
    const companyId = request.nextUrl.searchParams.get('companyId')
    const deleted = await deleteChatbotConversation({
      id: params.id,
      userId: authUser.id,
      companyId,
    })

    if (!deleted) {
      return NextResponse.json({ error: 'Conversation not found' }, { status: 404 })
    }

    return NextResponse.json({ success: true, id: deleted.id })
  } catch (error) {
    console.error('Chatbot conversations DELETE error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
