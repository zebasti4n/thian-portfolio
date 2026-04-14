import { NextResponse } from 'next/server'

import { isHexColor, normalizeBranding, type GlobalBranding } from '@/lib/branding'
import { pool } from '@/lib/server/db'
import { getUserFromRequest } from '@/lib/supabase/server'
import {
  getGlobalBranding,
  saveGlobalBranding,
} from '@/lib/server/system-branding'

export const runtime = 'nodejs'

const ADMIN_ROLES = ['administrador', 'admin', 'super_admin', 'agency_admin', 'company_admin']

type AdminCheck =
  | { ok: true; userId: string }
  | { ok: false; status: number; error: string }

async function requireAdmin(): Promise<AdminCheck> {
  const authUser = await getUserFromRequest()

  if (!authUser) {
    return { ok: false, status: 401, error: 'Unauthorized' }
  }

  const { rows } = await pool.query<{ user_type: string }>(
    'SELECT user_type FROM users WHERE id = $1 LIMIT 1',
    [authUser.id]
  )

  const userType = String(rows[0]?.user_type || '').toLowerCase()
  if (!ADMIN_ROLES.includes(userType)) {
    return { ok: false, status: 403, error: 'Forbidden' }
  }

  return { ok: true, userId: authUser.id }
}

function validateBrandingPayload(payload: Partial<GlobalBranding>) {
  if (!payload.appName || payload.appName.trim().length < 2 || payload.appName.trim().length > 80) {
    return 'App name must be between 2 and 80 characters'
  }

  if (!payload.logoUrl || !payload.logoUrl.trim()) {
    return 'Logo URL is required'
  }

  if (!isHexColor(payload.primaryColor || '')) {
    return 'Primary color must be a valid hex color'
  }

  if (!isHexColor(payload.secondaryColor || '')) {
    return 'Secondary color must be a valid hex color'
  }

  if (!isHexColor(payload.tertiaryColor || '')) {
    return 'Tertiary color must be a valid hex color'
  }

  return null
}

export async function GET() {
  try {
    const auth = await requireAdmin()
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status })
    }

    const branding = await getGlobalBranding()
    return NextResponse.json(branding)
  } catch (error) {
    console.error('Error loading system branding:', error)
    return NextResponse.json({ error: 'Failed to load system branding' }, { status: 500 })
  }
}

export async function PUT(request: Request) {
  try {
    const auth = await requireAdmin()
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status })
    }

    const body = await request.json()
    const validationError = validateBrandingPayload(body)

    if (validationError) {
      return NextResponse.json({ error: validationError }, { status: 400 })
    }

    const branding = normalizeBranding(body)
    const savedBranding = await saveGlobalBranding(branding)

    return NextResponse.json(savedBranding)
  } catch (error) {
    console.error('Error updating system branding:', error)
    return NextResponse.json({ error: 'Failed to update system branding' }, { status: 500 })
  }
}
