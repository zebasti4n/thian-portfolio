import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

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
    const { name, email, password, role, company_id } = await request.json()

    if (!email || !password) {
      const res = NextResponse.json({ error: 'Faltan campos obligatorios' }, { status: 400 })
      applyCors(request, res)
      return res
    }

    const { data: created, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        name,
        role,
        company_id,
      },
    })

    if (authError) {
      console.error('❌ Error creando usuario en Auth:', authError.message)
      const res = NextResponse.json({ error: authError.message }, { status: 400 })
      applyCors(request, res)
      return res
    }

    const user = created.user

    const { error: dbError } = await supabaseAdmin.from('users').upsert({
      id: user.id,
      name: name || user.user_metadata?.name || 'Sin nombre',
      email: user.email,
      user_type: role || user.user_metadata?.role || 'user',
      company_id: company_id || user.user_metadata?.company_id || null,
      is_active: true,
      created_at: new Date(),
      updated_at: new Date(),
    })

    if (dbError) {
      console.error('⚠️ Error sincronizando usuario en tabla users:', dbError.message)
      const res = NextResponse.json({ error: 'Error al guardar usuario en tabla users' }, { status: 500 })
      applyCors(request, res)
      return res
    }

    const res = NextResponse.json({
      message: 'Usuario creado y sincronizado correctamente',
      user: {
        id: user.id,
        email: user.email,
        role: role || 'user',
        company_id,
      },
    })
    applyCors(request, res)
    return res
  } catch (err: any) {
    console.error('❌ Error interno en /api/auth/register:', err)
    const res = NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    applyCors(request, res)
    return res
  }
}
