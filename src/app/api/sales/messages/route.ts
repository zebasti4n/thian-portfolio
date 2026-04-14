import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { sendWhatsAppMessage } from '@/lib/meta/whatsappOutbound'

export async function GET(req: NextRequest) {
  const supabase = supabaseAdmin
  const { searchParams } = new URL(req.url)
  const conversation_id = searchParams.get('conversation_id')
  if (!conversation_id) return NextResponse.json({ error: 'conversation_id required' }, { status: 400 })

  const { data, error } = await supabase
    .from('sales_messages')
    .select('*')
    .eq('conversation_id', conversation_id)
    .order('created_at', { ascending: true })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ messages: data })
}

export async function POST(req: NextRequest) {
  const supabase = supabaseAdmin
  const body = await req.json()
  const { conversation_id, content, sender_type = 'agent', sender_id } = body

  if (!conversation_id || !content) return NextResponse.json({ error: 'conversation_id and content required' }, { status: 400 })

  const { data, error } = await supabase
    .from('sales_messages')
    .insert({ conversation_id, content, sender_type, sender_id })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Update last_message_at on the conversation
  await supabase
    .from('sales_conversations')
    .update({ last_message_at: new Date().toISOString() })
    .eq('id', conversation_id)

  // Get lead phone to send WhatsApp message if it's an outbound manual message
  const { data: conv } = await supabase
    .from('sales_conversations')
    .select('lead_id, channel, leads:sales_leads(phone, client_id)')
    .eq('id', conversation_id)
    .single()

  if (conv?.channel === 'whatsapp' && conv.leads) {
    const phone = Array.isArray(conv.leads) ? conv.leads[0]?.phone : (conv.leads as any)?.phone;
    const client_id = Array.isArray(conv.leads) ? conv.leads[0]?.client_id : (conv.leads as any)?.client_id;
    
    if (phone && client_id) {
      try {
        await sendWhatsAppMessage(client_id, phone, content)
      } catch (e: any) {
        console.error('[Manual Message] Could not send WhatsApp response:', e.message)
      }
    }
  }

  return NextResponse.json({ message: data }, { status: 201 })
}
