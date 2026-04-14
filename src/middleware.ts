// src/middleware.ts
import { NextResponse, type NextRequest } from 'next/server'
import { createServerClient, type CookieOptions } from '@supabase/ssr'
import createIntlMiddleware from 'next-intl/middleware'
import { locales, defaultLocale } from './i18n'

const ROOT_DOMAIN = process.env.NEXT_PUBLIC_COOKIE_DOMAIN || ''
const FETCH_TIMEOUT_MS = 5000

const SUPABASE_PROJECT_ID =
  process.env.NEXT_PUBLIC_SUPABASE_URL!
    .replace('https://', '')
    .split('.')[0]

function isCurrentProjectSbCookie(name: string) {
  return name.startsWith(`sb-${SUPABASE_PROJECT_ID}-`)
}

function fetchWithAbort(input: any, init: any = {}) {
  const ac = new AbortController()
  const t = setTimeout(() => ac.abort(), FETCH_TIMEOUT_MS)
  return fetch(input, { ...init, signal: ac.signal }).finally(() => clearTimeout(t))
}

function cookiePolicy(req: NextRequest) {
  const isProd = process.env.NODE_ENV === 'production'
  const secure = isProd ? true : (req.headers.get('x-forwarded-proto') || '').toLowerCase() === 'https'
  const sameSite = (isProd ? 'none' : 'lax') as 'none' | 'lax'
  return { secure, sameSite }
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

// Create the intl middleware
const handleI18nRouting = createIntlMiddleware({
  locales,
  defaultLocale,
  localePrefix: 'always' // Always include locale prefix in URL (/en/... and /es/...)
});

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl

  // Skip i18n for API routes
  if (pathname.startsWith('/api/')) return NextResponse.next()

  // Skip i18n for static files
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon.ico') ||
    pathname.match(/\.(?:png|jpg|jpeg|gif|webp|svg|css|js|map|ico)$/)
  ) {
    return NextResponse.next()
  }

  // 1. Run next-intl middleware first to handle redirects and locale
  const res = handleI18nRouting(req);

  // 2. Handle Supabase auth and cookie cleanup upon the response from next-intl
  const { secure, sameSite } = cookiePolicy(req)

  // ✅ AUTO-CLEAN: si llegan cookies sb-* que no son de este proyecto/ambiente, las borramos
  const incoming = req.cookies.getAll().filter(c => c.name.startsWith('sb-'))
  const foreign = incoming.filter(c => !isCurrentProjectSbCookie(c.name))
  for (const c of foreign) {
    // borra host-only
    expireCookie(res, c.name, secure, sameSite)
    // borra también si alguna vez se seteó con domain
    if (ROOT_DOMAIN) expireCookie(res, c.name, secure, sameSite, ROOT_DOMAIN)
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieEncoding: 'raw',
      global: { fetch: fetchWithAbort as any },
      cookies: {
        // ✅ solo pasamos cookies del proyecto actual al adapter de Supabase
        getAll() {
          return req.cookies.getAll().filter(c => isCurrentProjectSbCookie(c.name))
        },
        setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
          cookiesToSet.forEach(({ name, value, options }) => {
            res.cookies.set({
              name,
              value,
              ...options,
              path: '/',
              secure,
              sameSite,
              ...(ROOT_DOMAIN ? { domain: ROOT_DOMAIN } : {}),
            })
          })
        },
      },
    }
  )

  // ✅ getUser (no getSession) para evitar spam + validar server-side
  try {
    await supabase.auth.getUser()
  } catch { }

  return res
}

export const config = { matcher: ['/((?!_next|favicon.ico|.*\\..*).*)'] }
