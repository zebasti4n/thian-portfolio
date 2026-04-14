import { pool } from '@/lib/server/db'

export type StoredChatMessage = {
  id: string
  role: 'assistant' | 'user'
  content: string
}

export type StoredChatConversation = {
  id: string
  user_id: string
  company_id: string | null
  locale: string
  title: string
  messages: StoredChatMessage[]
  created_at: string
  updated_at: string
}

let ensured = false

export async function ensureChatbotConversationsTable() {
  if (ensured) return

  await pool.query(`
    CREATE TABLE IF NOT EXISTS chatbot_conversations (
      id TEXT PRIMARY KEY,
      user_id UUID NOT NULL,
      company_id TEXT NULL,
      locale TEXT NOT NULL DEFAULT 'es',
      title TEXT NOT NULL,
      messages JSONB NOT NULL DEFAULT '[]'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `)

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_chatbot_conversations_user_company_updated
    ON chatbot_conversations (user_id, company_id, updated_at DESC)
  `)

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_chatbot_conversations_company_updated
    ON chatbot_conversations (company_id, updated_at DESC)
  `)

  ensured = true
}

export async function listChatbotConversations(params: {
  userId: string
  companyId?: string | null
}) {
  await ensureChatbotConversationsTable()

  const companyId = params.companyId || null
  const result = companyId
    ? await pool.query<StoredChatConversation>(
      `SELECT id, user_id, company_id, locale, title, messages, created_at, updated_at
       FROM chatbot_conversations
       WHERE company_id = $1
       ORDER BY updated_at DESC`,
      [companyId]
    )
    : await pool.query<StoredChatConversation>(
      `SELECT id, user_id, company_id, locale, title, messages, created_at, updated_at
       FROM chatbot_conversations
       WHERE user_id = $1
         AND company_id IS NULL
       ORDER BY updated_at DESC`,
      [params.userId]
    )

  return result.rows
}

export async function createChatbotConversation(params: {
  id: string
  userId: string
  companyId?: string | null
  locale: string
  title: string
  messages: StoredChatMessage[]
}) {
  await ensureChatbotConversationsTable()

  const result = await pool.query<StoredChatConversation>(
    `INSERT INTO chatbot_conversations (id, user_id, company_id, locale, title, messages)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb)
     RETURNING id, user_id, company_id, locale, title, messages, created_at, updated_at`,
    [
      params.id,
      params.userId,
      params.companyId || null,
      params.locale,
      params.title,
      JSON.stringify(params.messages),
    ]
  )

  return result.rows[0]
}

export async function updateChatbotConversation(params: {
  id: string
  userId: string
  companyId?: string | null
  title: string
  messages: StoredChatMessage[]
}) {
  await ensureChatbotConversationsTable()

  const companyId = params.companyId || null
  const result = companyId
    ? await pool.query<StoredChatConversation>(
      `UPDATE chatbot_conversations
       SET title = $3,
           messages = $4::jsonb,
           updated_at = NOW()
       WHERE id = $1
         AND company_id = $2
       RETURNING id, user_id, company_id, locale, title, messages, created_at, updated_at`,
      [
        params.id,
        companyId,
        params.title,
        JSON.stringify(params.messages),
      ]
    )
    : await pool.query<StoredChatConversation>(
      `UPDATE chatbot_conversations
       SET title = $3,
           messages = $4::jsonb,
           updated_at = NOW()
       WHERE id = $1
         AND user_id = $2
         AND company_id IS NULL
       RETURNING id, user_id, company_id, locale, title, messages, created_at, updated_at`,
      [
        params.id,
        params.userId,
        params.title,
        JSON.stringify(params.messages),
      ]
    )

  return result.rows[0] || null
}

export async function deleteChatbotConversation(params: {
  id: string
  userId: string
  companyId?: string | null
}) {
  await ensureChatbotConversationsTable()

  const companyId = params.companyId || null
  const result = companyId
    ? await pool.query<{ id: string }>(
      `DELETE FROM chatbot_conversations
       WHERE id = $1
         AND company_id = $2
       RETURNING id`,
      [params.id, companyId]
    )
    : await pool.query<{ id: string }>(
      `DELETE FROM chatbot_conversations
       WHERE id = $1
         AND user_id = $2
         AND company_id IS NULL
       RETURNING id`,
      [params.id, params.userId]
    )

  return result.rows[0] || null
}
