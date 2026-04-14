import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const client_id = searchParams.get('client_id')
  if (!client_id) return NextResponse.json({ error: 'client_id required' }, { status: 400 })

  const { data, error } = await supabaseAdmin
    .from('sales_pipelines')
    .select('*')
    .eq('client_id', client_id)
    .eq('is_active', true)
    .order('created_at', { ascending: true })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ pipelines: data })
}

export async function POST(req: NextRequest) {
  const body = await req.json()
  const { client_id, name, description } = body
  if (!client_id || !name) return NextResponse.json({ error: 'client_id and name required' }, { status: 400 })

  // Check if this is the first pipeline (make it default)
  const { count } = await supabaseAdmin
    .from('sales_pipelines')
    .select('id', { count: 'exact', head: true })
    .eq('client_id', client_id)

  const { data, error } = await supabaseAdmin
    .from('sales_pipelines')
    .insert({ client_id, name, description, is_default: (count || 0) === 0 })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ pipeline: data }, { status: 201 })
}
