// src/lib/auth/cookieConfig.ts
import { NextRequest } from 'next/server'

export function getCookieSecurity(req: NextRequest) {
  const isProd = process.env.NODE_ENV === 'production'

  // Detrás de nginx/proxy esto es LO que manda
  const xfProto = (req.headers.get('x-forwarded-proto') || '').toLowerCase()
  const proto = xfProto || (req.nextUrl?.protocol?.replace(':', '') ?? '')

  // ✅ En producción, SIEMPRE Secure + SameSite=None (cross-site)
  const secure = isProd ? true : proto === 'https'
  const sameSite = (isProd ? 'none' : 'lax') as 'none' | 'lax'

  return { secure, sameSite }
}

export function shouldAuthDebug() {
  return process.env.AUTH_DEBUG === '1' || process.env.AUTH_DEBUG === 'true'
}
