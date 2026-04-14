import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { sendWhatsAppMessage } from '@/lib/meta/whatsappOutbound'
import OpenAI from 'openai'

export async function POST(req: NextRequest) {
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  const supabase = supabaseAdmin
  const body = await req.json()
  const { conversation_id, message, client_id } = body

  if (!conversation_id || !message || !client_id) {
    return NextResponse.json({ error: 'conversation_id, message, client_id required' }, { status: 400 })
  }

  // Get AI agent config
  const { data: agentConfig } = await supabase
    .from('sales_ai_agents')
    .select('*')
    .eq('client_id', client_id)
    .single()

  // Get recent message history (last 20 messages)
  const { data: history } = await supabase
    .from('sales_messages')
    .select('sender_type, content')
    .eq('conversation_id', conversation_id)
    .order('created_at', { ascending: false })
    .limit(20)

  const messages = (history || []).reverse()

  // Build system prompt
  const businessName = agentConfig?.business_name || 'el negocio'
  const systemPrompt = `Eres un asistente de ventas de ${businessName}.

INFORMACIÓN DEL NEGOCIO:
${agentConfig?.business_description || ''}
Servicios/Productos: ${agentConfig?.services_products || ''}

PREGUNTAS FRECUENTES:
${agentConfig?.faq_text || ''}

PERSONALIDAD:
- Tono: ${agentConfig?.tone || 'profesional, amable y cercano'}
- Idioma: ${agentConfig?.language || 'español'}

INSTRUCCIONES ADICIONALES:
${agentConfig?.additional_instructions || ''}

REGLAS IMPORTANTES:
1. Solo habla sobre los servicios/productos listados
2. Si el lead muestra intención clara de comprar o contratar, incluye al final de tu respuesta el marcador exacto: [INTENT:HIGH]
3. Responde siempre en ${agentConfig?.language || 'español'}
4. Sé conciso y conversacional`

  // Build OpenAI messages
  const openaiMessages: OpenAI.Chat.ChatCompletionMessageParam[] = [
    { role: 'system', content: systemPrompt },
    ...messages.map(m => ({
      role: (m.sender_type === 'lead' ? 'user' : 'assistant') as 'user' | 'assistant',
      content: m.content,
    })),
    { role: 'user', content: message },
  ]

  try {
    const completion = await openai.chat.completions.create({
      model: agentConfig?.model || 'gpt-4o-mini',
      messages: openaiMessages,
      max_tokens: 500,
      temperature: 0.7,
    })

    const rawResponse = completion.choices[0].message.content || ''
    const assignHuman = rawResponse.includes('[INTENT:HIGH]')
    const aiResponse = rawResponse.replace('[INTENT:HIGH]', '').trim()

    // Save AI message to DB
    await supabase.from('sales_messages').insert({
      conversation_id,
      sender_type: 'ai',
      content: aiResponse,
    })

    // Get lead phone to send WhatsApp message
    const { data: conv } = await supabase
      .from('sales_conversations')
      .select('lead_id, channel, leads:sales_leads(phone)')
      .eq('id', conversation_id)
      .single()

    if (conv?.channel === 'whatsapp' && conv.leads) {
      const phone = Array.isArray(conv.leads) ? conv.leads[0]?.phone : (conv.leads as any)?.phone;
      if (phone) {
        try {
          await sendWhatsAppMessage(client_id, phone, aiResponse)
        } catch (e: any) {
          console.error('[AI Chat] Could not send WhatsApp response:', e.message)
          // We log but do not fail the request, the message is saved in DB
        }
      }
    }

    // If assign human: find least-loaded agent
    let assignedAgentId: string | null = null
    if (assignHuman) {
      const { data: agents } = await supabase
        .from('users')
        .select('id')
        .eq('role', 'agente')
        .eq('status', true)
        .limit(20)

      if (agents && agents.length > 0) {
        // Count active leads per agent
        const { data: leadCounts } = await supabase
          .from('sales_leads')
          .select('assigned_agent_id')
          .eq('client_id', client_id)
          .eq('is_archived', false)
          .in('assigned_agent_id', agents.map(a => a.id))

        const countMap = new Map<string, number>()
        agents.forEach(a => countMap.set(a.id, 0))
        ;(leadCounts || []).forEach(l => {
          if (l.assigned_agent_id) countMap.set(l.assigned_agent_id, (countMap.get(l.assigned_agent_id) || 0) + 1)
        })

        // Pick agent with fewest active leads
        let minAgent = agents[0].id
        let minCount = countMap.get(minAgent) || 0
        countMap.forEach((count, agentId) => {
          if (count < minCount) { minCount = count; minAgent = agentId }
        })
        assignedAgentId = minAgent

        // If we didn't fetch conv earlier for sending message, fetch it now
        if (!conv) {
          const { data: fetchConv } = await supabase.from('sales_conversations').select('lead_id').eq('id', conversation_id).single()
          if (fetchConv?.lead_id) {
            await supabase.from('sales_leads').update({ assigned_agent_id: assignedAgentId, ai_active: false }).eq('id', fetchConv.lead_id)
          }
        } else if (conv.lead_id) {
          await supabase.from('sales_leads').update({ assigned_agent_id: assignedAgentId, ai_active: false }).eq('id', conv.lead_id)
        }
      }
    }

    return NextResponse.json({
      response: aiResponse,
      assign_human: assignHuman,
      assigned_agent_id: assignedAgentId,
    })
  } catch (e: any) {
    console.error('OpenAI error:', e)
    return NextResponse.json({ error: e.message }, { status: 500 })
  }
}
