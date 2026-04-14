import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

// GET — List verifiables for a stage
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const supabase = supabaseAdmin
  const stageId = params.id

  const { data, error } = await supabase
    .from('sales_stage_verifiables')
    .select('*')
    .eq('stage_id', stageId)
    .order('position', { ascending: true })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ verifiables: data })
}

// POST — Create a verifiable for a stage
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const supabase = supabaseAdmin
  const stageId = params.id
  const body = await req.json()
  const { client_id, name, label, description, score_value = 10, is_required = true, auto_detect_type = 'manual', position } = body

  if (!client_id || !name || !label) {
    return NextResponse.json({ error: 'client_id, name and label required' }, { status: 400 })
  }

  // Get max position if not provided
  let resolvedPosition = position
  if (resolvedPosition === undefined) {
    const { data: existing } = await supabase
      .from('sales_stage_verifiables')
      .select('position')
      .eq('stage_id', stageId)
      .order('position', { ascending: false })
      .limit(1)
    resolvedPosition = existing && existing.length > 0 ? existing[0].position + 1 : 0
  }

  const { data, error } = await supabase
    .from('sales_stage_verifiables')
    .insert({
      stage_id: stageId,
      client_id,
      name,
      label,
      description,
      score_value,
      is_required,
      auto_detect_type,
      position: resolvedPosition,
    })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ verifiable: data }, { status: 201 })
}

// PUT — Update a verifiable
export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const supabase = supabaseAdmin
  const body = await req.json()
  const { verifiable_id, ...updates } = body

  if (!verifiable_id) return NextResponse.json({ error: 'verifiable_id required' }, { status: 400 })

  // Only allow safe fields
  const safeFields: Record<string, any> = {}
  const allowed = ['name', 'label', 'description', 'score_value', 'is_required', 'auto_detect_type', 'position']
  for (const key of allowed) {
    if (updates[key] !== undefined) safeFields[key] = updates[key]
  }

  const { data, error } = await supabase
    .from('sales_stage_verifiables')
    .update(safeFields)
    .eq('id', verifiable_id)
    .eq('stage_id', params.id)
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ verifiable: data })
}

// DELETE — Remove a verifiable
export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const supabase = supabaseAdmin
  const { searchParams } = new URL(req.url)
  const verifiable_id = searchParams.get('verifiable_id')

  if (!verifiable_id) return NextResponse.json({ error: 'verifiable_id required' }, { status: 400 })

  const { error } = await supabase
    .from('sales_stage_verifiables')
    .delete()
    .eq('id', verifiable_id)
    .eq('stage_id', params.id)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}
