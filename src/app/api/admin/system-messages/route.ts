import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// GET - Obtener todos los mensajes o uno específico por key
export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url)
        const key = searchParams.get('key')

        if (key) {
            // Obtener mensaje específico por key
            const { data, error } = await supabase
                .from('system_messages')
                .select('*')
                .eq('key', key)
                .eq('is_active', true)
                .single()

            if (error) {
                if (error.code === 'PGRST116') {
                    return NextResponse.json({ error: 'Mensaje no encontrado' }, { status: 404 })
                }
                throw error
            }

            return NextResponse.json({ message: data })
        } else {
            // Obtener todos los mensajes
            const { data, error } = await supabase
                .from('system_messages')
                .select('*')
                .order('created_at', { ascending: false })

            if (error) throw error

            return NextResponse.json({ messages: data || [] })
        }
    } catch (err: any) {
        console.error('Error al obtener mensajes del sistema:', err)
        return NextResponse.json(
            { error: 'Error al obtener mensajes del sistema' },
            { status: 500 }
        )
    }
}

// POST - Crear nuevo mensaje
export async function POST(request: NextRequest) {
    try {
        const body = await request.json()

        const { data, error } = await supabase
            .from('system_messages')
            .insert({
                key: body.key,
                title: body.title,
                message: body.message,
                contact_whatsapp: body.contact_whatsapp || null,
                contact_email: body.contact_email || null,
                show_whatsapp: body.show_whatsapp ?? true,
                show_email: body.show_email ?? false,
                is_active: body.is_active ?? true
            })
            .select()
            .single()

        if (error) {
            if (error.code === '23505') {
                return NextResponse.json(
                    { error: 'Ya existe un mensaje con esta clave' },
                    { status: 409 }
                )
            }
            throw error
        }

        return NextResponse.json({ success: true, message: data })
    } catch (err: any) {
        console.error('Error al crear mensaje:', err)
        return NextResponse.json(
            { error: 'Error al crear mensaje' },
            { status: 500 }
        )
    }
}

// PUT - Actualizar mensaje existente
export async function PUT(request: NextRequest) {
    try {
        const body = await request.json()
        const { id, ...updateData } = body

        if (!id) {
            return NextResponse.json(
                { error: 'ID requerido para actualizar' },
                { status: 400 }
            )
        }

        const { data, error } = await supabase
            .from('system_messages')
            .update({
                title: updateData.title,
                message: updateData.message,
                contact_whatsapp: updateData.contact_whatsapp,
                contact_email: updateData.contact_email,
                show_whatsapp: updateData.show_whatsapp,
                show_email: updateData.show_email,
                is_active: updateData.is_active
            })
            .eq('id', id)
            .select()
            .single()

        if (error) throw error

        return NextResponse.json({ success: true, message: data })
    } catch (err: any) {
        console.error('Error al actualizar mensaje:', err)
        return NextResponse.json(
            { error: 'Error al actualizar mensaje' },
            { status: 500 }
        )
    }
}

// DELETE - Eliminar mensaje
export async function DELETE(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url)
        const id = searchParams.get('id')

        if (!id) {
            return NextResponse.json(
                { error: 'ID requerido para eliminar' },
                { status: 400 }
            )
        }

        const { error } = await supabase
            .from('system_messages')
            .delete()
            .eq('id', id)

        if (error) throw error

        return NextResponse.json({ success: true })
    } catch (err: any) {
        console.error('Error al eliminar mensaje:', err)
        return NextResponse.json(
            { error: 'Error al eliminar mensaje' },
            { status: 500 }
        )
    }
}
