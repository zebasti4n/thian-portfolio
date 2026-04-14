import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

export async function GET(req: NextRequest) {
  const supabase = supabaseAdmin
  const { searchParams } = new URL(req.url)
  const client_id = searchParams.get('client_id')
  const month = Number(searchParams.get('month') || new Date().getMonth() + 1)
  const year  = Number(searchParams.get('year')  || new Date().getFullYear())
  const pipeline_id = searchParams.get('pipeline_id')
  const agent_id = searchParams.get('agent_id')

  if (!client_id) return NextResponse.json({ error: 'client_id required' }, { status: 400 })

  const startDate = new Date(year, month - 1, 1).toISOString()
  const endDate   = new Date(year, month, 1).toISOString()
  const prevStart = new Date(year, month - 2, 1).toISOString()
  const prevEnd   = startDate

  try {
    // Current month leads
    let currentQuery = supabase
      .from('sales_leads')
      .select('id, created_at, stage_id, score, outcome, outcome_value, source_channel, assigned_agent_id')
      .eq('client_id', client_id)
      .gte('created_at', startDate)
      .lt('created_at', endDate)

    if (pipeline_id) currentQuery = currentQuery.eq('pipeline_id', pipeline_id)
    if (agent_id) currentQuery = currentQuery.eq('assigned_agent_id', agent_id)

    const { data: currentLeads } = await currentQuery

    // Previous month leads (for delta)
    let prevQuery = supabase
      .from('sales_leads')
      .select('id, created_at')
      .eq('client_id', client_id)
      .gte('created_at', prevStart)
      .lt('created_at', prevEnd)

    if (pipeline_id) prevQuery = prevQuery.eq('pipeline_id', pipeline_id)
    if (agent_id) prevQuery = prevQuery.eq('assigned_agent_id', agent_id)

    const { data: prevLeads } = await prevQuery

    const curr = currentLeads || []
    const prev = prevLeads || []

    // Stage counts
    const { data: stages } = await supabase
      .from('sales_crm_stages')
      .select('id, name')
      .eq('client_id', client_id)
      .order('position')

    const stageMap = new Map((stages || []).map(s => [s.id, s.name]))

    const qualified = curr.filter(l => {
      const name = stageMap.get(l.stage_id)?.toLowerCase() || ''
      return name.includes('calificad') || name.includes('oportunidad') || name.includes('venta') || l.score >= 60
    })
    const opportunities = curr.filter(l => {
      const name = stageMap.get(l.stage_id)?.toLowerCase() || ''
      return name.includes('oportunidad') || name.includes('venta')
    })

    // Won/Lost metrics
    const won = curr.filter(l => l.outcome === 'won')
    const lost = curr.filter(l => l.outcome === 'lost')
    const totalSalesValue = won.reduce((sum, l) => sum + (l.outcome_value || 0), 0)
    const avgDealValue = won.length > 0 ? totalSalesValue / won.length : 0
    const closeRate = (won.length + lost.length) > 0 ? Math.round((won.length / (won.length + lost.length)) * 100) : 0

    // Source breakdown
    const sourceMap = new Map<string, number>()
    curr.forEach(l => {
      const src = l.source_channel || 'unknown'
      sourceMap.set(src, (sourceMap.get(src) || 0) + 1)
    })
    const sources = Array.from(sourceMap.entries()).map(([channel, count]) => ({ channel, count })).sort((a, b) => b.count - a.count)

    const delta = (c: number, p: number) => p === 0 ? 0 : ((c - p) / p) * 100

    const kpis = [
      {
        label: 'Visitantes + Alcance', value: 0,
        conversion: curr.length > 0 ? 2 : 0, delta: 0, deltaLabel: '0',
        color: 'text-gray-800', bgColor: '',
        tooltip: 'Web: 0 visitantes | Redes: 0 alcance'
      },
      {
        label: 'Leads', value: curr.length,
        conversion: qualified.length > 0 && curr.length > 0 ? Math.round((qualified.length / curr.length) * 100) : 0,
        delta: delta(curr.length, prev.length),
        deltaLabel: curr.length - prev.length > 0 ? `+${curr.length - prev.length}` : `${curr.length - prev.length}`,
        color: 'text-sky-600', bgColor: 'bg-sky-50 border-sky-200',
      },
      {
        label: 'Leads Calificados', value: qualified.length,
        conversion: opportunities.length > 0 && qualified.length > 0 ? Math.round((opportunities.length / qualified.length) * 100) : 0,
        delta: 0, deltaLabel: '0',
        color: 'text-purple-600', bgColor: '',
      },
      {
        label: 'Oportunidades', value: opportunities.length,
        conversion: won.length > 0 && opportunities.length > 0 ? Math.round((won.length / opportunities.length) * 100) : 0,
        delta: 0, deltaLabel: '0',
        color: 'text-orange-600', bgColor: '',
      },
      {
        label: 'Ventas', value: won.length || '—',
        conversion: null, delta: 0, deltaLabel: '0',
        color: 'text-green-600', bgColor: '',
        salesValue: totalSalesValue,
      },
    ]

    // Build daily chart data
    const daysInMonth = new Date(year, month, 0).getDate()
    const dayMap = new Map<string, { leads: number; prev_leads: number; won: number; lost: number }>()
    for (let d = 1; d <= daysInMonth; d++) {
      dayMap.set(String(d).padStart(2, '0'), { leads: 0, prev_leads: 0, won: 0, lost: 0 })
    }

    curr.forEach(l => {
      const day = String(new Date(l.created_at).getDate()).padStart(2, '0')
      const entry = dayMap.get(day)
      if (entry) {
        entry.leads++
        if (l.outcome === 'won') entry.won++
        if (l.outcome === 'lost') entry.lost++
      }
    })

    ;(prevLeads || []).forEach((l: any) => {
      const prevDay = String(new Date(l.created_at).getDate()).padStart(2, '0')
      const entry = dayMap.get(prevDay)
      if (entry) entry.prev_leads++
    })

    // Cumulative
    let cumulativeLeads = 0
    let cumulativePrev  = 0
    let cumulativeWon   = 0
    let cumulativeLost  = 0
    const chart = Array.from(dayMap.entries()).map(([day, val]) => {
      cumulativeLeads += val.leads
      cumulativePrev  += val.prev_leads
      cumulativeWon   += val.won
      cumulativeLost  += val.lost
      return {
        day,
        leads: cumulativeLeads,
        leads_calificados: 0,
        oportunidades: 0,
        ventas: cumulativeWon,
        prev_leads: cumulativePrev,
        won: cumulativeWon,
        lost: cumulativeLost,
      }
    })

    // Outcome summary
    const outcomeSummary = {
      won: won.length,
      lost: lost.length,
      active: curr.filter(l => !l.outcome).length,
      totalValue: totalSalesValue,
      avgValue: avgDealValue,
      closeRate,
    }

    return NextResponse.json({ kpis, chart, outcomeSummary, sources })
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 })
  }
}
