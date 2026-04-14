// src/app/api/debug/auth/route.ts
export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { shouldAuthDebug } from '@/lib/auth/cookieConfig'

export async function GET(req: NextRequest) {
  const sbCookies = req.cookies
    .getAll()
    .filter(c => c.name.startsWith('sb-'))
    .map(c => ({ name: c.name, len: c.value?.length ?? 0 }))

  const payload = {
    ok: true,
    now: new Date().toISOString(),
    host: req.headers.get('host'),
    origin: req.headers.get('origin'),
    x_forwarded_proto: req.headers.get('x-forwarded-proto'),
    cookie_header_len: (req.headers.get('cookie') || '').length,
    sbCookies,
    debugEnabled: shouldAuthDebug(),
  }

  // CORS básico para que lo puedas llamar desde front si quieres
  const res = NextResponse.json(payload)
  res.headers.set('Access-Control-Allow-Origin', req.headers.get('origin') || '*')
  res.headers.set('Access-Control-Allow-Credentials', 'true')
  res.headers.set('Vary', 'Origin')

  return res
}
