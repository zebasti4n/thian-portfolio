// src/app/api/auth/login/route.ts
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const revalidate = 0

import { NextRequest, NextResponse } from 'next/server'
import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { pool } from '@/lib/server/db'

type CookieToSet = { name: string; value: string; options: CookieOptions }

const BODY_TIMEOUT_MS = 8000
const SUPA_TIMEOUT_MS = 12000

const SUPABASE_PROJECT_ID =
  process.env.NEXT_PUBLIC_SUPABASE_URL!
    .replace('https://', '')
    .split('.')[0]

function isCurrentProjectSbCookie(name: string) {
  return name.startsWith(`sb-${SUPABASE_PROJECT_ID}-`)
}

function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`TIMEOUT:${label}:${ms}ms`)), ms)
    p.then(
      v => { clearTimeout(t); resolve(v) },
      e => { clearTimeout(t); reject(e) }
    )
  })
}

function safeJsonParse<T>(raw: string): T | null {
  try { return JSON.parse(raw) as T } catch { return null }
}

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

function fetchWithAbort(input: any, init: any = {}) {
  const ac = new AbortController()
  const t = setTimeout(() => ac.abort(), SUPA_TIMEOUT_MS)
  return fetch(input, { ...init, signal: ac.signal }).finally(() => clearTimeout(t))
}

export async function OPTIONS(req: NextRequest) {
  const res = new NextResponse(null, { status: 204 })
  applyCors(req, res)
  applyNoStore(res)
  return res
}

export async function POST(req: NextRequest) {
  const rid = crypto.randomUUID()
  const t0 = Date.now()

  const pendingCookies: CookieToSet[] = []
  const { secure, sameSite } = cookieSecurity(req)
  const ROOT_DOMAIN = process.env.NEXT_PUBLIC_COOKIE_DOMAIN || ''

  try {
    const rawBody = await withTimeout(req.text(), BODY_TIMEOUT_MS, 'read_body')
    const body = safeJsonParse<{ email?: string; password?: string }>(rawBody)

    if (!body?.email || !body?.password) {
      const res = NextResponse.json({ success: false, error: 'Email y password requeridos' }, { status: 400 })
      applyCors(req, res)
      applyNoStore(res)
      return res
    }

    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookieEncoding: 'base64url', // ✅ importante
        global: { fetch: fetchWithAbort as any },
        auth: {
          persistSession: true,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
        cookies: {
          getAll() {
            return req.cookies.getAll().filter(c => isCurrentProjectSbCookie(c.name))
          },
          setAll(cookies) {
            for (const c of cookies) pendingCookies.push(c)
          },
        },
      }
    )

    const { data, error: signErr } = await withTimeout(
      supabase.auth.signInWithPassword({ email: body.email, password: body.password }),
      SUPA_TIMEOUT_MS + 1000,
      'supabase_signin'
    )

    if (signErr || !data?.user) {
      const res = NextResponse.json(
        { success: false, error: signErr?.message || 'Login falló' },
        { status: 401 }
      )
      applyCors(req, res)
      applyNoStore(res)
      return res
    }

    const res = NextResponse.json({ success: true, user: data.user }, { status: 200 })
    applyCors(req, res)
    applyNoStore(res)

    try {
      await pool.query(
        `
        UPDATE users
        SET last_login = NOW()
        WHERE id = $1 OR LOWER(email) = LOWER($2)
        `,
        [data.user.id, data.user.email || body.email]
      )
    } catch (dbErr) {
      console.warn(`[AUTH LOGIN ${rid}] could not update last_login`, dbErr)
    }

    // ✅ AUTO-CLEAN adicional: borrar cualquier sb-* “extraña” que haya llegado
    const incomingSb = req.cookies.getAll().filter(c => c.name.startsWith('sb-'))
    const foreign = incomingSb.filter(c => !isCurrentProjectSbCookie(c.name))
    for (const c of foreign) {
      expireCookie(res, c.name, secure, sameSite)
      if (ROOT_DOMAIN) expireCookie(res, c.name, secure, sameSite, ROOT_DOMAIN)
    }

    // ✅ Setear cookies que Supabase devolvió (las buenas)
    for (const c of pendingCookies) {
      res.cookies.set({
        name: c.name,
        value: c.value,
        ...c.options,
        path: '/',
        secure,
        sameSite,
        ...(ROOT_DOMAIN ? { domain: ROOT_DOMAIN } : {}),
      })
    }

    console.log(`[AUTH LOGIN ${rid}] done ms=${Date.now() - t0} user=${data.user.id} cookiesOut=${pendingCookies.length}`)
    return res
  } catch (e: any) {
    const msg = String(e?.message || e)
    console.log(`[AUTH LOGIN ${rid}] EXCEPTION ms=${Date.now() - t0} err=${msg}`)

    const status =
      msg.startsWith('TIMEOUT:read_body') ? 408 :
        msg.startsWith('TIMEOUT:') || msg.includes('AbortError') ? 504 :
          500

    const res = NextResponse.json({ success: false, error: msg }, { status })
    applyCors(req, res)
    applyNoStore(res)
    return res
  }
}
