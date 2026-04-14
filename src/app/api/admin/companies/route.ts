import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { authorizeMenuAccess } from '@/lib/server/dashboard-menu-permissions'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET() {
  const auth = await authorizeMenuAccess({
    menuKeys: ['user_mgmt', 'module_admin'],
    required: 'VER',
  })
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status })
  }

  try {
    const { data, error } = await supabase
      .from('companies')
      .select('id, name, ga4_property_id, gsc_domain, google_ads_id, meta_ad_account_id')
      .order('name', { ascending: true })

    if (error) throw error

    return NextResponse.json({ companies: data || [] })
  } catch (err: any) {
    console.error('Error en GET /api/admin/companies:', err)
    return NextResponse.json(
      { error: 'Error al obtener compañías.' },
      { status: 500 }
    )
  }
}
