import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

const DEFAULT_STAGES = [
  { name: 'Por Contactar', color: '#6B7280', position: 0, is_default: true },
  { name: 'Contactado',    color: '#3B82F6', position: 1, is_default: true },
  { name: 'Oportunidad',   color: '#F59E0B', position: 2, is_default: true },
  { name: 'Venta',         color: '#10B981', position: 3, is_default: true },
  { name: 'Cerrado',       color: '#6366F1', position: 4, is_default: true },
]

// Default verifiables per stage name
const DEFAULT_VERIFIABLES: Record<string, Array<{ name: string; label: string; score_value: number; auto_detect_type: string; is_required: boolean }>> = {
  'Por Contactar': [
    { name: 'intento_contacto', label: 'Se intentó contacto', score_value: 5, auto_detect_type: 'custom_workflow', is_required: false },
    { name: 'contacto_logrado', label: 'Se logró contacto', score_value: 10, auto_detect_type: 'lead_replied', is_required: true },
  ],
  'Contactado': [
    { name: 'mostro_interes', label: 'Mostró interés', score_value: 15, auto_detect_type: 'lead_replied_positive', is_required: true },
    { name: 'solicito_info', label: 'Solicitó información', score_value: 20, auto_detect_type: 'requested_info', is_required: false },
  ],
  'Oportunidad': [
    { name: 'propuesta_enviada', label: 'Se envió propuesta', score_value: 25, auto_detect_type: 'proposal_sent', is_required: true },
    { name: 'reunion_agendada', label: 'Se agendó reunión', score_value: 30, auto_detect_type: 'meeting_scheduled', is_required: false },
  ],
  'Venta': [
    { name: 'negociacion_activa', label: 'Negociación activa', score_value: 20, auto_detect_type: 'manual', is_required: true },
    { name: 'acuerdo_alcanzado', label: 'Acuerdo alcanzado', score_value: 30, auto_detect_type: 'manual', is_required: true },
  ],
}

export async function GET(req: NextRequest) {
  const supabase = supabaseAdmin
  const { searchParams } = new URL(req.url)
  const client_id = searchParams.get('client_id')
  if (!client_id) return NextResponse.json({ error: 'client_id required' }, { status: 400 })

  let { data, error } = await supabase
    .from('sales_crm_stages')
    .select('*, verifiables:sales_stage_verifiables(id, name, label, score_value, is_required, auto_detect_type, position)')
    .eq('client_id', client_id)
    .order('position')

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Seed default stages + verifiables if none exist
  if (!data || data.length === 0) {
    const { data: seeded, error: seedError } = await supabase
      .from('sales_crm_stages')
      .insert(DEFAULT_STAGES.map(s => ({ ...s, client_id })))
      .select()
    if (seedError) return NextResponse.json({ error: seedError.message }, { status: 500 })

    // Seed verifiables for each stage
    if (seeded) {
      const verifiablesToInsert: any[] = []
      for (const stage of seeded) {
        const defaults = DEFAULT_VERIFIABLES[stage.name]
        if (defaults) {
          defaults.forEach((v, i) => {
            verifiablesToInsert.push({
              stage_id: stage.id,
              client_id,
              name: v.name,
              label: v.label,
              score_value: v.score_value,
              auto_detect_type: v.auto_detect_type,
              is_required: v.is_required,
              position: i,
            })
          })
        }
      }
      if (verifiablesToInsert.length > 0) {
        await supabase.from('sales_stage_verifiables').insert(verifiablesToInsert)
      }
    }

    // Re-fetch with verifiables included
    const { data: refetched } = await supabase
      .from('sales_crm_stages')
      .select('*, verifiables:sales_stage_verifiables(id, name, label, score_value, is_required, auto_detect_type, position)')
      .eq('client_id', client_id)
      .order('position')

    data = refetched
  }

  return NextResponse.json({ stages: data })
}

export async function POST(req: NextRequest) {
  const supabase = supabaseAdmin
  const body = await req.json()
  const { client_id, name, color = '#6B7280', position } = body
  if (!client_id || !name) return NextResponse.json({ error: 'client_id and name required' }, { status: 400 })

  const { data, error } = await supabase
    .from('sales_crm_stages')
    .insert({ client_id, name, color, position: position ?? 99 })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ stage: data }, { status: 201 })
}
