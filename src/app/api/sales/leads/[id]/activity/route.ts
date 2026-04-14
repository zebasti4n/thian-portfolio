import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

// Get activity log for a lead
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { searchParams } = new URL(req.url)
  const limit = Number(searchParams.get('limit') || 50)

  const { data, error } = await supabaseAdmin
    .from('sales_lead_activity_log')
    .select('*')
    .eq('lead_id', id)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ activities: data })
}

// Add manual note / activity entry
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const body = await req.json()
  const { client_id, event_type, title, description, metadata, actor_type, actor_id } = body

  if (!client_id || !title) return NextResponse.json({ error: 'client_id and title required' }, { status: 400 })

  const { data, error } = await supabaseAdmin
    .from('sales_lead_activity_log')
    .insert({
      lead_id: id,
      client_id,
      event_type: event_type || 'note_added',
      title,
      description,
      metadata: metadata || {},
      actor_type: actor_type || 'agent',
      actor_id,
    })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ activity: data }, { status: 201 })
}
