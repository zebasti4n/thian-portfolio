import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { getUserFromRequest } from '@/lib/supabase/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

function generateTempPassword(length = 10) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%&*'
  return Array.from({ length }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
}

export async function POST(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const user = await getUserFromRequest()
  if (!user) return NextResponse.json({ error: 'Sesion expirada' }, { status: 401 })

  const meta = (user?.user_metadata || {}) as Record<string, unknown>
  const roleRaw = String(meta.role || meta.user_type || meta.userType || meta.rol || user?.role || '').toLowerCase().trim()
  const adminRoles = ['admin', 'administrador', 'super_admin', 'agency_admin', 'company_admin', 'agente']

  if (!adminRoles.includes(roleRaw)) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  try {
    const { id } = await context.params

    const { data: client, error: clientError } = await supabase
      .from('clients')
      .select('id, name, company_id')
      .eq('id', id)
      .maybeSingle()

    if (clientError) throw clientError
    if (!client) return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 })

    const { data: users, error: usersError } = await supabase
      .from('users')
      .select('id, name, email, client_id, company_id')
      .or(`client_id.eq.${id},company_id.eq.${client.company_id}`)
      .eq('is_active', true)
      .eq('user_type', 'cliente')

    if (usersError) throw usersError
    const targetUsers = (users || []).filter((item) => item.email)

    if (targetUsers.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'Este cliente no tiene usuarios activos para reenviar acceso',
        sent: 0,
      })
    }

    let welcomeSent = 0
    let failed = 0

    for (const targetUser of targetUsers) {
      const temporaryPassword = generateTempPassword()

      const { error: updateError } = await supabase.auth.admin.updateUserById(targetUser.id, {
        password: temporaryPassword,
      })

      if (updateError) {
        console.warn(`[resend-invitation] Error updating password for ${targetUser.email}:`, updateError.message)
        failed += 1
        continue
      }

      try {
        const webhookResponse = await fetch('https://n8n.mt-agencia.com/webhook/usuario-creado', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: targetUser.name,
            email: targetUser.email,
            temporaryPassword,
            client: client.name,
            role: 'cliente',
          }),
        })

        if (!webhookResponse.ok) {
          throw new Error(`Webhook responded with ${webhookResponse.status}`)
        }

        welcomeSent += 1
      } catch (err) {
        console.warn(`[resend-invitation] Error sending welcome mail for ${targetUser.email}:`, err)
        failed += 1
      }
    }

    return NextResponse.json({
      success: true,
      message: `Correos de bienvenida enviados: ${welcomeSent}.`,
      sent: welcomeSent,
      welcomeSent,
      recoverySent: 0,
      failed,
    })
  } catch (err: unknown) {
    console.error('[resend-invitation] error:', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error reenviando invitacion' },
      { status: 500 }
    )
  }
}
