import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const client_id = searchParams.get('client_id')
  if (!client_id) return NextResponse.json({ error: 'client_id required' }, { status: 400 })

  const { data, error } = await supabaseAdmin
    .from('sales_agents')
    .select('*, user:users(id, name, email)')
    .eq('client_id', client_id)
    .order('created_at', { ascending: true })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ agents: data })
}

export async function POST(req: NextRequest) {
  const body = await req.json()
  const { client_id, name, email, phone, role, user_id, max_leads } = body
  if (!client_id || !name) return NextResponse.json({ error: 'client_id and name required' }, { status: 400 })

  const { data, error } = await supabaseAdmin
    .from('sales_agents')
    .insert({ client_id, name, email, phone, role: role || 'agent', user_id, max_leads: max_leads || 50 })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ agent: data }, { status: 201 })
}
