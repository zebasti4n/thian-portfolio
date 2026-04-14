import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const category = searchParams.get('category')

    if (!category) {
      console.warn('⚠️ Falta parámetro "category" en la consulta')
      return NextResponse.json(
        { success: false, error: 'Category parameter is required.' },
        { status: 400 }
      )
    }

    const { data, error } = await supabase
      .from('catalog_options')
      .select('id, category, name, active, priority')
      .eq('active', true)
      .eq('category', category)
      .order('priority', { ascending: true })
      .order('name', { ascending: true })

    if (error) {
      console.error('❌ Error en Supabase:', error.message)
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 500 }
      )
    }

    return NextResponse.json({ success: true, options: data || [] })
  } catch (err: any) {
    console.error('💥 Error inesperado en /api/catalog/by-category:', err)
    return NextResponse.json(
      { success: false, error: err.message || 'Error interno del servidor.' },
      { status: 500 }
    )
  }
}
