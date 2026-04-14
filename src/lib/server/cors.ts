// src/lib/server/cors.ts
import { NextRequest, NextResponse } from 'next/server'

const ALLOWED_ORIGINS = new Set([
  'https://clientes.mt-agencia.com',
  'https://clientes-mt-agencia.netlify.app',
  'https://clientes-staging.mt-agencia.com',
])

export function applyCors(req: NextRequest, res: NextResponse) {
  const origin = req.headers.get('origin')
  if (!origin) return

  // Permite localhost para pruebas
  const isLocal =
    origin.startsWith('http://localhost') ||
    origin.startsWith('http://127.0.0.1')

  const allowed =
    isLocal ||
    ALLOWED_ORIGINS.has(origin) ||
    /^https:\/\/[-a-z0-9]+-clientes-mt-agencia\.netlify\.app$/.test(origin)

  if (!allowed) return

  res.headers.set('Access-Control-Allow-Origin', origin)
  res.headers.set('Access-Control-Allow-Credentials', 'true')
  res.headers.set('Access-Control-Allow-Headers', 'content-type, authorization')
  res.headers.set('Access-Control-Allow-Methods', 'POST,OPTIONS')
  res.headers.set('Vary', 'Origin')
}
