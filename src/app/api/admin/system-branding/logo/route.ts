import { NextResponse } from 'next/server'

import { pool } from '@/lib/server/db'
import { supabaseStorage } from '@/lib/supabase/admin'
import { getUserFromRequest } from '@/lib/supabase/server'

export const runtime = 'nodejs'

const ADMIN_ROLES = ['administrador', 'admin', 'super_admin', 'agency_admin', 'company_admin']
const BRANDING_BUCKET = 'system-branding'
const MAX_FILE_SIZE = 4 * 1024 * 1024
const ALLOWED_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp']

type AdminCheck =
  | { ok: true }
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

  return { ok: true }
}

async function ensureBrandingBucket() {
  const { data: buckets, error } = await supabaseStorage.storage.listBuckets()
  if (error) {
    throw error
  }

  const hasBucket = (buckets || []).some((bucket) => bucket.name === BRANDING_BUCKET)
  if (hasBucket) {
    return
  }

  const { error: createError } = await supabaseStorage.storage.createBucket(BRANDING_BUCKET, {
    public: true,
    fileSizeLimit: MAX_FILE_SIZE,
    allowedMimeTypes: ALLOWED_MIME_TYPES,
  })

  if (createError && !createError.message.toLowerCase().includes('already exists')) {
    throw createError
  }
}

function getFileExtension(file: File) {
  const nameExtension = file.name.split('.').pop()?.toLowerCase()

  if (nameExtension) {
    return nameExtension
  }

  if (file.type === 'image/png') return 'png'
  if (file.type === 'image/jpeg') return 'jpg'
  return 'webp'
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdmin()
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status })
    }

    const formData = await request.formData()
    const file = formData.get('file')

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Logo file is required' }, { status: 400 })
    }

    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      return NextResponse.json({ error: 'Unsupported logo format' }, { status: 400 })
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: 'Logo file is too large' }, { status: 400 })
    }

    await ensureBrandingBucket()

    const extension = getFileExtension(file)
    const objectPath = `logos/logo-${Date.now()}.${extension}`
    const buffer = Buffer.from(await file.arrayBuffer())

    const { error: uploadError } = await supabaseStorage.storage
      .from(BRANDING_BUCKET)
      .upload(objectPath, buffer, {
        contentType: file.type,
        upsert: true,
      })

    if (uploadError) {
      throw uploadError
    }

    const { data } = supabaseStorage.storage
      .from(BRANDING_BUCKET)
      .getPublicUrl(objectPath)

    return NextResponse.json({ logoUrl: data.publicUrl })
  } catch (error) {
    console.error('Error uploading branding logo:', error)
    return NextResponse.json({ error: 'Failed to upload branding logo' }, { status: 500 })
  }
}
