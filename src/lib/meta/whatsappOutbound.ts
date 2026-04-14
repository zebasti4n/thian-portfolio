import { supabaseAdmin } from '@/lib/supabase/admin'

export async function sendWhatsAppMessage(client_id: string, recipientPhone: string, text: string) {
  const supabase = supabaseAdmin
  
  // Retrieve the client's official WhatsApp connection
  const { data: channel } = await supabase
    .from('sales_channel_connections')
    .select('access_token, phone_number_id')
    .eq('client_id', client_id)
    .eq('channel', 'whatsapp')
    .eq('is_connected', true)
    .single()

  if (!channel?.access_token || !channel?.phone_number_id) {
    console.warn(`[WhatsApp Outbound] Cannot send to ${recipientPhone}, channel not connected for client ${client_id}`)
    return null
  }

  const url = `https://graph.facebook.com/v22.0/${channel.phone_number_id}/messages`
  const body = {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: recipientPhone,
    type: 'text',
    text: { preview_url: false, body: text }
  }

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${channel.access_token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    })

    const json = await response.json()
    if (!response.ok) {
      console.error(`[WhatsApp Outbound] Meta API Error:`, json.error)
      throw new Error(json.error?.message || 'Meta API Error')
    }

    console.log(`[WhatsApp Outbound] Successfully sent message to ${recipientPhone}`, json)
    return json
  } catch (err: any) {
    console.error(`[WhatsApp Outbound] Request Failed:`, err)
    throw err
  }
}
