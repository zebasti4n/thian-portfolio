export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

import crypto from 'crypto'
import OpenAI from 'openai'
import { NextRequest, NextResponse } from 'next/server'
import { getUserFromRequestFast } from '@/lib/supabase/server'

const N8N_CHATBOT_WEBHOOK_URL =
  process.env.N8N_CHATBOT_AGENT_WEBHOOK_URL ||
  'https://n8n.mt-agencia.com/webhook/agente-atencion-cliente'

type ChatRole = 'assistant' | 'user'
type AssistantIntent = 'support' | 'billing' | 'information' | 'human_handoff' | 'general'
type AssistantPriority = 'low' | 'medium' | 'high' | 'urgent'
type AssistantLanguage = 'es' | 'en'

type ChatHistoryMessage = {
  role?: string
  content?: string
}

type ChatbotRequestPayload = {
  request_id: string
  source: 'dashboard_chatbot'
  sent_at: string
  locale: string
  user: {
    id: string
    email: string | null
  }
  message: {
    raw: string
    request_name: string
  }
  conversation: {
    latest_user_message: string
    history: Array<{ role: ChatRole; content: string }>
  }
  scope: {
    acting_company_id: string | null
    acting_client_id: string | null
    metadata: {
      id_ticket: string
      canal: 'web'
      cliente_id: string
      fecha: string
    }
  }
}

type AssistantResponse = {
  reply: string
  summary: string
  intent: AssistantIntent
  priority: AssistantPriority
  needs_human: boolean
  next_actions: string[]
  confidence: number
}

type ProjectKnowledgeEntry = {
  id: string
  triggers: RegExp[]
  answerEs: string
  answerEn: string
  summaryEs: string
  summaryEn: string
  intent: AssistantIntent
  priority: AssistantPriority
  nextActionsEs: string[]
  nextActionsEn: string[]
}

const PROJECT_KNOWLEDGE: ProjectKnowledgeEntry[] = [
  {
    id: 'ltv_formula',
    triggers: [/\biltv\b/i, /\bltv\b/i, /lifetime value/i],
    answerEs:
      'El LTV se calcula tomando el valor promedio de una venta, multiplicado por cuantas veces ese cliente vuelve a comprar y por el tiempo que normalmente permanece como cliente. En otras palabras, busca estimar cuanto valor genera ese cliente durante toda su relacion con la empresa. Si quieres, te lo explico con un ejemplo sencillo.',
    answerEn:
      'LTV is calculated by taking the average sale value, multiplying it by how often that client buys again, and by how long they usually remain a client. In other words, it estimates how much value that client generates throughout the relationship with the company. If you want, I can explain it with a simple example.',
    summaryEs: 'Explicacion de formula LTV usada en el proyecto.',
    summaryEn: 'Explanation of the LTV formula used in the project.',
    intent: 'information',
    priority: 'low',
    nextActionsEs: [
      'Si quieres, te lo explico con un ejemplo numérico.',
      'También te puedo mostrar cómo impacta el ROI.',
    ],
    nextActionsEn: [
      'If you want, I can explain it with a numeric example.',
      'I can also show you how it affects ROI.',
    ],
  },
]

function getConversationText(history: Array<{ role: ChatRole; content: string }>) {
  return history.map((item) => item.content.toLowerCase()).join(' \n ')
}

function messageRequestsExample(message: string) {
  return /(ejemplo|example|ejempl[oó]s)/i.test(message)
    || /^(si|sí|yes|dale|ok|okay|vale|claro)[,.\s]/i.test(message)
}

function conversationReferencesLtv(history: Array<{ role: ChatRole; content: string }>, latestMessage: string) {
  const combined = `${getConversationText(history)}\n${latestMessage.toLowerCase()}`
  return /\biltv\b|\bltv\b|lifetime value/i.test(combined)
}

function buildLtvExampleResponse(locale: string): AssistantResponse {
  const isSpanish = locale.startsWith('es')

  return {
    reply: isSpanish
      ? 'Claro. Por ejemplo, si una venta promedio es de $200, un cliente compra 3 veces al año y normalmente se mantiene 2 años, el LTV sería 200 x 3 x 2 = $1,200. Eso significa que, en promedio, ese cliente podría generar $1,200 durante toda su relación con la empresa.'
      : 'Sure. For example, if an average sale is $200, a client buys 3 times per year, and usually stays for 2 years, then LTV would be 200 x 3 x 2 = $1,200. That means that client could generate about $1,200 during the full relationship with the company.',
    summary: isSpanish ? 'Ejemplo numerico de calculo LTV.' : 'Numeric example of LTV calculation.',
    intent: 'information',
    priority: 'low',
    needs_human: false,
    next_actions: isSpanish
      ? ['Si quieres, te muestro cómo ese valor se usa en el ROI.', 'También lo puedo aterrizar con datos de un cliente.']
      : ['If you want, I can show how that value is used in ROI.', 'I can also adapt it with a client example.'],
    confidence: 0.97,
  }
}

function resolveAssistantLanguage(locale: string): AssistantLanguage {
  return locale.startsWith('es') ? 'es' : 'en'
}

function normalizeHistory(history: unknown): Array<{ role: ChatRole; content: string }> {
  if (!Array.isArray(history)) return []

  return history
    .map((item) => {
      const record = item as ChatHistoryMessage
      const content = typeof record?.content === 'string' ? record.content.trim() : ''
      const role: ChatRole = record?.role === 'assistant' ? 'assistant' : 'user'
      return content ? { role, content } : null
    })
    .filter((item): item is { role: ChatRole; content: string } => Boolean(item))
    .slice(-12)
}

function normalizeText(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function clampConfidence(value: unknown) {
  const numeric = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(numeric)) return 0.6
  return Math.min(1, Math.max(0, numeric))
}

function normalizeIntent(value: unknown): AssistantIntent {
  switch (String(value || '').toLowerCase()) {
    case 'support':
      return 'support'
    case 'billing':
      return 'billing'
    case 'information':
      return 'information'
    case 'human_handoff':
      return 'human_handoff'
    default:
      return 'general'
  }
}

function normalizePriority(value: unknown): AssistantPriority {
  switch (String(value || '').toLowerCase()) {
    case 'low':
      return 'low'
    case 'high':
      return 'high'
    case 'urgent':
      return 'urgent'
    default:
      return 'medium'
  }
}

function buildDefaultAssistantResponse(locale: string, message: string): AssistantResponse {
  const isSpanish = locale.startsWith('es')

  return {
    reply: isSpanish
      ? 'Recibi tu mensaje. Ya tengo el contexto inicial y puedo seguir ayudandote por este chat.'
      : 'I received your message. I already have the initial context and I can continue helping through this chat.',
    summary: message.slice(0, 160) || (isSpanish ? 'Consulta general registrada.' : 'General inquiry registered.'),
    intent: 'general',
    priority: 'medium',
    needs_human: false,
    next_actions: isSpanish
      ? ['Comparte el error exacto o el objetivo.', 'Indica impacto y urgencia.']
      : ['Share the exact error or goal.', 'Indicate impact and urgency.'],
    confidence: 0.6,
  }
}

function findProjectKnowledge(message: string) {
  const normalized = message.trim()
  if (!normalized) return null
  return PROJECT_KNOWLEDGE.find((entry) => entry.triggers.some((pattern) => pattern.test(normalized))) || null
}

function buildKnowledgeAssistantResponse(locale: string, message: string): AssistantResponse | null {
  const match = findProjectKnowledge(message)
  if (!match) return null

  const isSpanish = locale.startsWith('es')
  return {
    reply: isSpanish ? match.answerEs : match.answerEn,
    summary: isSpanish ? match.summaryEs : match.summaryEn,
    intent: match.intent,
    priority: match.priority,
    needs_human: false,
    next_actions: isSpanish ? match.nextActionsEs : match.nextActionsEn,
    confidence: 0.95,
  }
}

function buildFollowUpAssistantResponse(
  locale: string,
  message: string,
  history: Array<{ role: ChatRole; content: string }>
): AssistantResponse | null {
  if (conversationReferencesLtv(history, message) && messageRequestsExample(message)) {
    return buildLtvExampleResponse(locale)
  }

  return null
}

function normalizeAssistantResponse(value: unknown, locale: string, message: string): AssistantResponse {
  const fallback = buildDefaultAssistantResponse(locale, message)
  if (!value || typeof value !== 'object') return fallback

  const record = value as Record<string, unknown>
  const nextActions = Array.isArray(record.next_actions)
    ? record.next_actions
      .map((item) => normalizeText(item))
      .filter(Boolean)
      .slice(0, 3)
    : fallback.next_actions

  return {
    reply: normalizeText(record.reply) || fallback.reply,
    summary: normalizeText(record.summary) || fallback.summary,
    intent: normalizeIntent(record.intent),
    priority: normalizePriority(record.priority),
    needs_human: Boolean(record.needs_human),
    next_actions: nextActions.length ? nextActions : fallback.next_actions,
    confidence: clampConfidence(record.confidence),
  }
}

function extractJsonObjectFromText(raw: string) {
  const trimmed = raw.trim()
  if (!trimmed) return null

  const fencedMatch = trimmed.match(/```json\s*([\s\S]*?)\s*```/i) || trimmed.match(/```\s*([\s\S]*?)\s*```/i)
  if (fencedMatch?.[1]) {
    try {
      return JSON.parse(fencedMatch[1].trim())
    } catch {
      // Continue with other strategies.
    }
  }

  const firstBrace = trimmed.indexOf('{')
  const lastBrace = trimmed.lastIndexOf('}')
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    try {
      return JSON.parse(trimmed.slice(firstBrace, lastBrace + 1))
    } catch {
      return null
    }
  }

  return null
}

function cleanReplyText(raw: string) {
  return raw
    .replace(/```json[\s\S]*?```/gi, '')
    .replace(/```[\s\S]*?```/g, '')
    .trim()
}

function buildSystemPrompt(
  requestPayload: ChatbotRequestPayload,
  responseLanguage: AssistantLanguage
) {
  const isSpanish = responseLanguage === 'es'
  const matchedKnowledge = findProjectKnowledge(requestPayload.message.raw)

  return `
You are Growth Hub's customer support chat assistant.
Answer in ${isSpanish ? 'Spanish' : 'English'}.
Your job is to resolve or guide the user quickly.

Rules:
1. Reply with practical support language, not generic marketing language.
2. If the user asks a direct factual question and you have enough information, answer it immediately in the first sentence.
3. Ask only for missing data that is necessary to move forward.
4. If the case sounds critical, increase priority and set needs_human to true.
5. Use the provided client context when relevant, but do not invent facts.
6. Keep the reply short: 3 to 6 sentences maximum.
7. Return ONLY valid JSON.
8. Do not answer with generic phrases like "I received your message" unless the user message is empty.
9. Sound like a helpful human agent. Avoid code variable names, internal field names, or raw formulas unless the user explicitly asks for the technical formula.
10. Keep the answer concise and useful. Prefer 2 to 4 short sentences.

Response JSON contract:
{
  "reply": "string",
  "summary": "string",
  "intent": "support | billing | information | human_handoff | general",
  "priority": "low | medium | high | urgent",
  "needs_human": true,
  "next_actions": ["string", "string"],
  "confidence": 0.84
}

Known project fact:
${matchedKnowledge ? (isSpanish ? matchedKnowledge.answerEs : matchedKnowledge.answerEn) : 'None'}

Request payload:
${JSON.stringify(requestPayload, null, 2)}
  `.trim()
}

async function generateOpenAiResponse(
  requestPayload: ChatbotRequestPayload,
  responseLanguage: AssistantLanguage
) {
  const apiKey = process.env.OPENAI_API_KEY
  const fallback =
    buildFollowUpAssistantResponse(
      responseLanguage,
      requestPayload.message.raw,
      requestPayload.conversation.history
    )
    || 
    buildKnowledgeAssistantResponse(responseLanguage, requestPayload.message.raw)
    || buildDefaultAssistantResponse(responseLanguage, requestPayload.message.raw)

  if (!apiKey) return fallback

  const openai = new OpenAI({ apiKey })
  const prompt = buildSystemPrompt(requestPayload, responseLanguage)

  const completion = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    temperature: 0.2,
    max_tokens: 220,
    messages: [
      { role: 'system', content: prompt },
      ...requestPayload.conversation.history.map((item) => ({
        role: item.role,
        content: item.content,
      })),
    ],
  })

  const raw = completion.choices[0]?.message?.content?.trim()
  if (!raw) return fallback

  const extractedJson = extractJsonObjectFromText(raw)
  if (extractedJson) {
    return normalizeAssistantResponse(extractedJson, responseLanguage, requestPayload.message.raw)
  }

  try {
    return normalizeAssistantResponse(JSON.parse(raw), responseLanguage, requestPayload.message.raw)
  } catch {
    return normalizeAssistantResponse({ reply: cleanReplyText(raw) }, responseLanguage, requestPayload.message.raw)
  }
}

function shouldUsePrimaryAiResponse() {
  return Boolean(process.env.OPENAI_API_KEY)
}

function shouldMirrorToN8n() {
  return process.env.CHATBOT_ENABLE_N8N_MIRROR === 'true'
}

export async function POST(request: NextRequest) {
  try {
    const authUser = await getUserFromRequestFast()
    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = (await request.json()) as Record<string, unknown>
    const selectedCompanyId = normalizeText(body.selectedCompanyId) || null
    const requestId = crypto.randomUUID()
    const sentAt = new Date().toISOString()
    const latestMessage = normalizeText(body.requestDescription) || normalizeText(body.message)
    const locale = normalizeText(body.locale) || 'es'
    const requestName =
      normalizeText(body.requestName) ||
      (locale.startsWith('es') ? 'Solicitud de soporte' : 'Support request')
    const history = normalizeHistory(body.chatHistory)

    if (!latestMessage) {
      return NextResponse.json(
        { success: false, error: 'requestDescription/message is required' },
        { status: 400 }
      )
    }

    const requestPayload: ChatbotRequestPayload = {
      request_id: requestId,
      source: 'dashboard_chatbot',
      sent_at: sentAt,
      locale,
      user: {
        id: authUser.id,
        email: authUser.email || null,
      },
      message: {
        raw: latestMessage,
        request_name: requestName,
      },
      conversation: {
        latest_user_message: latestMessage,
        history,
      },
      scope: {
        acting_company_id: selectedCompanyId,
        acting_client_id: null,
        metadata: {
          id_ticket: requestId,
          canal: 'web',
          cliente_id: String(selectedCompanyId || 'GENERAL'),
          fecha: sentAt,
        },
      },
    }

    const responseLanguage = resolveAssistantLanguage(locale)

    const prompt = {
      system: buildSystemPrompt(requestPayload, responseLanguage),
      response_contract: {
        reply: 'string',
        summary: 'string',
        intent: 'support | billing | information | human_handoff | general',
        priority: 'low | medium | high | urgent',
        needs_human: 'boolean',
        next_actions: ['string'],
        confidence: 'number',
      },
    }

    let assistant: AssistantResponse | null = null
    let replySource: 'openai-primary' | 'openai-fallback' | 'default-fallback' = 'default-fallback'

    if (shouldUsePrimaryAiResponse()) {
      assistant = await generateOpenAiResponse(requestPayload, responseLanguage)
      replySource = 'openai-primary'
    }

    if (!assistant) {
      assistant = buildFollowUpAssistantResponse(responseLanguage, latestMessage, history)
      if (assistant) {
        replySource = 'default-fallback'
      }
    }

    if (!assistant) {
      assistant = buildKnowledgeAssistantResponse(responseLanguage, latestMessage)
      if (assistant) {
        replySource = 'default-fallback'
      }
    }

    if (!assistant) {
      assistant = await generateOpenAiResponse(requestPayload, responseLanguage)
      replySource = process.env.OPENAI_API_KEY ? 'openai-fallback' : 'default-fallback'
    }

    // Keep n8n only as an optional downstream mirror and never block the chat reply on it.
    if (shouldMirrorToN8n()) {
      void fetch(N8N_CHATBOT_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          request: requestPayload,
          prompt,
          assistant,
        }),
      }).catch((error) => {
        console.error('Chatbot webhook mirror failed:', error)
      })
    }

    return NextResponse.json({
      success: true,
      request_id: requestId,
      reply_source: replySource,
      assistant,
      reply: assistant.reply,
    })
  } catch (error: unknown) {
    console.error('Chatbot ticket inbox error:', error)
    const message = error instanceof Error ? error.message : 'Internal server error'
    return NextResponse.json(
      { error: message },
      { status: 500 }
    )
  }
}
