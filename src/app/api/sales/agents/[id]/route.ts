import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const body = await req.json()

  const allowedFields = ['name', 'email', 'phone', 'role', 'is_active', 'max_leads', 'avatar_url']
  const updateData: Record<string, any> = {}
  for (const key of allowedFields) {
    if (body[key] !== undefined) updateData[key] = body[key]
  }

  const { data, error } = await supabaseAdmin
    .from('sales_agents')
    .update(updateData)
    .eq('id', id)
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ agent: data })
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  // Soft delete
  const { error } = await supabaseAdmin
    .from('sales_agents')
    .update({ is_active: false })
    .eq('id', id)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}
