import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const client_id = searchParams.get('client_id')
  const lead_id = searchParams.get('lead_id')
  const assigned_to = searchParams.get('assigned_to')
  const status = searchParams.get('status')
  const due_filter = searchParams.get('due') // 'overdue' | 'today' | 'upcoming'

  if (!client_id) return NextResponse.json({ error: 'client_id required' }, { status: 400 })

  let query = supabaseAdmin
    .from('sales_tasks')
    .select(`
      *,
      lead:sales_leads(id, first_name, last_name, company_name),
      assignee:users!sales_tasks_assigned_to_fkey(id, name, email)
    `)
    .eq('client_id', client_id)
    .order('due_date', { ascending: true })

  if (lead_id) query = query.eq('lead_id', lead_id)
  if (assigned_to) query = query.eq('assigned_to', assigned_to)
  if (status) query = query.eq('status', status)

  // Date filters
  const now = new Date()
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString()
  const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).toISOString()

  if (due_filter === 'overdue') {
    query = query.lt('due_date', todayStart).eq('status', 'pending')
  } else if (due_filter === 'today') {
    query = query.gte('due_date', todayStart).lt('due_date', todayEnd)
  } else if (due_filter === 'upcoming') {
    query = query.gte('due_date', todayEnd)
  }

  const { data, error } = await query
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ tasks: data })
}

export async function POST(req: NextRequest) {
  const body = await req.json()
  const { client_id, lead_id, assigned_to, created_by, title, description, due_date, task_type, priority } = body
  if (!client_id || !title) return NextResponse.json({ error: 'client_id and title required' }, { status: 400 })

  const { data, error } = await supabaseAdmin
    .from('sales_tasks')
    .insert({
      client_id, lead_id, assigned_to, created_by,
      title, description, due_date, priority,
      task_type: task_type || 'manual',
    })
    .select(`
      *,
      lead:sales_leads(id, first_name, last_name, company_name),
      assignee:users!sales_tasks_assigned_to_fkey(id, name, email)
    `)
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Log activity
  if (lead_id) {
    await supabaseAdmin.from('sales_lead_activity_log').insert({
      lead_id, client_id,
      event_type: 'task_created',
      title: `Tarea creada: ${title}`,
      metadata: { task_id: data.id, due_date },
      actor_type: 'agent',
      actor_id: created_by,
    })
  }

  return NextResponse.json({ task: data }, { status: 201 })
}
