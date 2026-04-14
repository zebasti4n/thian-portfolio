// src/app/api/auth/cleanup/route.ts
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const revalidate = 0

import { NextRequest, NextResponse } from 'next/server'

function cookieSecurity(req: NextRequest) {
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
  res.headers.set('Access-Control-Allow-Headers', 'content-type, authorization, x-auth-debug')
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
  const { secure, sameSite } = cookieSecurity(req)
  const ROOT_DOMAIN = process.env.NEXT_PUBLIC_COOKIE_DOMAIN || ''

  const res = NextResponse.json({ success: true }, { status: 200 })
  applyCors(req, res)
  applyNoStore(res)

  // borra TODO lo que sea sb-*
  const sbCookies = req.cookies.getAll().filter(c => c.name.startsWith('sb-'))
  for (const c of sbCookies) {
    expireCookie(res, c.name, secure, sameSite)
    if (ROOT_DOMAIN) expireCookie(res, c.name, secure, sameSite, ROOT_DOMAIN)
  }

  return res
}
