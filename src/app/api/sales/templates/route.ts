import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

export async function GET(req: NextRequest) {
  const supabase = supabaseAdmin
  const { searchParams } = new URL(req.url)
  const client_id = searchParams.get('client_id')
  const channel = searchParams.get('channel')
  const status = searchParams.get('status')
  if (!client_id) return NextResponse.json({ error: 'client_id required' }, { status: 400 })

  let query = supabase.from('sales_message_templates').select('*').eq('client_id', client_id).order('updated_at', { ascending: false })
  if (channel) query = query.eq('channel', channel)
  if (status) query = query.eq('status', status)

  const { data, error } = await query
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ templates: data })
}

export async function POST(req: NextRequest) {
  const supabase = supabaseAdmin
  const body = await req.json()
  const { client_id, name, channel = 'whatsapp', language = 'español', category = 'marketing', header_text, body_text, footer_text, buttons = [] } = body
  if (!client_id || !name || !body_text) return NextResponse.json({ error: 'client_id, name, body_text required' }, { status: 400 })

  const { data, error } = await supabase
    .from('sales_message_templates')
    .insert({ client_id, name, channel, language, category, header_text, body_text, footer_text, buttons, status: 'draft' })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ template: data }, { status: 201 })
}

export async function DELETE(req: NextRequest) {
  const supabase = supabaseAdmin
  const { searchParams } = new URL(req.url)
  const id = searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 })
  const { error } = await supabase.from('sales_message_templates').delete().eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}
