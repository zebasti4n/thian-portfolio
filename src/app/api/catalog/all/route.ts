import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET() {
  try {

    const { data, error } = await supabase
      .from('catalog_options')
      .select('id, category, name, active, priority')
      .eq('active', true)
      .order('priority', { ascending: true })
      .order('name', { ascending: true })

    if (error) {
      console.error('❌ Error en Supabase:', error.message)
      return NextResponse.json({ success: false, error: error.message }, { status: 500 })
    }

    if (!data || data.length === 0) {
      console.warn('⚠️ No se encontraron opciones activas en catalog_options')
      return NextResponse.json({ success: true, catalog: {} })
    }

    const grouped: Record<string, any[]> = {}

    // Group items first
    for (const item of data) {
      if (!grouped[item.category]) grouped[item.category] = []
      grouped[item.category].push({
        id: item.id,
        name: item.name,
        priority: item.priority || 0,
      })
    }

    // Sort each group:
    // 1. Items with priority > 0 come first, sorted by priority ascending
    // 2. Items with priority 0 come last, sorted alphabetically by name
    Object.keys(grouped).forEach(category => {
      grouped[category].sort((a, b) => {
        // If both have priority, sort by priority
        if (a.priority > 0 && b.priority > 0) {
          if (a.priority !== b.priority) return a.priority - b.priority
          return a.name.localeCompare(b.name)
        }

        // If only 'a' has priority, 'a' comes first
        if (a.priority > 0) return -1

        // If only 'b' has priority, 'b' comes first
        if (b.priority > 0) return 1

        // If neither has priority (both 0), sort alphabetically
        return a.name.localeCompare(b.name)
      })
    })

    return NextResponse.json({ success: true, catalog: grouped })
  } catch (err: any) {
    console.error('💥 Error inesperado en /api/catalog/all:', err)
    return NextResponse.json(
      { success: false, error: err.message || 'Error interno del servidor.' },
      { status: 500 }
    )
  }
}
