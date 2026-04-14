import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { getUserFromRequest } from '@/lib/supabase/server'

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

async function checkAdmin(request: NextRequest) {
    const user = await getUserFromRequest()
    const meta = (user?.user_metadata || {}) as any
    const roleRaw = String(meta.role || meta.user_type || meta.userType || meta.rol || user?.role || '').toLowerCase()
    const adminRoles = ['admin', 'administrador', 'super_admin', 'agency_admin', 'company_admin']
    return adminRoles.includes(roleRaw)
}

export async function GET(request: NextRequest) {
    if (!await checkAdmin(request)) {
        return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    try {
        const { data, error } = await supabase
            .from('catalog_options')
            .select('*')
            .order('category', { ascending: true })
            .order('name', { ascending: true })

        if (error) throw error
        return NextResponse.json({ success: true, options: data })
    } catch (err: any) {
        return NextResponse.json({ success: false, error: err.message }, { status: 500 })
    }
}

export async function POST(request: NextRequest) {
    if (!await checkAdmin(request)) {
        return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    try {
        const body = await request.json()
        const { category, name, priority, active, wizard_step } = body

        if (!category || !name) {
            return NextResponse.json({ error: 'Categoría y nombre son requeridos' }, { status: 400 })
        }

        const { data, error } = await supabase
            .from('catalog_options')
            .insert([{ category, name, priority: priority || 0, active: active ?? true, wizard_step: wizard_step || 1 }])
            .select()

        if (error) throw error

        // Sync Metadata: Only insert if not exists to avoid resetting wizard_step
        const { data: existingMeta } = await supabase.from('catalog_category_meta').select('category_id').eq('category_id', category).single()

        if (!existingMeta) {
            await supabase.from('catalog_category_meta').insert({
                category_id: category,
                wizard_step: wizard_step || 1, // Use provided step or default to 1
                label: category.toUpperCase().replace(/_/g, ' '),
                active: true,
                priority: 100
            })
        }

        return NextResponse.json({ success: true, option: data[0] })
    } catch (err: any) {
        return NextResponse.json({ success: false, error: err.message }, { status: 500 })
    }
}

export async function PUT(request: NextRequest) {
    if (!await checkAdmin(request)) {
        return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    try {
        const body = await request.json()
        const { id, category, name, priority, active, old_category, new_category, wizard_step } = body

        // Case: Rename Category Globally
        if (old_category && new_category) {
            const { error } = await supabase
                .from('catalog_options')
                .update({ category: new_category })
                .eq('category', old_category)

            if (error) throw error

            // Sync Metadata Rename
            const { data: oldMeta } = await supabase.from('catalog_category_meta').select('*').eq('category_id', old_category).single()
            if (oldMeta) {
                await supabase.from('catalog_category_meta').insert({
                    ...oldMeta,
                    category_id: new_category,
                    label: new_category.toUpperCase().replace(/_/g, ' ')
                })
                await supabase.from('catalog_category_meta').delete().eq('category_id', old_category)
            } else {
                await supabase.from('catalog_category_meta').insert({
                    category_id: new_category,
                    label: new_category.toUpperCase().replace(/_/g, ' '),
                    wizard_step: 1,
                    priority: 100,
                    active: true
                })
            }

            return NextResponse.json({ success: true, message: 'Categoría renombrada' })
        }

        if (!id) return NextResponse.json({ error: 'ID es requerido' }, { status: 400 })

        const updates: any = { category, name, priority, active }
        if (wizard_step !== undefined) updates.wizard_step = wizard_step

        const { data, error } = await supabase
            .from('catalog_options')
            .update(updates)
            .eq('id', id)
            .select()

        if (error) throw error
        return NextResponse.json({ success: true, option: data[0] })
    } catch (err: any) {
        return NextResponse.json({ success: false, error: err.message }, { status: 500 })
    }
}

export async function DELETE(request: NextRequest) {
    if (!await checkAdmin(request)) {
        return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    try {
        const { searchParams } = new URL(request.url)
        const id = searchParams.get('id')
        const category = searchParams.get('category')

        if (id) {
            const { error } = await supabase
                .from('catalog_options')
                .delete()
                .eq('id', id)

            if (error) {
                if (error.code === '23503') {
                    return NextResponse.json({ success: false, error: 'No se puede eliminar: Esta opción está siendo utilizada. Te sugerimos desactivarla.' }, { status: 400 })
                }
                throw error
            }
            return NextResponse.json({ success: true })
        }

        if (category) {
            const { error } = await supabase
                .from('catalog_options')
                .delete()
                .eq('category', category)

            if (error) {
                if (error.code === '23503') {
                    return NextResponse.json({ success: false, error: 'No se pueden eliminar algunas opciones de esta categoría porque están en uso. Desactívalas en su lugar.' }, { status: 400 })
                }
                throw error
            }

            // Also delete metadata
            await supabase.from('catalog_category_meta').delete().eq('category_id', category)

            return NextResponse.json({ success: true })
        }

        return NextResponse.json({ error: 'ID o Categoría requerida' }, { status: 400 })
    } catch (err: any) {
        return NextResponse.json({ success: false, error: err.message }, { status: 500 })
    }
}
