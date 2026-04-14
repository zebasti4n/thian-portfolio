import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

const VERIFY_TOKEN = process.env.META_WEBHOOK_VERIFY_TOKEN || 'scalehackerlab_meta_verify'

// Meta webhook verification (GET)
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const mode      = searchParams.get('hub.mode')
  const token     = searchParams.get('hub.verify_token')
  const challenge = searchParams.get('hub.challenge')

  if (mode === 'subscribe' && token === VERIFY_TOKEN) {
    console.log('[Meta Webhook] Verified')
    return new NextResponse(challenge, { status: 200 })
  }
  return NextResponse.json({ error: 'Verification failed' }, { status: 403 })
}

// Incoming messages handler (POST)
export async function POST(req: NextRequest) {
  const supabase = supabaseAdmin
  const body = await req.json()

  // Immediately acknowledge to Meta (must respond within 20s)
  const response = NextResponse.json({ status: 'ok' })

  try {
    const object = body.object // 'whatsapp_business_account' | 'page'
    console.log('[Meta Webhook] Received object:', object, JSON.stringify(body, null, 2))

    if (object === 'whatsapp_business_account') {
      for (const entry of body.entry || []) {
        for (const change of entry.changes || []) {
          const value = change.value
          const messages = value?.messages || []

          for (const msg of messages) {
            console.log('[Meta Webhook] Processing msg from:', msg.from, 'to phone_number_id:', value.metadata?.phone_number_id)
            await processIncomingMessage({
              supabase,
              channel: 'whatsapp',
              externalId: msg.from, // phone number
              externalMsgId: msg.id,
              content: msg.text?.body || msg.caption || '[Media]',
              timestamp: msg.timestamp,
              phoneNumberId: value.metadata?.phone_number_id,
            })
          }
        }
      }
    } else if (object === 'page') {
      // Messenger / Instagram
      for (const entry of body.entry || []) {
        const messaging = entry.messaging || entry.standby || []
        for (const event of messaging) {
          if (!event.message) continue
          const channel = entry.id === event.recipient?.id ? 'messenger' : 'instagram'
          await processIncomingMessage({
            supabase,
            channel,
            externalId: event.sender?.id,
            externalMsgId: event.message?.mid,
            content: event.message?.text || '[Media]',
            timestamp: Math.floor(event.timestamp / 1000).toString(),
            pageId: entry.id,
          })
        }
      }
    }
  } catch (e) {
    console.error('[Meta Webhook] Processing error:', e)
  }

  return response
}

interface ProcessParams {
  supabase: any
  channel: 'whatsapp' | 'messenger' | 'instagram'
  externalId: string
  externalMsgId?: string
  content: string
  timestamp?: string
  phoneNumberId?: string
  pageId?: string
}

async function processIncomingMessage({ supabase, channel, externalId, externalMsgId, content, phoneNumberId, pageId }: ProcessParams) {
  // Find which client owns this phone_number_id or page_id
  let channelQuery = supabase.from('sales_channel_connections').select('client_id').eq('channel', channel).eq('is_connected', true)
  if (phoneNumberId) channelQuery = channelQuery.eq('phone_number_id', phoneNumberId)
  if (pageId) channelQuery = channelQuery.eq('page_id', pageId)

  const { data: channelConn, error: channelErr } = await channelQuery.single()
  console.log('[Webhook] Channel lookup:', { channelConn, error: channelErr?.message })
  
  if (!channelConn?.client_id) {
    console.warn(`[Webhook] No connected client found for ${channel} / ${phoneNumberId || pageId}`)
    return
  }
  const client_id = channelConn.client_id
  console.log('[Webhook] Matched client_id:', client_id)

  // Find or create lead
  let lead: any = null
  const { data: existingLead } = await supabase.from('sales_leads')
    .select('id').eq('client_id', client_id).eq('phone', externalId).single()

  if (existingLead) {
    lead = existingLead
  } else {
    const { data: newLead } = await supabase.from('sales_leads')
      .insert({ client_id, phone: externalId, source_channel: channel, first_name: 'Lead', last_name: externalId })
      .select().single()
    lead = newLead
  }
  if (!lead) return

  // Find or create conversation
  let conversation: any = null
  const { data: existingConv } = await supabase.from('sales_conversations')
    .select('id').eq('lead_id', lead.id).eq('channel', channel).single()

  if (existingConv) {
    conversation = existingConv
  } else {
    const { data: newConv } = await supabase.from('sales_conversations')
      .insert({ lead_id: lead.id, client_id, channel, external_id: externalId })
      .select().single()
    conversation = newConv
  }
  if (!conversation) return

  // Dedup: skip if message already saved
  if (externalMsgId) {
    const { data: dup } = await supabase.from('sales_messages')
      .select('id').eq('meta_message_id', externalMsgId).single()
    if (dup) return
  }

  // Save message
  await supabase.from('sales_messages').insert({
    conversation_id: conversation.id,
    sender_type: 'lead',
    content,
    meta_message_id: externalMsgId,
  })

  // Update conversation timestamp + unread count
  await supabase.from('sales_conversations')
    .update({ last_message_at: new Date().toISOString(), unread_count: 999 }) // will be reset on read
    .eq('id', conversation.id)

  // Check if AI is active for this lead
  const { data: leadData } = await supabase.from('sales_leads').select('ai_active').eq('id', lead.id).single()
  if (!leadData?.ai_active) return

  // Trigger AI response
  await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000'}/api/sales/ai-agent/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ conversation_id: conversation.id, message: content, client_id }),
  }).catch(e => console.error('[Webhook] AI chat error:', e))
}
