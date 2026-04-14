import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

export async function GET(req: NextRequest) {
  const supabase = supabaseAdmin
  const { searchParams } = new URL(req.url)
  const client_id = searchParams.get('client_id')
  if (!client_id) return NextResponse.json({ error: 'client_id required' }, { status: 400 })

  const { data, error } = await supabase
    .from('sales_channel_connections')
    .select('*')
    .eq('client_id', client_id)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ channels: data || [] })
}

export async function PUT(req: NextRequest) {
  const supabase = supabaseAdmin
  const body = await req.json()
  const { client_id, channel, ...rest } = body
  if (!client_id || !channel) return NextResponse.json({ error: 'client_id and channel required' }, { status: 400 })

  const { data, error } = await supabase
    .from('sales_channel_connections')
    .upsert(
      { client_id, channel, ...rest, is_connected: true, connected_at: new Date().toISOString() },
      { onConflict: 'client_id,channel' }
    )
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ channel: data })
}

export async function DELETE(req: NextRequest) {
  const supabase = supabaseAdmin
  const { searchParams } = new URL(req.url)
  const client_id = searchParams.get('client_id')
  const channel = searchParams.get('channel')
  if (!client_id || !channel) return NextResponse.json({ error: 'client_id and channel required' }, { status: 400 })

  const { error } = await supabase
    .from('sales_channel_connections')
    .update({ is_connected: false, access_token: null })
    .eq('client_id', client_id)
    .eq('channel', channel)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}
