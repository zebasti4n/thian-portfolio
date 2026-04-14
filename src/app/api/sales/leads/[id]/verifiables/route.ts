import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

// GET — Get verifiables status for a lead (combines stage verifiables with lead completion status)
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const supabase = supabaseAdmin
  const leadId = params.id

  // 1. Get lead's current stage
  const { data: lead, error: leadError } = await supabase
    .from('sales_leads')
    .select('id, stage_id, score')
    .eq('id', leadId)
    .single()

  if (leadError || !lead) return NextResponse.json({ error: 'Lead not found' }, { status: 404 })

  if (!lead.stage_id) {
    return NextResponse.json({ verifiables: [], score: lead.score || 0, progress: 0 })
  }

  // 2. Get verifiables for this stage
  const { data: stageVerifiables, error: svError } = await supabase
    .from('sales_stage_verifiables')
    .select('*')
    .eq('stage_id', lead.stage_id)
    .order('position')

  if (svError) return NextResponse.json({ error: svError.message }, { status: 500 })

  if (!stageVerifiables || stageVerifiables.length === 0) {
    return NextResponse.json({ verifiables: [], score: lead.score || 0, progress: 100 })
  }

  // 3. Get lead's fulfillment status for these verifiables
  const verifiableIds = stageVerifiables.map(v => v.id)
  const { data: leadVerifiables } = await supabase
    .from('sales_lead_verifiables')
    .select('*')
    .eq('lead_id', leadId)
    .in('verifiable_id', verifiableIds)

  // 4. Merge: combine stage verifiables with fulfillment status
  const fulfillmentMap = new Map((leadVerifiables || []).map(lv => [lv.verifiable_id, lv]))

  const merged = stageVerifiables.map(sv => {
    const lv = fulfillmentMap.get(sv.id)
    return {
      ...sv,
      fulfilled: lv?.fulfilled || false,
      fulfilled_at: lv?.fulfilled_at || null,
      fulfilled_by: lv?.fulfilled_by || null,
      lead_verifiable_id: lv?.id || null,
    }
  })

  // 5. Calculate progress
  const requiredVerifiables = merged.filter(v => v.is_required)
  const fulfilledRequired = requiredVerifiables.filter(v => v.fulfilled)
  const progress = requiredVerifiables.length > 0
    ? Math.round((fulfilledRequired.length / requiredVerifiables.length) * 100)
    : 100

  // 6. Calculate cumulative score from all fulfilled verifiables for this lead (across all stages)
  const { data: allFulfilled } = await supabase
    .from('sales_lead_verifiables')
    .select('verifiable_id, sales_stage_verifiables(score_value)')
    .eq('lead_id', leadId)
    .eq('fulfilled', true)

  const cumulativeScore = (allFulfilled || []).reduce((sum, item) => {
    const sv = item.sales_stage_verifiables as any
    return sum + (sv?.score_value || 0)
  }, 0)

  return NextResponse.json({
    verifiables: merged,
    score: Math.min(100, cumulativeScore),
    progress,
    fulfilled_count: fulfilledRequired.length,
    required_count: requiredVerifiables.length,
  })
}

// POST — Toggle a verifiable fulfillment for a lead
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const supabase = supabaseAdmin
  const leadId = params.id
  const body = await req.json()
  const { verifiable_id, fulfilled = true, fulfilled_by = 'agent', metadata = {} } = body

  if (!verifiable_id) return NextResponse.json({ error: 'verifiable_id required' }, { status: 400 })

  // Upsert the lead verifiable record
  const { data, error } = await supabase
    .from('sales_lead_verifiables')
    .upsert(
      {
        lead_id: leadId,
        verifiable_id,
        fulfilled,
        fulfilled_at: fulfilled ? new Date().toISOString() : null,
        fulfilled_by: fulfilled ? fulfilled_by : null,
        metadata,
      },
      { onConflict: 'lead_id,verifiable_id' }
    )
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Get verifiable info for activity log
  const { data: verifiable } = await supabase
    .from('sales_stage_verifiables')
    .select('label, score_value')
    .eq('id', verifiable_id)
    .single()

  // Log to activity
  const { data: lead } = await supabase
    .from('sales_leads')
    .select('client_id')
    .eq('id', leadId)
    .single()

  if (lead) {
    await supabase.from('sales_lead_activity_log').insert({
      lead_id: leadId,
      client_id: lead.client_id,
      event_type: fulfilled ? 'verifiable_fulfilled' : 'verifiable_unfulfilled',
      title: fulfilled
        ? `✅ Verificable cumplido: ${verifiable?.label || 'Verificable'} (+${verifiable?.score_value || 0} pts)`
        : `❌ Verificable desmarcado: ${verifiable?.label || 'Verificable'}`,
      metadata: { verifiable_id, fulfilled_by, score_value: verifiable?.score_value },
      actor_type: fulfilled_by,
    })
  }

  // Recalculate lead score
  const { data: allFulfilled } = await supabase
    .from('sales_lead_verifiables')
    .select('verifiable_id, sales_stage_verifiables(score_value)')
    .eq('lead_id', leadId)
    .eq('fulfilled', true)

  const newScore = Math.min(100, (allFulfilled || []).reduce((sum, item) => {
    const sv = item.sales_stage_verifiables as any
    return sum + (sv?.score_value || 0)
  }, 0))

  await supabase.from('sales_leads').update({ score: newScore }).eq('id', leadId)

  return NextResponse.json({ lead_verifiable: data, new_score: newScore })
}
