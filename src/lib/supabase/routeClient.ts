// src/lib/supabase/routeClient.ts
import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { NextRequest, NextResponse } from 'next/server'
import { getCookieSecurity, shouldAuthDebug } from '@/lib/auth/cookieConfig'

type CookieToSet = { name: string; value: string; options: CookieOptions }

const SUPABASE_FETCH_TIMEOUT_MS = 10_000

function fetchWithAbort(input: any, init: any = {}) {
  const ac = new AbortController()
  const t = setTimeout(() => ac.abort(), SUPABASE_FETCH_TIMEOUT_MS)
  return fetch(input, { ...init, signal: ac.signal }).finally(() => clearTimeout(t))
}

function safeCookieSummary(req: NextRequest) {
  const all = req.cookies.getAll()
  const sb = all.filter(c => c.name.startsWith('sb-'))
  return sb.map(c => ({ name: c.name, len: c.value?.length ?? 0 }))
}

export function createSupabaseRouteClient(req: NextRequest, res: NextResponse) {
  const pendingCookies: CookieToSet[] = []
  const { secure, sameSite } = getCookieSecurity(req)

  if (shouldAuthDebug()) {
    console.log('[AUTH DEBUG] host:', req.headers.get('host'))
    console.log('[AUTH DEBUG] x-forwarded-proto:', req.headers.get('x-forwarded-proto'))
    console.log('[AUTH DEBUG] origin:', req.headers.get('origin'))
    console.log('[AUTH DEBUG] cookie header len:', (req.headers.get('cookie') || '').length)
    console.log('[AUTH DEBUG] sb cookies IN:', safeCookieSummary(req))
    console.log('[AUTH DEBUG] NODE_ENV:', process.env.NODE_ENV)
    console.log(
      '[AUTH DEBUG] SUPABASE project:',
      (process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace('https://', '').split('.')[0]
    )
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieEncoding: 'raw',
      global: { fetch: fetchWithAbort as any }, // ✅ timeout duro
      auth: {
        persistSession: true,
        autoRefreshToken: false, // ✅ CLAVE: nunca refrescar en server
        detectSessionInUrl: false,
      },
      cookies: {
        getAll() {
          return req.cookies.getAll()
        },
        setAll(cookies) {
          for (const c of cookies) pendingCookies.push(c)
        },
      },
    }
  )

  const applyCookies = () => {
    for (const c of pendingCookies) {
      res.cookies.set({
        name: c.name,
        value: c.value,
        ...c.options,
        path: '/',
        secure,
        sameSite,
        // 🚫 NO DOMAIN → host-only (correcto para api.mt-agencia.com)
      })
    }

    if (shouldAuthDebug()) {
      console.log(
        '[AUTH DEBUG] sb cookies OUT:',
        pendingCookies
          .filter(c => c.name.startsWith('sb-'))
          .map(c => ({ name: c.name, len: c.value?.length ?? 0 }))
      )
    }
  }

  return { supabase, applyCookies }
}
