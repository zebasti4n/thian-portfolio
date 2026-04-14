import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { getGlobalBranding } from '@/lib/server/system-branding'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const N8N_WEBHOOK_URL = 'https://n8n.mt-agencia.com/webhook/reset-password'

function applyCors(req: NextRequest, res: NextResponse) {
  const origin = req.headers.get('origin')
  if (!origin) return
  res.headers.set('Access-Control-Allow-Origin', origin)
  res.headers.set('Access-Control-Allow-Credentials', 'true')
  res.headers.set('Access-Control-Allow-Headers', 'content-type, authorization, x-auth-debug')
  res.headers.set('Access-Control-Allow-Methods', 'POST,OPTIONS')
  res.headers.set('Vary', 'Origin')
}

export async function OPTIONS(req: NextRequest) {
  const res = new NextResponse(null, { status: 204 })
  applyCors(req, res)
  return res
}

export async function POST(req: NextRequest) {
  try {
    const { email } = await req.json()

    if (!email) {
      const res = NextResponse.json(
        { success: false, error: 'Debes ingresar un correo electrónico.' },
        { status: 400 }
      )
      applyCors(req, res)
      return res
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    const { data, error } = await supabase.auth.admin.generateLink({
      type: 'recovery',
      email,
      options: {
        redirectTo: 'https://clientes.mt-agencia.com/reset-password',
      },
    })

    if (error || !data) {
      console.error('❌ Error generando link:', error)
      const res = NextResponse.json(
        { success: false, error: 'No se pudo generar el enlace de recuperación.' },
        { status: 500 }
      )
      applyCors(req, res)
      return res
    }

    const tokenHash = data.properties.hashed_token
    const resetLink = `https://clientes.mt-agencia.com/reset-password?token_hash=${tokenHash}`
    const name = data.user?.email?.split('@')[0] || 'Usuario'
    const { appName } = await getGlobalBranding().catch(() => ({ appName: 'Growth Hub' }))
    const payload = {
      email,
      name,
      resetLink,
      project: appName,
      timestamp: new Date().toISOString(),
    }

    const n8nResponse = await fetch(N8N_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })

    if (!n8nResponse.ok) {
      const errorText = await n8nResponse.text()
      console.error('❌ Error enviando webhook a n8n:', errorText)
      const res = NextResponse.json(
        { success: false, error: 'Error al enviar el correo mediante n8n.' },
        { status: 500 }
      )
      applyCors(req, res)
      return res
    }

    console.log('✅ Correo de restablecimiento enviado correctamente con n8n')
    const res = NextResponse.json({
      success: true,
      message: 'Correo de restablecimiento enviado correctamente.',
    })
    applyCors(req, res)
    return res
  } catch (error: unknown) {
    console.error('💥 Error inesperado en forgot-password:', error)
    const res = NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Error interno del servidor.' },
      { status: 500 }
    )
    applyCors(req, res)
    return res
  }
}

export async function GET(req: NextRequest) {
  const res = NextResponse.json(
    { success: false, error: 'Method not allowed' },
    { status: 405 }
  )
  applyCors(req, res)
  return res
}
