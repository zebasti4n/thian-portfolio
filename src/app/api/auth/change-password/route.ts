import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { getUserFromRequest } from '@/lib/supabase/server'

export const runtime = 'nodejs'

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

export async function POST(request: NextRequest) {
  try {
    const user = await getUserFromRequest()
    if (!user) {
      const res = NextResponse.json({ success: false, error: 'No autorizado' }, { status: 401 })
      applyCors(request, res)
      return res
    }

    const { currentPassword, newPassword } = await request.json()

    if (!currentPassword || !newPassword) {
      const res = NextResponse.json(
        { success: false, error: 'Debes ingresar ambas contraseñas.' },
        { status: 400 }
      )
      applyCors(request, res)
      return res
    }

    const email = user.email
    if (!email) {
      const res = NextResponse.json({ success: false, error: 'Usuario no tiene email' }, { status: 400 })
      applyCors(request, res)
      return res
    }

    console.log(`🔐 Validando contraseña actual para: ${email}`)

    // ✅ Usamos createClient directo (server-safe) para validar credenciales
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    )

    const { data: loginData, error: loginError } = await supabase.auth.signInWithPassword({
      email,
      password: currentPassword,
    })

    if (loginError || !loginData?.user) {
      console.warn('⚠️ Contraseña actual incorrecta:', loginError?.message)
      const res = NextResponse.json(
        { success: false, error: 'La contraseña actual es incorrecta.' },
        { status: 401 }
      )
      applyCors(request, res)
      return res
    }

    console.log('🔄 Actualizando password en Supabase...')

    const { data: _updatedUser, error: updateError } =
      await supabaseAdmin.auth.admin.updateUserById(user.id, {
        password: newPassword,
      })

    if (updateError) {
      console.error('💥 change-password: fallo updateUserById', updateError)
      const res = NextResponse.json(
        { success: false, error: updateError.message },
        { status: 400 }
      )
      applyCors(request, res)
      return res
    }

    console.log(`✅ Contraseña actualizada correctamente para ${user.email}`)
    const res = NextResponse.json({ success: true, message: 'Contraseña actualizada correctamente.' })
    applyCors(request, res)
    return res
  } catch (error: any) {
    console.error('💥 Error inesperado en cambio de contraseña:', error)
    const res = NextResponse.json(
      {
        success: false,
        error: 'Error interno del servidor.',
        details: error.message || String(error),
      },
      { status: 500 }
    )
    applyCors(request, res)
    return res
  }
}
