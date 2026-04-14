// lib/supabase/server-route.ts
import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { NextRequest, NextResponse } from 'next/server'

type CookieToSet = { name: string; value: string; options: CookieOptions }

function cookieConfig(req: NextRequest) {
  const host = (req.headers.get('host') || '').toLowerCase()
  const isProd = process.env.NODE_ENV === 'production'
  const isLocal = host.includes('localhost') || host.startsWith('127.0.0.1')

  return {
    secure: isProd && !isLocal,
    sameSite: (isProd ? 'none' : 'lax') as 'none' | 'lax',
  }
}

export function createSupabaseServer(req: NextRequest, res: NextResponse) {
  const pendingCookies: CookieToSet[] = []
  const { secure, sameSite } = cookieConfig(req)

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieEncoding: 'raw',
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
      })
    }
  }

  return { supabase, applyCookies }
}
