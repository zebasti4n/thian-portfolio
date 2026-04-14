import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { data, error } = await supabaseAdmin
    .from('sales_leads')
    .select(`
      *,
      stage:sales_crm_stages(id, name, color, position, is_closed),
      assigned_agent:users!sales_leads_assigned_agent_id_fkey(id, name, email),
      tags:sales_lead_tags(tag:sales_tags(id, name, color)),
      pipeline:sales_pipelines(id, name),
      lost_reason:sales_lost_reasons(id, name)
    `)
    .eq('id', id)
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 404 })

  // Flatten tags
  if (data?.tags) {
    data.tags = data.tags.map((lt: any) => lt.tag).filter(Boolean)
  }

  return NextResponse.json({ lead: data })
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const body = await req.json()

  // Get current lead state for activity logging
  const { data: currentLead } = await supabaseAdmin
    .from('sales_leads')
    .select('*, stage:sales_crm_stages(id, name)')
    .eq('id', id)
    .single()

  // Filter allowed fields for update
  const allowedFields = [
    'first_name', 'last_name', 'email', 'phone', 'company_name',
    'country', 'city', 'address', 'postal_code', 'language',
    'source_channel', 'score', 'score_reason', 'priority',
    'assigned_agent_id', 'ai_active', 'stage_id', 'pipeline_id',
    'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
    'is_archived',
  ]
  const updateData: Record<string, any> = {}
  for (const key of allowedFields) {
    if (body[key] !== undefined) updateData[key] = body[key]
  }

  const { data, error } = await supabaseAdmin
    .from('sales_leads')
    .update(updateData)
    .eq('id', id)
    .select(`
      *,
      stage:sales_crm_stages(id, name, color, position, is_closed),
      assigned_agent:users!sales_leads_assigned_agent_id_fkey(id, name, email)
    `)
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Activity logging for important changes
  if (currentLead) {
    const activities: any[] = []

    // Stage change
    if (body.stage_id && body.stage_id !== currentLead.stage_id) {
      activities.push({
        lead_id: id,
        client_id: currentLead.client_id,
        event_type: 'stage_changed',
        title: `Etapa cambiada: ${currentLead.stage?.name || '—'} → ${data.stage?.name || '—'}`,
        metadata: {
          previous_stage_id: currentLead.stage_id,
          previous_stage_name: currentLead.stage?.name,
          new_stage_id: body.stage_id,
          new_stage_name: data.stage?.name,
        },
        actor_type: body.actor_type || 'agent',
        actor_id: body.actor_id || null,
      })
    }

    // Agent assignment change
    if (body.assigned_agent_id && body.assigned_agent_id !== currentLead.assigned_agent_id) {
      activities.push({
        lead_id: id,
        client_id: currentLead.client_id,
        event_type: 'assigned',
        title: `Agente asignado: ${data.assigned_agent?.name || 'Desconocido'}`,
        metadata: {
          previous_agent_id: currentLead.assigned_agent_id,
          new_agent_id: body.assigned_agent_id,
          agent_name: data.assigned_agent?.name,
        },
        actor_type: body.actor_type || 'agent',
        actor_id: body.actor_id || null,
      })
    }

    // Score change
    if (body.score !== undefined && body.score !== currentLead.score) {
      activities.push({
        lead_id: id,
        client_id: currentLead.client_id,
        event_type: 'score_changed',
        title: `Score actualizado: ${currentLead.score} → ${body.score}`,
        metadata: { previous_score: currentLead.score, new_score: body.score, reason: body.score_reason },
        actor_type: body.actor_type || 'ai',
      })
    }

    if (activities.length > 0) {
      await supabaseAdmin.from('sales_lead_activity_log').insert(activities)
    }
  }

  return NextResponse.json({ lead: data })
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  // Soft delete - archive instead of hard delete
  const { error } = await supabaseAdmin
    .from('sales_leads')
    .update({ is_archived: true })
    .eq('id', id)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}
