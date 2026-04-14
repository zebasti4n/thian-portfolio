import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import OpenAI from 'openai'

export async function POST(req: NextRequest) {
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  const supabase = supabaseAdmin
  const body = await req.json()
  const { conversation_id, lead_id, client_id } = body

  if (!conversation_id || !lead_id) return NextResponse.json({ error: 'conversation_id and lead_id required' }, { status: 400 })

  // Get lead data + conversation history
  const [{ data: lead }, { data: messages }, { data: agentConfig }] = await Promise.all([
    supabase.from('sales_leads').select('*').eq('id', lead_id).single(),
    supabase.from('sales_messages').select('sender_type, content, created_at').eq('conversation_id', conversation_id).order('created_at').limit(50),
    supabase.from('sales_ai_agents').select('scoring_criteria, scoring_threshold').eq('client_id', client_id).single(),
  ])

  const historyText = (messages || []).map(m => `${m.sender_type === 'lead' ? 'Lead' : 'Agente'}: ${m.content}`).join('\n')

  const prompt = `Analiza esta conversación de ventas y asigna un score de 0 a 100 al lead.

DATOS DEL LEAD:
Nombre: ${lead?.first_name} ${lead?.last_name}
Canal: ${lead?.source_channel}
País: ${lead?.country || 'desconocido'}

HISTORIAL DE CONVERSACIÓN:
${historyText}

CRITERIOS DE SCORING:
${agentConfig?.scoring_criteria || `- Solicita información de precios: +20
- Tiene empresa/negocio: +15
- Solicita llamada o reunión: +30
- Proporciona datos de contacto: +10
- Solo está explorando: score bajo (0-30)
- Lenguaje evasivo o sin interés: reducir score`}

INSTRUCCIONES:
Responde ÚNICAMENTE con un JSON válido con este formato exacto:
{"score": <número 0-100>, "reason": "<explicación breve de 1–2 oraciones>"}

No incluyas texto adicional fuera del JSON.`

  try {
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 150,
      temperature: 0.3,
    })

    const raw = completion.choices[0].message.content || '{}'
    const parsed = JSON.parse(raw)
    const score = Math.max(0, Math.min(100, Number(parsed.score) || 0))
    const reason = parsed.reason || ''

    // Update lead score in DB
    await supabase.from('sales_leads').update({ score, score_reason: reason }).eq('id', lead_id)

    return NextResponse.json({ score, reason })
  } catch (e: any) {
    console.error('Scoring error:', e)
    return NextResponse.json({ error: e.message }, { status: 500 })
  }
}
