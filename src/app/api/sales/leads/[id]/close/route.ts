import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

// Close a lead (won/lost)
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const body = await req.json()
  const { outcome, outcome_value, outcome_reason_id, actor_id } = body

  if (!outcome || !['won', 'lost'].includes(outcome)) {
    return NextResponse.json({ error: 'outcome must be "won" or "lost"' }, { status: 400 })
  }

  const now = new Date().toISOString()
  const updateData: Record<string, any> = {
    outcome,
    outcome_at: now,
    closed_at: now,
  }

  if (outcome === 'won' && outcome_value !== undefined) {
    updateData.outcome_value = outcome_value
  }
  if (outcome === 'lost' && outcome_reason_id) {
    updateData.outcome_reason_id = outcome_reason_id
  }

  const { data, error } = await supabaseAdmin
    .from('sales_leads')
    .update(updateData)
    .eq('id', id)
    .select('*, stage:sales_crm_stages(id, name)')
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Get reason name if lost
  let reasonName = ''
  if (outcome === 'lost' && outcome_reason_id) {
    const { data: reason } = await supabaseAdmin
      .from('sales_lost_reasons')
      .select('name')
      .eq('id', outcome_reason_id)
      .single()
    reasonName = reason?.name || ''
  }

  // Activity log
  await supabaseAdmin.from('sales_lead_activity_log').insert({
    lead_id: id,
    client_id: data.client_id,
    event_type: 'outcome_set',
    title: outcome === 'won'
      ? `Lead ganado${outcome_value ? ` — $${outcome_value}` : ''}`
      : `Lead perdido${reasonName ? ` — ${reasonName}` : ''}`,
    metadata: {
      outcome,
      outcome_value: outcome_value || null,
      outcome_reason_id: outcome_reason_id || null,
      reason_name: reasonName,
      stage_name: data.stage?.name || null,
    },
    actor_type: 'agent',
    actor_id: actor_id || null,
  })

  return NextResponse.json({ lead: data })
}
