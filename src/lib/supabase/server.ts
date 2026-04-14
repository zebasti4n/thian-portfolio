// src/lib/supabase/server.ts
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { pool } from '@/lib/server/db'
import type { QueryResult } from 'pg'

const SUPA_TIMEOUT_MS = 10_000
const DB_TIMEOUT_MS = 8_000

function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`TIMEOUT:${label}:${ms}ms`)), ms)
    p.then(
      v => { clearTimeout(t); resolve(v) },
      e => { clearTimeout(t); reject(e) }
    )
  })
}

function fetchWithAbort(input: RequestInfo | URL, init: RequestInit = {}) {
  const ac = new AbortController()
  const t = setTimeout(() => ac.abort(), SUPA_TIMEOUT_MS)
  return fetch(input, { ...init, signal: ac.signal }).finally(() => clearTimeout(t))
}

/**
 * Extrae el PROJECT ID desde la URL
 * https://xxxx.supabase.co → xxxx
 */
const SUPABASE_PROJECT_ID =
  process.env.NEXT_PUBLIC_SUPABASE_URL!
    .replace('https://', '')
    .split('.')[0]

type LightweightAuthUser = {
  id: string
  email: string | null
}

function tryParseJson<T>(value: string): T | null {
  try {
    return JSON.parse(value) as T
  } catch {
    return null
  }
}

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const parts = token.split('.')
  if (parts.length < 2) return null

  try {
    const payload = Buffer.from(parts[1], 'base64url').toString('utf8')
    return JSON.parse(payload) as Record<string, unknown>
  } catch {
    return null
  }
}

function extractAccessTokenFromCookieValue(value: string): string | null {
  const raw = String(value || '').trim()
  if (!raw) return null

  const directJson = tryParseJson<Record<string, unknown>>(raw)
  if (directJson && typeof directJson.access_token === 'string') {
    return directJson.access_token
  }

  const decodedURIComponentValue = raw.includes('%7B') ? decodeURIComponent(raw) : raw
  const uriJson = tryParseJson<Record<string, unknown>>(decodedURIComponentValue)
  if (uriJson && typeof uriJson.access_token === 'string') {
    return uriJson.access_token
  }

  if (raw.startsWith('base64-')) {
    try {
      const decoded = Buffer.from(raw.slice(7), 'base64url').toString('utf8')
      const base64Json = tryParseJson<Record<string, unknown>>(decoded)
      if (base64Json && typeof base64Json.access_token === 'string') {
        return base64Json.access_token
      }
    } catch {
      // Ignore malformed cookie and continue with fallbacks.
    }
  }

  return null
}

async function getUserFromProjectCookie(): Promise<LightweightAuthUser | null> {
  const cookieStore = await cookies()
  const authCookieBase = `sb-${SUPABASE_PROJECT_ID}-auth-token`
  const authCookieParts = cookieStore
    .getAll()
    .filter((cookie) => cookie.name === authCookieBase || cookie.name.startsWith(`${authCookieBase}.`))
    .sort((a, b) => a.name.localeCompare(b.name))

  if (authCookieParts.length === 0) return null

  const combinedValue = authCookieParts.map((cookie) => cookie.value).join('')
  const accessToken = extractAccessTokenFromCookieValue(combinedValue)
  if (!accessToken) return null

  const payload = decodeJwtPayload(accessToken)
  const sub = typeof payload?.sub === 'string' ? payload.sub : ''
  const email = typeof payload?.email === 'string' ? payload.email : null
  const exp = typeof payload?.exp === 'number' ? payload.exp : Number(payload?.exp)

  if (!sub) return null
  if (Number.isFinite(exp) && exp > 0 && exp * 1000 < Date.now()) return null

  const selectResult = await withTimeout<QueryResult<{ id: string; email: string | null }>>(
    pool.query(
      `
      SELECT id, email
      FROM users
      WHERE id = $1 OR email = $2
      LIMIT 1
      `,
      [sub, email]
    ),
    DB_TIMEOUT_MS,
    'db_select_user_lightweight'
  )

  if (selectResult.rows.length === 0) return null

  return {
    id: selectResult.rows[0].id,
    email: selectResult.rows[0].email || email,
  }
}

export async function getUserFromRequestFast() {
  try {
    const user = await getUserFromProjectCookie()
    if (user) return user
  } catch (error) {
    console.warn('[Auth Fast] Falling back to Supabase getUser:', error)
  }

  return getUserFromRequest()
}

export async function getUserFromRequest() {
  const cookieStore = await cookies()

  // ✅ solo cookies del proyecto actual
  const scopedCookies = cookieStore
    .getAll()
    .filter(c => c.name.startsWith(`sb-${SUPABASE_PROJECT_ID}-`))

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      cookieEncoding: 'raw',
      global: { fetch: fetchWithAbort },
      cookies: {
        getAll() {
          return scopedCookies
        },
        setAll() {
          // 🚫 NO setear cookies en SSR
        },
      },
    }
  )

  const { data, error } = await withTimeout(
    supabase.auth.getUser(),
    SUPA_TIMEOUT_MS + 1000,
    'supabase_getUser'
  )

  const user = data?.user
  if (error || !user) return null

  const selectResult = await withTimeout<QueryResult<{ id: string }>>(
    pool.query(
      `
      SELECT id
      FROM users
      WHERE id = $1 OR email = $2
      LIMIT 1
      `,
      [user.id, user.email]
    ),
    DB_TIMEOUT_MS,
    'db_select_user'
  )

  if (selectResult.rows.length > 0) {
    // ✅ Si el usuario ya existe (por ID o por email), usamos el ID de la base de datos
    // Esto permite que si cambiamos el ID en la BD (migración), el backend use el nuevo ID
    // aunque el token de Supabase siga teniendo el ID viejo.
    user.id = selectResult.rows[0].id
  } else {
    const meta = (user.user_metadata || {}) as Record<string, unknown>

    const companyId = meta.company_id ?? meta.companyId ?? 'company_mt_agencia'
    const role = meta.role ?? meta.user_type ?? 'cliente'
    const name = meta.name ?? meta.full_name ?? user.email?.split('@')[0] ?? 'Usuario'

    await withTimeout<QueryResult>(
      pool.query(
        `
        INSERT INTO users (
          id,
          email,
          name,
          user_type,
          company_id,
          is_active,
          created_at
        )
        VALUES ($1, $2, $3, $4, $5, true, NOW())
        ON CONFLICT (email) DO NOTHING
        `,
        [user.id, user.email, name, role, companyId]
      ),
      DB_TIMEOUT_MS,
      'db_insert_user'
    )
  }

  return user
}
