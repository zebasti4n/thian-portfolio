export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'

/**
 * ✅ LOGOUT SIMPLIFICADO - NO llama a Supabase (evita cuelgues)
 * Solo borra las cookies de sesión del lado del cliente.
 * El token se invalida solo cuando expira (1 hora por defecto en Supabase).
 */

const ROOT_DOMAIN = process.env.NEXT_PUBLIC_COOKIE_DOMAIN || ''

function cookiePolicy(req: NextRequest) {
  const isProd = process.env.NODE_ENV === 'production'
  const xfProto = (req.headers.get('x-forwarded-proto') || '').toLowerCase()
  const secure = isProd ? true : xfProto === 'https'
  const sameSite = (isProd ? 'none' : 'lax') as 'none' | 'lax'
  return { secure, sameSite }
}

function applyCors(req: NextRequest, res: NextResponse) {
  const origin = req.headers.get('origin')
  if (!origin) return
  res.headers.set('Access-Control-Allow-Origin', origin)
  res.headers.set('Access-Control-Allow-Credentials', 'true')
  res.headers.set('Access-Control-Allow-Headers', 'content-type, authorization')
  res.headers.set('Access-Control-Allow-Methods', 'POST,OPTIONS')
  res.headers.set('Vary', 'Origin')
}

function applyNoStore(res: NextResponse) {
  res.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate')
  res.headers.set('Pragma', 'no-cache')
  res.headers.set('Expires', '0')
}

function expireCookie(
  res: NextResponse,
  name: string,
  secure: boolean,
  sameSite: 'none' | 'lax',
  domain?: string
) {
  res.cookies.set({
    name,
    value: '',
    path: '/',
    secure,
    sameSite,
    expires: new Date(0),
    maxAge: 0,
    ...(domain ? { domain } : {}),
  })
}

export async function OPTIONS(req: NextRequest) {
  const res = new NextResponse(null, { status: 204 })
  applyCors(req, res)
  applyNoStore(res)
  return res
}

export async function POST(req: NextRequest) {
  const { secure, sameSite } = cookiePolicy(req)

  const res = NextResponse.json({ success: true }, { status: 200 })
  applyCors(req, res)
  applyNoStore(res)

  // ✅ Borra TODAS las cookies sb-* (sin llamar a Supabase)
  const allCookies = req.cookies.getAll()
  for (const cookie of allCookies) {
    if (cookie.name.startsWith('sb-')) {
      // Borra con y sin domain para cubrir ambos casos
      expireCookie(res, cookie.name, secure, sameSite)
      if (ROOT_DOMAIN) {
        expireCookie(res, cookie.name, secure, sameSite, ROOT_DOMAIN)
      }
    }
  }

  console.log('[logout] cleared', allCookies.filter(c => c.name.startsWith('sb-')).length, 'sb-* cookies')

  return res
}
