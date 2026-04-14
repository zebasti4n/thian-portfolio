import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const supabase = supabaseAdmin
  const body = await req.json()
  const { data, error } = await supabase
    .from('sales_crm_stages')
    .update(body)
    .eq('id', params.id)
    .select()
    .single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ stage: data })
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const supabase = supabaseAdmin
  const { error } = await supabase.from('sales_crm_stages').delete().eq('id', params.id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}
