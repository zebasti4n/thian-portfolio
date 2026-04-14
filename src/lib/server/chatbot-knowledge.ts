import crypto from 'crypto'
import { pool } from '@/lib/server/db'

const KNOWLEDGE_CACHE_TTL_MS = 5 * 60 * 1000

export type ChatbotKnowledgeEntry = {
  id: string
  company_id: string | null
  company_name?: string | null
  title: string
  category: string | null
  subcategory: string | null
  client_label: string | null
  question: string
  answer: string
  response_type: string | null
  channel: string | null
  access_level: string | null
  status: string | null
  priority: number | null
  source: string | null
  source_updated_at: string | null
  observations: string | null
  tags: string[]
  is_active: boolean
  created_at: string
  updated_at: string
}

export type ChatbotKnowledgeMatch = {
  text: string
  score: number
}

export type ChatbotAgentPersonality = {
  id: string
  company_id: string | null
  company_name?: string | null
  display_name: string
  tone: string
  instructions: string
  welcome_message: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

type CachedKnowledgeRows = {
  loadedAt: number
  rows: Array<{ text: string; tokens: string[] }>
}

let ensured = false
const knowledgeCache = new Map<string, CachedKnowledgeRows>()

function toAsciiUpper(str: string) {
  return (str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9\s-]/g, '')
    .toUpperCase()
    .replace(/\s+/g, '')
    .trim()
}

function companyCodeFromName(name: string) {
  const ascii = toAsciiUpper(name)
  const words = ascii.split(/\s+/).slice(0, 3)
  return words.join('').slice(0, 5) || 'GEN'
}

function deriveKnowledgeTitle(input: {
  id?: string | null
  question: string
  category?: string | null
  subcategory?: string | null
}) {
  const parts = [
    String(input.id || '').trim(),
    String(input.category || '').trim(),
    String(input.subcategory || '').trim(),
  ].filter(Boolean)

  if (parts.length > 0) {
    return parts.join(' / ')
  }

  return String(input.question || '').trim()
}

function normalizeKnowledgeDate(value?: string | null) {
  const raw = String(value || '').trim()
  if (!raw) return null

  if (/^\d{2}\/\d{2}\/\d{4}$/.test(raw)) {
    return raw
  }

  if (/^\d+$/.test(raw)) {
    const excelSerial = Number(raw)
    if (Number.isFinite(excelSerial) && excelSerial > 20000 && excelSerial < 80000) {
      const excelEpochUtc = Date.UTC(1899, 11, 30)
      const date = new Date(excelEpochUtc + (excelSerial * 24 * 60 * 60 * 1000))
      return new Intl.DateTimeFormat('es-CO', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(date)
    }
  }

  const parsed = new Date(raw)
  if (!Number.isNaN(parsed.getTime())) {
    return new Intl.DateTimeFormat('es-CO', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      timeZone: 'America/Bogota',
    }).format(parsed)
  }

  return raw
}

async function generateKnowledgeEntryId(companyId?: string | null) {
  const year = new Date().getFullYear()
  const counterScope = companyId || '__general__'

  if (!companyId) {
    const { rows: counter } = await pool.query<{ last_number: number }>(
      `INSERT INTO knowledge_entry_counters (year, company_id, last_number)
       VALUES ($1, $2, 1)
       ON CONFLICT (year, company_id)
       DO UPDATE SET last_number = knowledge_entry_counters.last_number + 1
       RETURNING last_number;`,
      [year, counterScope]
    )

    return `${year}-GENERAL-${String(counter[0].last_number).padStart(3, '0')}`
  }

  const { rows: comp } = await pool.query<{ name: string | null; code: string | null }>(
    `SELECT name, code FROM companies WHERE id = $1 LIMIT 1`,
    [companyId]
  )

  const companyLabel = comp[0]?.name || 'GENERAL'
  const companyCode =
    comp[0]?.code?.toUpperCase().slice(0, 5) ||
    companyCodeFromName(companyLabel)

  const { rows: counter } = await pool.query<{ last_number: number }>(
    `INSERT INTO knowledge_entry_counters (year, company_id, last_number)
     VALUES ($1, $2, 1)
     ON CONFLICT (year, company_id)
     DO UPDATE SET last_number = knowledge_entry_counters.last_number + 1
     RETURNING last_number;`,
    [year, counterScope]
  )

  return `${year}-${companyCode}-${String(counter[0].last_number).padStart(3, '0')}`
}

function tokenize(text: string) {
  return Array.from(new Set(
    String(text || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((token) => token.length >= 3)
  ))
}

function normalizeTags(value: unknown) {
  const ignoredTags = new Set([
    'general',
    'todos',
    'todo',
    'publico',
    'público',
    'respuesta_corta',
    'respuesta_larga',
    'respuesta corta',
    'respuesta larga',
  ])

  const sanitizeTag = (input: unknown) => String(input || '')
    .trim()
    .replace(/\s+/g, ' ')

  const filterTags = (items: string[]) => items
    .map((item) => sanitizeTag(item))
    .filter(Boolean)
    .filter((item) => !ignoredTags.has(item.toLowerCase()))
    .slice(0, 20)

  if (Array.isArray(value)) {
    return filterTags(value as string[])
  }

  if (typeof value === 'string') {
    return filterTags(value
      .split(',')
    )
  }

  return []
}

export async function ensureChatbotKnowledgeTable() {
  if (ensured) return

  await pool.query(`
    CREATE TABLE IF NOT EXISTS chatbot_knowledge_entries (
      id TEXT PRIMARY KEY,
      company_id TEXT NULL,
      title TEXT NOT NULL,
      category TEXT NULL,
      subcategory TEXT NULL,
      client_label TEXT NULL,
      question TEXT NOT NULL,
      answer TEXT NOT NULL,
      response_type TEXT NULL,
      channel TEXT NULL,
      access_level TEXT NULL,
      status TEXT NULL,
      priority INTEGER NULL,
      source TEXT NULL,
      source_updated_at TEXT NULL,
      observations TEXT NULL,
      tags JSONB NOT NULL DEFAULT '[]'::jsonb,
      is_active BOOLEAN NOT NULL DEFAULT true,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `)

  await pool.query(`
    ALTER TABLE chatbot_knowledge_entries
    ADD COLUMN IF NOT EXISTS company_id TEXT NULL
  `)
  await pool.query(`ALTER TABLE chatbot_knowledge_entries ADD COLUMN IF NOT EXISTS category TEXT NULL`)
  await pool.query(`ALTER TABLE chatbot_knowledge_entries ADD COLUMN IF NOT EXISTS subcategory TEXT NULL`)
  await pool.query(`ALTER TABLE chatbot_knowledge_entries ADD COLUMN IF NOT EXISTS client_label TEXT NULL`)
  await pool.query(`ALTER TABLE chatbot_knowledge_entries ADD COLUMN IF NOT EXISTS response_type TEXT NULL`)
  await pool.query(`ALTER TABLE chatbot_knowledge_entries ADD COLUMN IF NOT EXISTS channel TEXT NULL`)
  await pool.query(`ALTER TABLE chatbot_knowledge_entries ADD COLUMN IF NOT EXISTS access_level TEXT NULL`)
  await pool.query(`ALTER TABLE chatbot_knowledge_entries ADD COLUMN IF NOT EXISTS status TEXT NULL`)
  await pool.query(`ALTER TABLE chatbot_knowledge_entries ADD COLUMN IF NOT EXISTS priority INTEGER NULL`)
  await pool.query(`ALTER TABLE chatbot_knowledge_entries ADD COLUMN IF NOT EXISTS source TEXT NULL`)
  await pool.query(`ALTER TABLE chatbot_knowledge_entries ADD COLUMN IF NOT EXISTS source_updated_at TEXT NULL`)
  await pool.query(`ALTER TABLE chatbot_knowledge_entries ADD COLUMN IF NOT EXISTS observations TEXT NULL`)

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_chatbot_knowledge_entries_active_updated
    ON chatbot_knowledge_entries (is_active, updated_at DESC)
  `)

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_chatbot_knowledge_entries_company_active
    ON chatbot_knowledge_entries (company_id, is_active, updated_at DESC)
  `)

  await pool.query(`
    CREATE TABLE IF NOT EXISTS knowledge_entry_counters (
      year INTEGER NOT NULL,
      company_id TEXT NOT NULL,
      last_number INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (year, company_id)
    )
  `)

  await pool.query(`
    CREATE TABLE IF NOT EXISTS chatbot_agent_personalities (
      id TEXT PRIMARY KEY,
      company_id TEXT NULL,
      display_name TEXT NOT NULL DEFAULT 'Asistente IA',
      tone TEXT NOT NULL DEFAULT 'Cercano, claro y profesional',
      instructions TEXT NOT NULL DEFAULT '',
      welcome_message TEXT NULL,
      is_active BOOLEAN NOT NULL DEFAULT true,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `)

  await pool.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_chatbot_agent_personalities_scope
    ON chatbot_agent_personalities (COALESCE(company_id, '__global__'))
  `)

  await pool.query(`
    INSERT INTO chatbot_agent_personalities (
      id,
      company_id,
      display_name,
      tone,
      instructions,
      welcome_message,
      is_active
    )
    VALUES (
      'default-general-personality',
      NULL,
      'Asistente IA Growth Hub',
      'Cercano, claro, profesional y resolutivo',
      'Responde como un asesor de Growth Hub. Habla en lenguaje simple, evita tecnicismos innecesarios, responde de forma directa, humana y util. Si la pregunta es concreta, responde desde la primera frase. Si falta contexto, pide solo lo minimo necesario.',
      'Hola, soy el asistente IA de Growth Hub. Estoy aqui para ayudarte con una respuesta clara y practica.',
      true
    )
    ON CONFLICT ((COALESCE(company_id, '__global__'))) DO NOTHING
  `)

  ensured = true
}

export async function listChatbotKnowledgeEntries() {
  await ensureChatbotKnowledgeTable()
  const result = await pool.query<ChatbotKnowledgeEntry>(
    `SELECT e.id, e.company_id, c.name AS company_name, e.title, e.category, e.subcategory, e.client_label, e.question, e.answer,
            e.response_type, e.channel, e.access_level, e.status, e.priority, e.source, e.source_updated_at, e.observations,
            e.tags, e.is_active, e.created_at, e.updated_at
     FROM chatbot_knowledge_entries e
     LEFT JOIN companies c ON c.id = e.company_id
     ORDER BY is_active DESC, updated_at DESC`
  )

  return result.rows.map((row) => ({
    ...row,
    source_updated_at: normalizeKnowledgeDate(row.source_updated_at),
    tags: normalizeTags(row.tags),
  }))
}

export async function createChatbotKnowledgeEntry(input: {
  companyId?: string | null
  id?: string | null
  category?: string | null
  subcategory?: string | null
  clientLabel?: string | null
  question: string
  answer: string
  responseType?: string | null
  channel?: string | null
  accessLevel?: string | null
  status?: string | null
  priority?: number | null
  source?: string | null
  sourceUpdatedAt?: string | null
  observations?: string | null
  tags?: unknown
  isActive?: boolean
}) {
  await ensureChatbotKnowledgeTable()

  const status = input.status?.trim() || (input.isActive !== false ? 'activo' : 'inactivo')
  const normalizedId = input.id?.trim() || await generateKnowledgeEntryId(input.companyId)
  const title = deriveKnowledgeTitle({
    id: normalizedId,
    question: input.question,
    category: input.category,
    subcategory: input.subcategory,
  })

  const result = await pool.query<ChatbotKnowledgeEntry>(
    `INSERT INTO chatbot_knowledge_entries (
       id, company_id, title, category, subcategory, client_label, question, answer, response_type,
       channel, access_level, status, priority, source, source_updated_at, observations, tags, is_active
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17::jsonb, $18)
     RETURNING id, company_id, title, category, subcategory, client_label, question, answer, response_type,
               channel, access_level, status, priority, source, source_updated_at, observations, tags, is_active, created_at, updated_at`,
    [
      normalizedId,
      input.companyId || null,
      title,
      input.category?.trim() || null,
      input.subcategory?.trim() || null,
      input.clientLabel?.trim() || null,
      input.question.trim(),
      input.answer.trim(),
      input.responseType?.trim() || null,
      input.channel?.trim() || null,
      input.accessLevel?.trim() || null,
      status,
      input.priority ?? null,
      input.source?.trim() || null,
      input.sourceUpdatedAt?.trim() || null,
      input.observations?.trim() || null,
      JSON.stringify(normalizeTags(input.tags)),
      status === 'activo',
    ]
  )

  knowledgeCache.clear()
  return {
    ...result.rows[0],
    source_updated_at: normalizeKnowledgeDate(result.rows[0]?.source_updated_at),
    tags: normalizeTags(result.rows[0]?.tags),
  }
}

export async function updateChatbotKnowledgeEntry(input: {
  id: string
  companyId?: string | null
  category?: string | null
  subcategory?: string | null
  clientLabel?: string | null
  question: string
  answer: string
  responseType?: string | null
  channel?: string | null
  accessLevel?: string | null
  status?: string | null
  priority?: number | null
  source?: string | null
  sourceUpdatedAt?: string | null
  observations?: string | null
  tags?: unknown
  isActive?: boolean
}) {
  await ensureChatbotKnowledgeTable()

  const status = input.status?.trim() || (input.isActive !== false ? 'activo' : 'inactivo')
  const title = deriveKnowledgeTitle({
    id: input.id,
    question: input.question,
    category: input.category,
    subcategory: input.subcategory,
  })

  const result = await pool.query<ChatbotKnowledgeEntry>(
    `UPDATE chatbot_knowledge_entries
     SET company_id = $2,
         title = $3,
         category = $4,
         subcategory = $5,
         client_label = $6,
         question = $7,
         answer = $8,
         response_type = $9,
         channel = $10,
         access_level = $11,
         status = $12,
         priority = $13,
         source = $14,
         source_updated_at = $15,
         observations = $16,
         tags = $17::jsonb,
         is_active = $18,
         updated_at = NOW()
     WHERE id = $1
     RETURNING id, company_id, title, category, subcategory, client_label, question, answer, response_type,
               channel, access_level, status, priority, source, source_updated_at, observations, tags, is_active, created_at, updated_at`,
    [
      input.id,
      input.companyId || null,
      title,
      input.category?.trim() || null,
      input.subcategory?.trim() || null,
      input.clientLabel?.trim() || null,
      input.question.trim(),
      input.answer.trim(),
      input.responseType?.trim() || null,
      input.channel?.trim() || null,
      input.accessLevel?.trim() || null,
      status,
      input.priority ?? null,
      input.source?.trim() || null,
      input.sourceUpdatedAt?.trim() || null,
      input.observations?.trim() || null,
      JSON.stringify(normalizeTags(input.tags)),
      status === 'activo',
    ]
  )

  knowledgeCache.clear()
  return result.rows[0]
    ? {
      ...result.rows[0],
      source_updated_at: normalizeKnowledgeDate(result.rows[0].source_updated_at),
      tags: normalizeTags(result.rows[0].tags),
    }
    : null
}

export async function deleteChatbotKnowledgeEntry(id: string) {
  await ensureChatbotKnowledgeTable()

  const result = await pool.query<{ id: string }>(
    `DELETE FROM chatbot_knowledge_entries
     WHERE id = $1
     RETURNING id`,
    [id]
  )

  knowledgeCache.clear()
  return result.rows[0] || null
}

export async function getChatbotKnowledgePreview() {
  const entries = await listChatbotKnowledgeEntries()
  const activeEntries = entries.filter((entry) => entry.is_active)

  return {
    totalCount: entries.length,
    activeCount: activeEntries.length,
    sample: activeEntries.slice(0, 5),
    status: activeEntries.length > 0 ? 'ok' as const : 'empty' as const,
  }
}

export async function listChatbotAgentPersonalities() {
  await ensureChatbotKnowledgeTable()
  const result = await pool.query<ChatbotAgentPersonality>(
    `SELECT p.id, p.company_id, c.name AS company_name, p.display_name, p.tone, p.instructions, p.welcome_message, p.is_active, p.created_at, p.updated_at
     FROM chatbot_agent_personalities p
     LEFT JOIN companies c ON c.id = p.company_id
     ORDER BY p.company_id NULLS FIRST, p.updated_at DESC`
  )

  return result.rows
}

export async function saveChatbotAgentPersonality(input: {
  companyId?: string | null
  displayName: string
  tone: string
  instructions: string
  welcomeMessage?: string | null
  isActive?: boolean
}) {
  await ensureChatbotKnowledgeTable()

  const companyId = input.companyId || null
  const existing = await pool.query<{ id: string }>(
    `SELECT id
     FROM chatbot_agent_personalities
     WHERE (company_id IS NULL AND $1::text IS NULL) OR company_id = $1::text
     LIMIT 1`,
    [companyId]
  )

  if (existing.rows[0]?.id) {
    const result = await pool.query<ChatbotAgentPersonality>(
      `UPDATE chatbot_agent_personalities
       SET display_name = $2,
           tone = $3,
           instructions = $4,
           welcome_message = $5,
           is_active = $6,
           updated_at = NOW()
       WHERE id = $1
       RETURNING id, company_id, display_name, tone, instructions, welcome_message, is_active, created_at, updated_at`,
      [
        existing.rows[0].id,
        input.displayName.trim() || 'Asistente IA',
        input.tone.trim() || 'Cercano, claro y profesional',
        input.instructions.trim(),
        input.welcomeMessage?.trim() || null,
        input.isActive !== false,
      ]
    )

    return result.rows[0]
  }

  const result = await pool.query<ChatbotAgentPersonality>(
    `INSERT INTO chatbot_agent_personalities (
       id, company_id, display_name, tone, instructions, welcome_message, is_active
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id, company_id, display_name, tone, instructions, welcome_message, is_active, created_at, updated_at`,
    [
      crypto.randomUUID(),
      companyId,
      input.displayName.trim() || 'Asistente IA',
      input.tone.trim() || 'Cercano, claro y profesional',
      input.instructions.trim(),
      input.welcomeMessage?.trim() || null,
      input.isActive !== false,
    ]
  )

  return result.rows[0]
}

export async function deleteChatbotAgentPersonality(id: string) {
  await ensureChatbotKnowledgeTable()

  const result = await pool.query<{ id: string }>(
    `DELETE FROM chatbot_agent_personalities
     WHERE id = $1
     RETURNING id`,
    [id]
  )

  return result.rows[0] || null
}

export async function getChatbotAgentPersonality(companyId?: string | null) {
  await ensureChatbotKnowledgeTable()

  if (companyId) {
    const companySpecific = await pool.query<ChatbotAgentPersonality>(
      `SELECT id, company_id, display_name, tone, instructions, welcome_message, is_active, created_at, updated_at
       FROM chatbot_agent_personalities
       WHERE company_id = $1
         AND is_active = true
       ORDER BY updated_at DESC
       LIMIT 1`,
      [companyId]
    )

    if (companySpecific.rows[0]) {
      return companySpecific.rows[0]
    }
  }

  const globalResult = await pool.query<ChatbotAgentPersonality>(
    `SELECT id, company_id, display_name, tone, instructions, welcome_message, is_active, created_at, updated_at
     FROM chatbot_agent_personalities
     WHERE company_id IS NULL
       AND is_active = true
     ORDER BY updated_at DESC
     LIMIT 1`
  )

  return globalResult.rows[0] || null
}

async function loadKnowledgeRows(companyId?: string | null) {
  const cacheKey = companyId || '__global__'
  const cached = knowledgeCache.get(cacheKey)
  if (cached && Date.now() - cached.loadedAt < KNOWLEDGE_CACHE_TTL_MS) {
    return cached.rows
  }

  await ensureChatbotKnowledgeTable()
  const result = companyId
    ? await pool.query<ChatbotKnowledgeEntry>(
      `SELECT id, company_id, title, category, subcategory, client_label, question, answer, response_type,
              channel, access_level, status, priority, source, observations, tags, is_active, created_at, updated_at
       FROM chatbot_knowledge_entries
       WHERE is_active = true
         AND (company_id IS NULL OR company_id = $1)
       ORDER BY company_id NULLS FIRST, updated_at DESC`,
      [companyId]
    )
    : await pool.query<ChatbotKnowledgeEntry>(
      `SELECT id, company_id, title, category, subcategory, client_label, question, answer, response_type,
              channel, access_level, status, priority, source, observations, tags, is_active, created_at, updated_at
       FROM chatbot_knowledge_entries
       WHERE is_active = true
         AND company_id IS NULL
       ORDER BY updated_at DESC`
    )

  const entries = result.rows.map((row) => ({
    ...row,
    tags: normalizeTags(row.tags),
  }))

  const rows = entries
    .map((entry) => {
      const text = [
        `Titulo: ${entry.title}`,
        entry.category ? `Categoria: ${entry.category}` : '',
        entry.subcategory ? `Subcategoria: ${entry.subcategory}` : '',
        entry.client_label ? `Cliente: ${entry.client_label}` : '',
        `Pregunta: ${entry.question}`,
        `Respuesta: ${entry.answer}`,
        entry.response_type ? `Tipo: ${entry.response_type}` : '',
        entry.channel ? `Canal: ${entry.channel}` : '',
        entry.access_level ? `Nivel acceso: ${entry.access_level}` : '',
        entry.status ? `Estado: ${entry.status}` : '',
        entry.priority != null ? `Prioridad: ${entry.priority}` : '',
        entry.source ? `Fuente: ${entry.source}` : '',
        entry.observations ? `Observaciones: ${entry.observations}` : '',
        entry.tags.length ? `Tags: ${entry.tags.join(', ')}` : '',
        entry.company_id ? `Alcance: compania especifica` : 'Alcance: general',
      ].filter(Boolean).join(' | ')

      return { text, tokens: tokenize(text) }
    })

  knowledgeCache.set(cacheKey, {
    loadedAt: Date.now(),
    rows,
  })

  return rows
}

export async function searchChatbotKnowledgeBase(query: string, companyId?: string | null, limit = 4): Promise<ChatbotKnowledgeMatch[]> {
  const queryTokens = tokenize(query)
  if (!queryTokens.length) return []

  try {
    const rows = await loadKnowledgeRows(companyId)

    return rows
      .map((row) => {
        const score = queryTokens.reduce((total, token) => (
          row.tokens.some((rowToken) => rowToken.includes(token) || token.includes(rowToken))
            ? total + 1
            : total
        ), 0)

        return { text: row.text, score }
      })
      .filter((row) => row.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
  } catch (error) {
    console.error('[Chatbot Knowledge] Search failed:', error)
    return []
  }
}
