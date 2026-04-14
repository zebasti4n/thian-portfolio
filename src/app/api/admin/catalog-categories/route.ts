import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// GET: Obtener metadata de todas las categorías
export async function GET() {
    try {
        const { data, error } = await supabase
            .from('catalog_category_meta')
            .select('*')
            .order('wizard_step')
            .order('priority', { ascending: true })
            .order('category_id')

        if (error) throw error
        return NextResponse.json({ success: true, categories: data || [] })
    } catch (err: any) {
        return NextResponse.json({ success: false, error: err.message }, { status: 500 })
    }
}

// POST: Crear o actualizar metadata de categoría
export async function POST(request: NextRequest) {
    try {
        const body = await request.json()
        const { category_id, label, wizard_step, field_type, active, priority } = body

        if (!category_id) {
            return NextResponse.json({ error: 'category_id es requerido' }, { status: 400 })
        }

        const { data, error } = await supabase
            .from('catalog_category_meta')
            .upsert({
                category_id,
                label: label || category_id.toUpperCase(),
                wizard_step: wizard_step || 1,
                field_type: field_type || 'select',
                active: active !== undefined ? active : true,
                priority: priority || 0,
                updated_at: new Date().toISOString()
            }, { onConflict: 'category_id' })
            .select()

        if (error) throw error
        return NextResponse.json({ success: true, category: data?.[0] })
    } catch (err: any) {
        return NextResponse.json({ success: false, error: err.message }, { status: 500 })
    }
}

// PUT: Actualizar paso del wizard para una categoría
export async function PUT(request: NextRequest) {
    try {
        const body = await request.json()
        const { category_id, wizard_step, label, priority, active } = body

        if (!category_id) {
            return NextResponse.json({ error: 'category_id es requerido' }, { status: 400 })
        }

        const updates: any = { updated_at: new Date().toISOString() }
        if (wizard_step !== undefined) updates.wizard_step = wizard_step
        if (label !== undefined) updates.label = label
        if (priority !== undefined) updates.priority = priority
        if (active !== undefined) updates.active = active

        const { data, error } = await supabase
            .from('catalog_category_meta')
            .update(updates)
            .eq('category_id', category_id)
            .select()

        if (error) throw error
        return NextResponse.json({ success: true, category: data?.[0] })
    } catch (err: any) {
        return NextResponse.json({ success: false, error: err.message }, { status: 500 })
    }
}

// DELETE: Eliminar metadata de categoría
export async function DELETE(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url)
        const category_id = searchParams.get('category_id')

        if (!category_id) {
            return NextResponse.json({ error: 'category_id es requerido' }, { status: 400 })
        }

        const { error } = await supabase
            .from('catalog_category_meta')
            .delete()
            .eq('category_id', category_id)

        if (error) throw error
        return NextResponse.json({ success: true })
    } catch (err: any) {
        return NextResponse.json({ success: false, error: err.message }, { status: 500 })
    }
}
