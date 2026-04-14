
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET() {
    try {
        const { data, error } = await supabase
            .from('kpi_definitions')
            .select(`
                *,
                category:kpi_categories(*),
                unit:kpi_units(*)
            `)
            .order('name', { ascending: true })
        if (error) throw error
        return NextResponse.json({ success: true, data })
    } catch (err: any) {
        return NextResponse.json({ success: false, error: err.message }, { status: 500 })
    }
}

export async function POST(req: NextRequest) {
    try {
        const body = await req.json()
        const { data, error } = await supabase.from('kpi_definitions').insert(body).select().single()
        if (error) throw error
        return NextResponse.json({ success: true, data })
    } catch (err: any) {
        return NextResponse.json({ success: false, error: err.message }, { status: 500 })
    }
}

export async function PUT(req: NextRequest) {
    try {
        const body = await req.json()
        const { id, ...updates } = body
        const { data, error } = await supabase.from('kpi_definitions').update(updates).eq('id', id).select().single()
        if (error) throw error
        return NextResponse.json({ success: true, data })
    } catch (err: any) {
        return NextResponse.json({ success: false, error: err.message }, { status: 500 })
    }
}

export async function DELETE(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url)
        const id = searchParams.get('id')
        const { error } = await supabase.from('kpi_definitions').delete().eq('id', id)
        if (error) throw error
        return NextResponse.json({ success: true })
    } catch (err: any) {
        return NextResponse.json({ success: false, error: err.message }, { status: 500 })
    }
}
