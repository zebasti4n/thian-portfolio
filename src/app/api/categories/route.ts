export const runtime = 'nodejs'

import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

type ReasonRow = {
  id: string
  category: string
  subcategory: string
  active: boolean
}

type PriorityRow = {
  id: number | string
  name: string
  color: string | null
  sla_hours: number | null
}

type ReasonPriorityRow = {
  reason_id: string
  priority_id: number | string
  active: boolean
}

type AssignmentRow = {
  category: string
  subcategory: string
  agent_id: string
}

type ComponentRow = {
  id: string
  name: string
  category: string
  subcategory: string
}

function norm(v: any) {
  return String(v ?? '').trim()
}

function normLower(v: any) {
  return norm(v).toLowerCase()
}

async function safeSelect<T>(query: any): Promise<T[]> {
  const { data, error } = await query
  if (error) throw error
  return (data || []) as T[]
}

async function safeMaybeSingle<T>(query: any): Promise<T | null> {
  const { data, error } = await query
  if (error) throw error
  return (data ?? null) as T | null
}

export async function GET() {
  try {
    if (!supabaseAdmin) {
      return NextResponse.json(
        { success: false, error: 'Supabase admin no inicializado (env vars).' },
        { status: 500 }
      )
    }

    const reasons = await safeSelect<ReasonRow>(
      supabaseAdmin
        .from('ticket_reasons')
        .select('id, category, subcategory, active')
        .eq('active', true)
    )

    const priorities = await safeSelect<PriorityRow>(
      supabaseAdmin.from('ticket_priorities').select('id, name, color, sla_hours')
    )

    const reasonPriorities = await safeSelect<ReasonPriorityRow>(
      supabaseAdmin
        .from('ticket_reason_priorities')
        .select('reason_id, priority_id, active')
    )

    const assignments = await safeSelect<AssignmentRow>(
      supabaseAdmin
        .from('agent_assignments')
        .select('category, subcategory, agent_id')
    )

    const components = await safeSelect<ComponentRow>(
      supabaseAdmin
        .from('service_components')
        .select('id, name, category, subcategory')
        .eq('active', true)
    )

    const prioritiesById = new Map(priorities.map((p) => [String(p.id), p]))

    const relsByReason = new Map<string, ReasonPriorityRow[]>()
    for (const rp of reasonPriorities) {
      const key = String(rp.reason_id)
      if (!relsByReason.has(key)) relsByReason.set(key, [])
      relsByReason.get(key)!.push(rp)
    }

    const assignmentsByCatSub = new Map<string, string[]>()
    for (const a of assignments) {
      const key = `${normLower(a.category)}__${normLower(a.subcategory)}`
      if (!assignmentsByCatSub.has(key)) assignmentsByCatSub.set(key, [])
      assignmentsByCatSub.get(key)!.push(a.agent_id)
    }

    const componentsByCatSub = new Map<string, string[]>()
    for (const c of components) {
      const key = `${normLower(c.category)}__${normLower(c.subcategory)}`
      if (!componentsByCatSub.has(key)) componentsByCatSub.set(key, [])
      componentsByCatSub.get(key)!.push(c.id)
    }

    const result = reasons.map((r) => {
      const rels = relsByReason.get(String(r.id)) || []

      const activePriorities = rels
        .filter((rp) => rp.active)
        .map((rp) => {
          const pr = prioritiesById.get(String(rp.priority_id))
          return pr ? { id: pr.id, name: pr.name, color: pr.color } : null
        })
        .filter(Boolean) as { id: any; name: string; color: any }[]

      const allPriorities = priorities.map((p) => ({
        id: p.id,
        name: p.name,
        color: p.color,
        sla_hours: p.sla_hours,
        active: rels.some(
          (rp) => String(rp.priority_id) === String(p.id) && rp.active
        ),
      }))

      const aKey = `${normLower(r.category)}__${normLower(r.subcategory)}`
      const agentIds = assignmentsByCatSub.get(aKey) || []
      const componentIds = componentsByCatSub.get(aKey) || []

      return {
        id: r.id,
        category: r.category,
        subcategory: r.subcategory,
        active_priorities: activePriorities,
        all_priorities: allPriorities,
        agent_ids: agentIds,
        component_ids: componentIds,
      }
    })

    return NextResponse.json(
      { success: true, data: result, priorities, components },
      { status: 200 }
    )
  } catch (err: any) {
    console.error('Error en GET /api/categories:', err)
    return NextResponse.json(
      { success: false, error: err.message },
      { status: 500 }
    )
  }
}

async function updateLinkedComponents(category: string, subcategory: string, componentIds: string[]) {
  // First, clear old links if we want a precise "admin" experience
  // but wait, multiple ticket reasons could point to the same components (rarely)
  // Usually, we just want to update the components in the list to have the target category/subcategory
  if (componentIds.length === 0) return

  const { error } = await supabaseAdmin
    .from('service_components')
    .update({ category, subcategory })
    .in('id', componentIds)

  if (error) throw error
}

export async function POST(request: Request) {
  try {
    if (!supabaseAdmin) {
      return NextResponse.json(
        { success: false, error: 'Supabase admin no inicializado (env vars).' },
        { status: 500 }
      )
    }

    const body = await request.json()
    const category = norm(body?.category)
    const subcategory = norm(body?.subcategory)
    const agent_ids: string[] = Array.isArray(body?.agent_ids) ? body.agent_ids : []
    const component_ids: string[] = Array.isArray(body?.component_ids) ? body.component_ids : []
    const active_priorities: (number | string)[] = Array.isArray(body?.active_priorities)
      ? body.active_priorities
      : []

    if (!category || !subcategory) {
      return NextResponse.json(
        { success: false, error: 'Categoría y subcategoría son requeridas.' },
        { status: 400 }
      )
    }

    const existing = await safeMaybeSingle<{ id: string }>(
      supabaseAdmin
        .from('ticket_reasons')
        .select('id')
        .ilike('category', category)
        .ilike('subcategory', subcategory)
        .maybeSingle()
    )

    let reasonId = existing?.id
    if (!reasonId) {
      const { data: newReason, error: insertError } = await supabaseAdmin
        .from('ticket_reasons')
        .insert([{ category, subcategory, active: true }])
        .select('id')
        .single()
      if (insertError) throw insertError
      reasonId = newReason.id
    }

    // Priorities
    const { error: delRelErr } = await supabaseAdmin
      .from('ticket_reason_priorities')
      .delete()
      .eq('reason_id', reasonId)

    if (delRelErr) throw delRelErr

    if (active_priorities.length > 0) {
      const inserts = active_priorities.map((pid) => ({
        reason_id: reasonId!,
        priority_id: pid,
        active: true,
      }))
      const { error: insRelErr } = await supabaseAdmin.from('ticket_reason_priorities').insert(inserts)
      if (insRelErr) throw insRelErr
    }

    // Agents
    const { error: delAssignErr } = await supabaseAdmin
      .from('agent_assignments')
      .delete()
      .ilike('category', category)
      .ilike('subcategory', subcategory)

    if (delAssignErr) throw delAssignErr

    if (agent_ids.length > 0) {
      const inserts = agent_ids.map((agent_id) => ({ category, subcategory, agent_id }))
      const { error: insAssignErr } = await supabaseAdmin.from('agent_assignments').insert(inserts)
      if (insAssignErr) throw insAssignErr
    }

    // Components (The "Administrarlos" part)
    await updateLinkedComponents(category, subcategory, component_ids)

    return NextResponse.json({
      success: true,
      message: 'Categoría creada correctamente.',
      reasonId,
    })
  } catch (err: any) {
    console.error('Error en POST /api/categories:', err)
    return NextResponse.json(
      { success: false, error: err.message },
      { status: 500 }
    )
  }
}

export async function PUT(request: Request) {
  try {
    if (!supabaseAdmin) {
      return NextResponse.json(
        { success: false, error: 'Supabase admin no inicializado (env vars).' },
        { status: 500 }
      )
    }

    const body = await request.json()

    const id = norm(body?.id)
    const category = norm(body?.category)
    const subcategory = norm(body?.subcategory)
    const agent_ids: string[] = Array.isArray(body?.agent_ids) ? body.agent_ids : []
    const component_ids: string[] = Array.isArray(body?.component_ids) ? body.component_ids : []
    const active_priorities: (number | string)[] = Array.isArray(body?.active_priorities)
      ? body.active_priorities
      : []

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'ID requerido' },
        { status: 400 }
      )
    }

    if (!category || !subcategory) {
      return NextResponse.json(
        { success: false, error: 'Categoría y subcategoría son requeridas.' },
        { status: 400 }
      )
    }

    const oldReason = await safeMaybeSingle<{ id: string; category: string; subcategory: string }>(
      supabaseAdmin
        .from('ticket_reasons')
        .select('id, category, subcategory')
        .eq('id', id)
        .maybeSingle()
    )

    const oldCat = norm(oldReason?.category)
    const oldSub = norm(oldReason?.subcategory)

    const { error: upErr } = await supabaseAdmin
      .from('ticket_reasons')
      .update({ category, subcategory })
      .eq('id', id)

    if (upErr) throw upErr

    // Priorities
    const { error: delRelErr } = await supabaseAdmin
      .from('ticket_reason_priorities')
      .delete()
      .eq('reason_id', id)

    if (delRelErr) throw delRelErr

    if (active_priorities.length > 0) {
      const inserts = active_priorities.map((pid) => ({
        reason_id: id,
        priority_id: pid,
        active: true,
      }))
      const { error: insRelErr } = await supabaseAdmin.from('ticket_reason_priorities').insert(inserts)
      if (insRelErr) throw insRelErr
    }

    // Agents sync (cleanup old cat/sub, then apply new)
    if (oldCat && oldSub) {
      await supabaseAdmin.from('agent_assignments').delete().ilike('category', oldCat).ilike('subcategory', oldSub)
    }
    await supabaseAdmin.from('agent_assignments').delete().ilike('category', category).ilike('subcategory', subcategory)

    if (agent_ids.length > 0) {
      const inserts = agent_ids.map((agent_id) => ({ category, subcategory, agent_id }))
      const { error: insAssignErr } = await supabaseAdmin.from('agent_assignments').insert(inserts)
      if (insAssignErr) throw insAssignErr
    }

    // Components sync
    await updateLinkedComponents(category, subcategory, component_ids)

    return NextResponse.json({
      success: true,
      message: 'Categoría actualizada correctamente.',
      id,
    })
  } catch (err: any) {
    console.error('Error en PUT /api/categories:', err)
    return NextResponse.json(
      { success: false, error: err.message },
      { status: 500 }
    )
  }
}
