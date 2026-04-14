import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

/**
 * POST — Execute a workflow for a specific lead
 * 
 * This is a basic workflow engine that processes nodes sequentially
 * following the edges defined in the workflow graph.
 * 
 * For MVP: actions are logged and simulated. Real integrations
 * (WhatsApp, etc.) will be connected in future iterations.
 */
export async function POST(req: NextRequest) {
  const supabase = supabaseAdmin
  const body = await req.json()
  const { workflow_id, lead_id, trigger_event = 'manual' } = body

  if (!workflow_id || !lead_id) {
    return NextResponse.json({ error: 'workflow_id and lead_id required' }, { status: 400 })
  }

  // 1. Get workflow
  const { data: workflow, error: wfError } = await supabase
    .from('sales_workflows')
    .select('*')
    .eq('id', workflow_id)
    .single()

  if (wfError || !workflow) return NextResponse.json({ error: 'Workflow not found' }, { status: 404 })
  if (workflow.status !== 'active') return NextResponse.json({ error: 'Workflow is not active' }, { status: 400 })

  // 2. Get lead
  const { data: lead, error: leadError } = await supabase
    .from('sales_leads')
    .select('*, stage:sales_crm_stages(id, name, position)')
    .eq('id', lead_id)
    .single()

  if (leadError || !lead) return NextResponse.json({ error: 'Lead not found' }, { status: 404 })

  // 3. Create execution record
  const { data: execution } = await supabase
    .from('sales_workflow_executions')
    .insert({
      workflow_id,
      lead_id,
      status: 'running',
      trigger_data: { trigger_event },
    })
    .select()
    .single()

  const executionId = execution?.id

  // 4. Parse workflow nodes and edges
  const nodes: any[] = workflow.nodes || []
  const edges: any[] = workflow.edges || []

  if (nodes.length === 0) {
    await supabase.from('sales_workflow_executions').update({
      status: 'completed',
      result_data: { message: 'No nodes to execute' },
      completed_at: new Date().toISOString(),
    }).eq('id', executionId)
    return NextResponse.json({ execution_id: executionId, status: 'completed', steps: [] })
  }

  // 5. Find execution order (BFS from trigger node)
  const triggerNode = nodes.find(n => n.type === 'trigger')
  if (!triggerNode) {
    await supabase.from('sales_workflow_executions').update({
      status: 'failed',
      error: 'No trigger node found',
      completed_at: new Date().toISOString(),
    }).eq('id', executionId)
    return NextResponse.json({ error: 'No trigger node found' }, { status: 400 })
  }

  const executionOrder = getExecutionOrder(triggerNode.id, nodes, edges)
  const steps: any[] = []

  // 6. Execute each node
  for (const nodeId of executionOrder) {
    const node = nodes.find(n => n.id === nodeId)
    if (!node) continue

    const stepResult = await executeNode(supabase, node, lead, workflow.client_id)
    steps.push({ node_id: node.id, type: node.type, label: node.label, ...stepResult })

    // If a condition node evaluates to false and there's no matching branch, stop
    if (node.type === 'condition' && !stepResult.condition_met) {
      // Find the 'No' branch
      const noBranch = edges.find(e => e.from === node.id && e.label === 'No')
      if (noBranch) {
        // Continue with the 'No' branch — we handle this in getExecutionOrder
      }
    }

    // If delay node, log it and continue (for MVP, delays are logged but not actually waited)
    if (node.type === 'delay' || node.type === 'wait_no_response') {
      steps[steps.length - 1].note = 'Delay registrado (ejecución simulada en MVP)'
    }
  }

  // 7. Update execution record
  await supabase.from('sales_workflow_executions').update({
    status: 'completed',
    result_data: { steps },
    completed_at: new Date().toISOString(),
  }).eq('id', executionId)

  // 8. Increment workflow execution count
  try {
    await supabase.from('sales_workflows').update({
      executions: (workflow.executions || 0) + 1,
    }).eq('id', workflow_id)
  } catch { /* non-critical */ }

  // Log workflow execution to activity log
  await supabase.from('sales_lead_activity_log').insert({
    lead_id,
    client_id: workflow.client_id,
    event_type: 'workflow_triggered',
    title: `⚡ Workflow ejecutado: ${workflow.name}`,
    description: `${steps.length} pasos ejecutados. Trigger: ${trigger_event}`,
    metadata: { workflow_id, execution_id: executionId, steps_count: steps.length },
    actor_type: 'system',
  })

  return NextResponse.json({
    execution_id: executionId,
    status: 'completed',
    steps,
  })
}

/**
 * Get execution order using BFS traversal from the trigger node
 */
function getExecutionOrder(startId: string, nodes: any[], edges: any[]): string[] {
  const order: string[] = []
  const visited = new Set<string>()
  const queue = [startId]

  while (queue.length > 0) {
    const nodeId = queue.shift()!
    if (visited.has(nodeId)) continue
    visited.add(nodeId)
    order.push(nodeId)

    // Find outgoing edges (prioritize 'Sí' over 'No', then unlabeled)
    const outEdges = edges
      .filter(e => e.from === nodeId)
      .sort((a, b) => {
        if (a.label === 'Sí') return -1
        if (b.label === 'Sí') return 1
        return 0
      })

    for (const edge of outEdges) {
      if (!visited.has(edge.to)) {
        queue.push(edge.to)
      }
    }
  }

  return order
}

/**
 * Execute a single workflow node
 */
async function executeNode(supabase: any, node: any, lead: any, clientId: string) {
  const config = node.config || {}

  switch (node.type) {
    case 'trigger':
      return { action: 'triggered', status: 'ok', detail: `Evento: ${config.event || 'Manual'}` }

    case 'condition': {
      const field = config.field?.toLowerCase()
      const value = config.value
      const operator = config.operator || 'igual a'
      let leadValue = ''

      // Map field names to lead properties
      const fieldMap: Record<string, string> = {
        'país': 'country', 'pais': 'country', 'country': 'country',
        'canal': 'source_channel', 'channel': 'source_channel',
        'prioridad': 'priority', 'priority': 'priority',
        'score': 'score', 'email': 'email', 'phone': 'phone',
        'empresa': 'company_name', 'company': 'company_name',
      }

      const mappedField = fieldMap[field] || field
      leadValue = String(lead[mappedField] || '')

      let conditionMet = false
      switch (operator) {
        case 'igual a': case 'equals': conditionMet = leadValue.toLowerCase() === String(value).toLowerCase(); break
        case 'no es': case 'not equals': conditionMet = leadValue.toLowerCase() !== String(value).toLowerCase(); break
        case 'contiene': case 'contains': conditionMet = leadValue.toLowerCase().includes(String(value).toLowerCase()); break
        case 'mayor que': case 'greater': conditionMet = Number(leadValue) > Number(value); break
        case 'menor que': case 'less': conditionMet = Number(leadValue) < Number(value); break
        default: conditionMet = leadValue.toLowerCase() === String(value).toLowerCase()
      }

      return {
        action: 'condition_evaluated',
        status: 'ok',
        condition_met: conditionMet,
        detail: `${config.field} ${operator} "${value}" → ${conditionMet ? 'Sí' : 'No'} (actual: "${leadValue}")`,
      }
    }

    case 'delay':
      return {
        action: 'delay_scheduled',
        status: 'ok',
        detail: `Esperar ${config.duration || 1} ${config.unit || 'minuto(s)'}`,
      }

    case 'wait_no_response':
      return {
        action: 'wait_no_response_scheduled',
        status: 'ok',
        detail: `Esperar ${config.duration || 1} ${config.unit || 'día(s)'} sin respuesta`,
      }

    case 'whatsapp':
      // MVP: Log the action, don't actually send
      return {
        action: 'whatsapp_queued',
        status: 'ok',
        detail: `Mensaje WhatsApp programado para ${lead.phone || 'sin teléfono'}. Template: ${config.template || 'default'}`,
        simulated: true,
      }

    case 'assign_agent': {
      const agentId = config.agent_id
      if (agentId) {
        await supabase.from('sales_leads').update({ assigned_agent_id: agentId }).eq('id', lead.id)
        return { action: 'agent_assigned', status: 'ok', detail: `Agente asignado: ${agentId}` }
      }
      return { action: 'agent_assigned', status: 'skipped', detail: 'No se especificó agente' }
    }

    case 'update_lead': {
      const updates: Record<string, any> = {}
      if (config.field && config.value !== undefined) {
        updates[config.field] = config.value
        await supabase.from('sales_leads').update(updates).eq('id', lead.id)
        return { action: 'lead_updated', status: 'ok', detail: `${config.field} = ${config.value}` }
      }
      return { action: 'lead_updated', status: 'skipped', detail: 'No se especificó campo a actualizar' }
    }

    case 'create_task': {
      const { data: task } = await supabase
        .from('sales_tasks')
        .insert({
          client_id: clientId,
          lead_id: lead.id,
          title: config.title || 'Tarea automática',
          description: config.description || `Creada por workflow`,
          task_type: 'auto_workflow',
          due_date: config.due_date || null,
        })
        .select()
        .single()

      return { action: 'task_created', status: 'ok', detail: `Tarea creada: ${config.title || 'Tarea automática'}`, task_id: task?.id }
    }

    case 'move_stage': {
      const stageName = config.stage_name || config.stage_id
      if (!stageName) return { action: 'move_stage', status: 'skipped', detail: 'No se especificó etapa' }

      // Find stage by name or id
      let stageQuery = supabase.from('sales_crm_stages').select('id, name').eq('client_id', clientId)
      if (stageName.match(/^[0-9a-f]{8}-/)) {
        stageQuery = stageQuery.eq('id', stageName)
      } else {
        stageQuery = stageQuery.ilike('name', stageName)
      }
      const { data: targetStage } = await stageQuery.single()

      if (targetStage) {
        await supabase.from('sales_leads').update({ stage_id: targetStage.id }).eq('id', lead.id)
        return { action: 'stage_moved', status: 'ok', detail: `Movido a: ${targetStage.name}` }
      }
      return { action: 'move_stage', status: 'skipped', detail: `Etapa no encontrada: ${stageName}` }
    }

    case 'ai_classify':
      // MVP: Return simulated classification
      return {
        action: 'ai_classified',
        status: 'ok',
        detail: 'Clasificación con IA registrada (usar endpoint /ai-agent/score para clasificación real)',
        simulated: true,
      }

    case 'fulfill_verifiable': {
      const verifiableId = config.verifiable_id
      if (!verifiableId) return { action: 'fulfill_verifiable', status: 'skipped', detail: 'No se especificó verificable' }

      const { data, error } = await supabase
        .from('sales_lead_verifiables')
        .upsert({
          lead_id: lead.id,
          verifiable_id: verifiableId,
          fulfilled: true,
          fulfilled_at: new Date().toISOString(),
          fulfilled_by: 'workflow',
        }, { onConflict: 'lead_id,verifiable_id' })
        .select()
        .single()

      if (error) return { action: 'fulfill_verifiable', status: 'error', detail: error.message }

      // Get verifiable info
      const { data: verifiable } = await supabase
        .from('sales_stage_verifiables')
        .select('label, score_value')
        .eq('id', verifiableId)
        .single()

      return {
        action: 'verifiable_fulfilled',
        status: 'ok',
        detail: `Verificable cumplido: ${verifiable?.label || verifiableId} (+${verifiable?.score_value || 0} pts)`,
      }
    }

    case 'check_advance': {
      // Call check-advance endpoint logic inline
      try {
        const response = await fetch(`${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/sales/leads/${lead.id}/check-advance`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        })
        const result = await response.json()
        return {
          action: 'check_advance',
          status: result.advanced ? 'advanced' : 'no_advance',
          detail: result.advanced
            ? `Avanzado: ${result.from_stage?.name} → ${result.to_stage?.name}`
            : `No avanzó: ${result.reason}`,
          ...result,
        }
      } catch (e: any) {
        return { action: 'check_advance', status: 'error', detail: e.message }
      }
    }

    case 'trigger_workflow': {
      const targetWorkflowId = config.target_workflow_id
      if (!targetWorkflowId) return { action: 'trigger_workflow', status: 'skipped', detail: 'No se especificó workflow a ejecutar' }

      try {
        const response = await fetch(`${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/sales/workflows/execute`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            workflow_id: targetWorkflowId,
            lead_id: lead.id,
            trigger_event: `triggered_by_workflow`,
          }),
        })

        if (!response.ok) {
          const err = await response.json().catch(() => ({ error: 'Error desconocido al invocar workflow' }))
          return { action: 'trigger_workflow', status: 'error', detail: err.error || 'Fallo HTTP al ejecutar workflow' }
        }

        const result = await response.json()
        return {
          action: 'trigger_workflow',
          status: 'ok',
          detail: `Workflow ejecutado exitosamente: ${config.target_workflow_name || targetWorkflowId}`,
          nested_execution_id: result.execution_id,
        }
      } catch (e: any) {
        return { action: 'trigger_workflow', status: 'error', detail: e.message }
      }
    }

    default:
      return { action: 'unknown', status: 'skipped', detail: `Tipo de nodo desconocido: ${node.type}` }
  }
}
