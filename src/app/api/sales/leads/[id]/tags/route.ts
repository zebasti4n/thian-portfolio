import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

// Get tags for a lead
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  const { data, error } = await supabaseAdmin
    .from('sales_lead_tags')
    .select('*, tag:sales_tags(*)')
    .eq('lead_id', id)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ tags: data?.map(lt => lt.tag) || [] })
}

// Add tag to lead
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const body = await req.json()
  const { tag_id, client_id } = body

  if (!tag_id) return NextResponse.json({ error: 'tag_id required' }, { status: 400 })

  const { data, error } = await supabaseAdmin
    .from('sales_lead_tags')
    .insert({ lead_id: id, tag_id })
    .select('*, tag:sales_tags(*)')
    .single()

  if (error) {
    if (error.code === '23505') return NextResponse.json({ error: 'Tag already added' }, { status: 409 })
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  // Activity log
  if (client_id) {
    await supabaseAdmin.from('sales_lead_activity_log').insert({
      lead_id: id,
      client_id,
      event_type: 'tag_added',
      title: `Etiqueta añadida: ${data.tag?.name || tag_id}`,
      metadata: { tag_id, tag_name: data.tag?.name },
      actor_type: 'agent',
    })
  }

  return NextResponse.json({ tag: data.tag }, { status: 201 })
}

// Remove tag from lead
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { searchParams } = new URL(req.url)
  const tag_id = searchParams.get('tag_id')

  if (!tag_id) return NextResponse.json({ error: 'tag_id required' }, { status: 400 })

  const { error } = await supabaseAdmin
    .from('sales_lead_tags')
    .delete()
    .eq('lead_id', id)
    .eq('tag_id', tag_id)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}
