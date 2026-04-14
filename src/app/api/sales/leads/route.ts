import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

export async function GET(req: NextRequest) {
  const supabase = supabaseAdmin
  const { searchParams } = new URL(req.url)
  const client_id = searchParams.get('client_id')

  // Standard filters
  const stage_id    = searchParams.get('stage_id')
  const channel     = searchParams.get('channel')
  const pipeline_id = searchParams.get('pipeline_id')
  const limit       = Number(searchParams.get('limit') || 100)
  const offset      = Number(searchParams.get('offset') || 0)

  // Advanced filters (Fase 2)
  const outcome     = searchParams.get('outcome') // 'won' | 'lost' | 'active' (no outcome)
  const agent_id    = searchParams.get('agent_id')
  const priority    = searchParams.get('priority')
  const search      = searchParams.get('search') // name/company search
  const company     = searchParams.get('company')
  const tag_ids     = searchParams.get('tag_ids') // comma-separated
  const source      = searchParams.get('source') // utm_source or source_channel
  const date_from   = searchParams.get('date_from')
  const date_to     = searchParams.get('date_to')
  const exclude_closed = searchParams.get('exclude_closed') // '1' to exclude won/lost (for board)

  if (!client_id) return NextResponse.json({ error: 'client_id required' }, { status: 400 })

  let query = supabase
    .from('sales_leads')
    .select(`
      *,
      stage:sales_crm_stages(id, name, color, position, is_closed),
      assigned_agent:users!sales_leads_assigned_agent_id_fkey(id, name, email),
      tags:sales_lead_tags(tag:sales_tags(id, name, color)),
      pipeline:sales_pipelines(id, name)
    `, { count: 'exact' })
    .eq('client_id', client_id)
    .eq('is_archived', false)
    .order('updated_at', { ascending: false })
    .range(offset, offset + limit - 1)

  // Stage filter
  if (stage_id) query = query.eq('stage_id', stage_id)
  
  // Channel/source filter
  if (channel) query = query.eq('source_channel', channel)
  if (source) {
    query = query.or(`source_channel.eq.${source},utm_source.ilike.%${source}%`)
  }

  // Pipeline filter
  if (pipeline_id) query = query.eq('pipeline_id', pipeline_id)

  // Outcome filter
  if (outcome === 'won') query = query.eq('outcome', 'won')
  else if (outcome === 'lost') query = query.eq('outcome', 'lost')
  else if (outcome === 'active') query = query.is('outcome', null)

  // Exclude closed (for board view)
  if (exclude_closed === '1') query = query.is('outcome', null)

  // Agent filter
  if (agent_id) query = query.eq('assigned_agent_id', agent_id)

  // Priority filter
  if (priority) query = query.eq('priority', priority)

  // Company name filter
  if (company) query = query.ilike('company_name', `%${company}%`)

  // Name search
  if (search) {
    query = query.or(`first_name.ilike.%${search}%,last_name.ilike.%${search}%,email.ilike.%${search}%,company_name.ilike.%${search}%`)
  }

  // Date range
  if (date_from) query = query.gte('created_at', date_from)
  if (date_to) query = query.lte('created_at', date_to)

  const { data, error, count } = await query

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // If tag filter active, filter in app (Supabase doesn't support filtering via nested many-to-many easily)
  let leads = data || []
  if (tag_ids) {
    const filterTagIds = tag_ids.split(',').map(t => t.trim())
    leads = leads.filter(lead => {
      const leadTagIds = (lead.tags || []).map((lt: any) => lt.tag?.id).filter(Boolean)
      return filterTagIds.some(tid => leadTagIds.includes(tid))
    })
  }

  return NextResponse.json({ leads, total: count || leads.length })
}

export async function POST(req: NextRequest) {
  const supabase = supabaseAdmin
  const body = await req.json()
  const { 
    client_id, stage_id, pipeline_id,
    first_name, last_name, email, phone, company_name,
    source_channel = 'manual', priority = 'medium',
    utm_source, utm_medium, utm_campaign, utm_term, utm_content,
    ...rest 
  } = body

  if (!client_id) return NextResponse.json({ error: 'client_id required' }, { status: 400 })

  // If no stage_id provided, get the first stage ("Por Contactar") from the pipeline
  let resolvedStageId = stage_id
  if (!resolvedStageId) {
    const stageQuery = supabase
      .from('sales_crm_stages')
      .select('id')
      .eq('client_id', client_id)
      .order('position', { ascending: true })
      .limit(1)
    
    if (pipeline_id) {
      stageQuery.eq('pipeline_id', pipeline_id)
    }
    
    const { data: firstStage } = await stageQuery.single()
    resolvedStageId = firstStage?.id || null
  }

  const { data, error } = await supabase
    .from('sales_leads')
    .insert({ 
      client_id, stage_id: resolvedStageId, pipeline_id,
      first_name, last_name, email, phone, company_name,
      source_channel, priority,
      utm_source, utm_medium, utm_campaign, utm_term, utm_content,
      ...rest 
    })
    .select(`
      *,
      stage:sales_crm_stages(id, name, color),
      assigned_agent:users!sales_leads_assigned_agent_id_fkey(id, name, email)
    `)
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Activity log: lead created
  await supabase.from('sales_lead_activity_log').insert({
    lead_id: data.id,
    client_id,
    event_type: 'created',
    title: `Lead creado: ${first_name || ''} ${last_name || ''}`.trim(),
    metadata: { source_channel, pipeline_id },
    actor_type: source_channel === 'manual' ? 'agent' : 'system',
  })

  return NextResponse.json({ lead: data }, { status: 201 })
}
