import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

/**
 * POST — Check if a lead should advance to the next pipeline stage
 * 
 * Logic:
 * 1. Get lead's current stage and its verifiables
 * 2. Check fulfillment status
 * 3. If all required verifiables met (or any, depending on mode) → advance to next stage
 * 4. Initialize verifiables for the new stage
 * 5. Log the advancement
 */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const supabase = supabaseAdmin
  const leadId = params.id

  // 1. Get lead with stage info
  const { data: lead, error: leadError } = await supabase
    .from('sales_leads')
    .select('*, stage:sales_crm_stages(id, name, position, auto_advance, verifiables_mode, pipeline_id, is_closed)')
    .eq('id', leadId)
    .single()

  if (leadError || !lead) return NextResponse.json({ error: 'Lead not found' }, { status: 404 })
  if (!lead.stage_id || !lead.stage) {
    return NextResponse.json({ advanced: false, reason: 'No current stage' })
  }

  const currentStage = lead.stage as any

  // Check if auto-advance is enabled
  if (!currentStage.auto_advance) {
    return NextResponse.json({ advanced: false, reason: 'Auto-advance disabled for this stage' })
  }

  // 2. Get verifiables for current stage
  const { data: verifiables } = await supabase
    .from('sales_stage_verifiables')
    .select('*')
    .eq('stage_id', currentStage.id)
    .eq('is_required', true)

  // If no verifiables configured, don't auto-advance
  if (!verifiables || verifiables.length === 0) {
    return NextResponse.json({ advanced: false, reason: 'No verifiables configured for this stage' })
  }

  // 3. Check fulfillment
  const verifiableIds = verifiables.map(v => v.id)
  const { data: leadVerifiables } = await supabase
    .from('sales_lead_verifiables')
    .select('*')
    .eq('lead_id', leadId)
    .in('verifiable_id', verifiableIds)
    .eq('fulfilled', true)

  const fulfilledCount = (leadVerifiables || []).length
  const requiredCount = verifiables.length
  const mode = currentStage.verifiables_mode || 'all'

  const shouldAdvance = mode === 'all'
    ? fulfilledCount >= requiredCount
    : fulfilledCount > 0

  if (!shouldAdvance) {
    return NextResponse.json({
      advanced: false,
      reason: `Not enough verifiables fulfilled (${fulfilledCount}/${requiredCount}, mode: ${mode})`,
      fulfilled_count: fulfilledCount,
      required_count: requiredCount,
    })
  }

  // 4. Find next stage
  const { data: nextStage } = await supabase
    .from('sales_crm_stages')
    .select('id, name, color, position, is_closed')
    .eq('client_id', lead.client_id)
    .gt('position', currentStage.position)
    .order('position', { ascending: true })
    .limit(1)
    .single()

  if (!nextStage) {
    return NextResponse.json({ advanced: false, reason: 'No next stage available' })
  }

  // Skip if next stage is closed
  if (nextStage.is_closed) {
    return NextResponse.json({ advanced: false, reason: 'Next stage is a close stage — requires manual close' })
  }

  // 5. Move lead to next stage
  const { error: updateError } = await supabase
    .from('sales_leads')
    .update({ stage_id: nextStage.id })
    .eq('id', leadId)

  if (updateError) return NextResponse.json({ error: updateError.message }, { status: 500 })

  // 6. Log the automatic advancement
  await supabase.from('sales_lead_activity_log').insert({
    lead_id: leadId,
    client_id: lead.client_id,
    event_type: 'stage_changed',
    title: `🔄 Avance automático: ${currentStage.name} → ${nextStage.name}`,
    description: `Todos los verificables requeridos fueron cumplidos (${fulfilledCount}/${requiredCount})`,
    metadata: {
      previous_stage_id: currentStage.id,
      previous_stage_name: currentStage.name,
      new_stage_id: nextStage.id,
      new_stage_name: nextStage.name,
      auto_advanced: true,
      fulfilled_count: fulfilledCount,
      required_count: requiredCount,
    },
    actor_type: 'system',
  })

  // 7. Initialize verifiables for the new stage (create unfulfilled records)
  const { data: newStageVerifiables } = await supabase
    .from('sales_stage_verifiables')
    .select('id')
    .eq('stage_id', nextStage.id)

  if (newStageVerifiables && newStageVerifiables.length > 0) {
    const newRecords = newStageVerifiables.map(v => ({
      lead_id: leadId,
      verifiable_id: v.id,
      fulfilled: false,
    }))

    // Use upsert to avoid conflicts if records already exist
    await supabase
      .from('sales_lead_verifiables')
      .upsert(newRecords, { onConflict: 'lead_id,verifiable_id', ignoreDuplicates: true })
  }

  return NextResponse.json({
    advanced: true,
    from_stage: { id: currentStage.id, name: currentStage.name },
    to_stage: { id: nextStage.id, name: nextStage.name },
    fulfilled_count: fulfilledCount,
    required_count: requiredCount,
  })
}
