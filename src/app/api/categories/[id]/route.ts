import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params
    const parsedId = parseInt(id)
    if (!parsedId) {
      return NextResponse.json({ success: false, error: 'ID inválido' }, { status: 400 })
    }

    const body = await request.json()
    const { category, subcategory, agent_ids, active_priorities } = body

    const { error: updateError } = await supabaseAdmin
      .from('ticket_reasons')
      .update({ category, subcategory })
      .eq('id', parsedId)
    if (updateError) throw updateError

    if (Array.isArray(active_priorities)) {
      await supabaseAdmin.from('ticket_reason_priorities').delete().eq('reason_id', parsedId)
      const inserts = active_priorities.map((pid: number) => ({
        reason_id: parsedId,
        priority_id: pid,
        active: true,
      }))
      const { error: insertError } = await supabaseAdmin
        .from('ticket_reason_priorities')
        .insert(inserts)
      if (insertError) throw insertError
    }

    if (category && subcategory) {
      await supabaseAdmin
        .from('agent_assignments')
        .delete()
        .eq('category', category)
        .eq('subcategory', subcategory)

      if (agent_ids?.length > 0) {
        const inserts = agent_ids.map((agent_id: string) => ({
          category,
          subcategory,
          agent_id,
        }))
        const { error: agentError } = await supabaseAdmin
          .from('agent_assignments')
          .insert(inserts)
        if (agentError) throw agentError
      }
    }

    return NextResponse.json({ success: true, message: 'Categoría actualizada correctamente.' })
  } catch (err: any) {
    console.error('Error en PUT /api/categories/[id]:', err)
    return NextResponse.json({ success: false, error: err.message }, { status: 500 })
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params
    const parsedId = parseInt(id)
    if (!parsedId) {
      return NextResponse.json({ success: false, error: 'ID inválido' }, { status: 400 })
    }

    await supabaseAdmin.from('ticket_reason_priorities').delete().eq('reason_id', parsedId)
    await supabaseAdmin.from('agent_assignments').delete().eq('category', parsedId)

    const { error } = await supabaseAdmin.from('ticket_reasons').delete().eq('id', parsedId)
    if (error) throw error

    return NextResponse.json({ success: true, message: 'Categoría eliminada correctamente.' })
  } catch (err: any) {
    console.error('Error en DELETE /api/categories/[id]:', err)
    return NextResponse.json({ success: false, error: err.message }, { status: 500 })
  }
}
