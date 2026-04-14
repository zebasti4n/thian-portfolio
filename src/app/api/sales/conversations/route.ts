import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

export async function GET(req: NextRequest) {
  const supabase = supabaseAdmin
  const { searchParams } = new URL(req.url)
  const client_id = searchParams.get('client_id')
  const lead_id = searchParams.get('lead_id')
  if (!client_id) return NextResponse.json({ error: 'client_id required' }, { status: 400 })

  let query = supabase
    .from('sales_conversations')
    .select(`
      *,
      lead:sales_leads(id, first_name, last_name, score, phone, email, country, source_channel)
    `)
    .eq('client_id', client_id)
    .order('last_message_at', { ascending: false })

  if (lead_id) query = query.eq('lead_id', lead_id)

  const { data, error } = await query
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ conversations: data })
}

export async function POST(req: NextRequest) {
  const supabase = supabaseAdmin
  const body = await req.json()
  const { lead_id, client_id, channel, external_id } = body
  if (!lead_id || !client_id || !channel) return NextResponse.json({ error: 'lead_id, client_id, channel required' }, { status: 400 })

  const { data, error } = await supabase
    .from('sales_conversations')
    .insert({ lead_id, client_id, channel, external_id })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ conversation: data }, { status: 201 })
}
