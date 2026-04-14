import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { authorizeMenuAccess } from '@/lib/server/dashboard-menu-permissions'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

function generateTempPassword(length = 10) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%&*'
  return Array.from({ length }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
}

export async function POST(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await authorizeMenuAccess({
    menuKeys: ['user_mgmt', 'module_admin'],
    required: 'EDITAR',
  })
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status })
  }

  try {
    const { id } = await context.params

    const { data: targetUser, error: userError } = await supabase
      .from('users')
      .select('id, name, email, user_type, is_active')
      .eq('id', id)
      .maybeSingle()

    if (userError) throw userError
    if (!targetUser) return NextResponse.json({ error: 'Usuario no encontrado' }, { status: 404 })
    if (!targetUser.email) return NextResponse.json({ error: 'Usuario sin correo electronico' }, { status: 400 })
    if (!targetUser.is_active) return NextResponse.json({ error: 'El usuario esta inactivo' }, { status: 400 })

    const temporaryPassword = generateTempPassword()
    const { error: updateError } = await supabase.auth.admin.updateUserById(targetUser.id, {
      password: temporaryPassword,
    })

    if (updateError) {
      throw new Error(updateError.message)
    }

    const webhookResponse = await fetch('https://n8n.mt-agencia.com/webhook/usuario-creado', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: targetUser.name,
        email: targetUser.email,
        temporaryPassword,
        role: targetUser.user_type || 'cliente',
      }),
    })

    if (!webhookResponse.ok) {
      throw new Error(`No se pudo enviar el correo de bienvenida (${webhookResponse.status})`)
    }

    return NextResponse.json({
      success: true,
      message: 'Welcome email with temporary password sent successfully.',
      recoverySent: 0,
      welcomeSent: 1,
      temporaryPasswordSent: 1,
    })
  } catch (err: unknown) {
    console.error('[user-resend-invitation] error:', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error reenviando invitacion' },
      { status: 500 }
    )
  }
}
