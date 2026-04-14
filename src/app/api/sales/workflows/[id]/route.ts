import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const supabase = supabaseAdmin
  const { data, error } = await supabase.from('sales_workflows').select('*').eq('id', params.id).single()
  if (error) return NextResponse.json({ error: error.message }, { status: 404 })
  return NextResponse.json({ workflow: data })
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const supabase = supabaseAdmin
  const body = await req.json()

  const updates: Record<string, any> = { ...body }
  if (body.status === 'active') updates.published_at = new Date().toISOString()

  const { data, error } = await supabase
    .from('sales_workflows')
    .update(updates)
    .eq('id', params.id)
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ workflow: data })
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const supabase = supabaseAdmin
  const { error } = await supabase.from('sales_workflows').delete().eq('id', params.id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}
