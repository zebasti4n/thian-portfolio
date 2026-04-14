import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const body = await req.json()

  const updateData: Record<string, any> = {}
  if (body.title !== undefined) updateData.title = body.title
  if (body.description !== undefined) updateData.description = body.description
  if (body.due_date !== undefined) updateData.due_date = body.due_date
  if (body.priority !== undefined) updateData.priority = body.priority
  if (body.assigned_to !== undefined) updateData.assigned_to = body.assigned_to

  if (body.status === 'completed') {
    updateData.status = 'completed'
    updateData.completed_at = new Date().toISOString()
  } else if (body.status === 'cancelled') {
    updateData.status = 'cancelled'
  } else if (body.status) {
    updateData.status = body.status
  }

  const { data, error } = await supabaseAdmin
    .from('sales_tasks')
    .update(updateData)
    .eq('id', id)
    .select(`
      *,
      lead:sales_leads(id, first_name, last_name, company_name),
      assignee:users!sales_tasks_assigned_to_fkey(id, name, email)
    `)
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Log activity if completing task
  if (body.status === 'completed' && data.lead_id) {
    await supabaseAdmin.from('sales_lead_activity_log').insert({
      lead_id: data.lead_id,
      client_id: data.client_id,
      event_type: 'task_completed',
      title: `Tarea completada: ${data.title}`,
      metadata: { task_id: data.id },
      actor_type: 'agent',
    })
  }

  return NextResponse.json({ task: data })
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  const { error } = await supabaseAdmin
    .from('sales_tasks')
    .delete()
    .eq('id', id)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}
