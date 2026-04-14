import { NextRequest, NextResponse } from 'next/server'
import { getUserFromRequest } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

export const runtime = 'nodejs'

type AppUser = {
  userId: string
  companyId: string
  userType: string
  email?: string | null
  name?: string | null
}

function norm(v: any) {
  return String(v || '').trim().toLowerCase()
}

async function checkAdminPermissions(_request: NextRequest): Promise<
  | { authorized: true; user: AppUser }
  | { authorized: false; error: string }
> {
  const supaUser = await getUserFromRequest()
  if (!supaUser) return { authorized: false, error: 'Unauthorized' }

  const meta = (supaUser.user_metadata || {}) as any

  let userId = supaUser.id
  let companyId: string | null = meta.company_id || meta.companyId || null
  let userType: string | null = meta.user_type || meta.userType || meta.role || null

  if (!companyId || !userType) {
    const { data: dbUser, error } = await supabaseAdmin
      .from('users')
      .select('company_id, user_type')
      .eq('id', userId)
      .maybeSingle()

    if (!error && dbUser) {
      companyId = companyId || (dbUser.company_id as string | null)
      userType = userType || (dbUser.user_type as string | null)
    }
  }

  if (!companyId) return { authorized: false, error: 'Missing company context' }
  if (!userType) return { authorized: false, error: 'Missing user type' }

  const adminRoles = ['super_admin', 'agency_admin', 'company_admin', 'admin', 'administrador']
  if (!adminRoles.includes(norm(userType))) {
    return { authorized: false, error: 'Insufficient permissions' }
  }

  return {
    authorized: true,
    user: {
      userId,
      companyId,
      userType: norm(userType),
      email: supaUser.email ?? null,
      name: meta.name ?? null,
    },
  }
}

export async function PUT(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  const supaUser = await getUserFromRequest()
  if (!supaUser) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const meta = (supaUser.user_metadata || {}) as any
  const roleRaw = String(meta.role || meta.user_type || meta.userType || meta.rol || supaUser?.role || '').toLowerCase()
  const adminRoles = ['admin', 'administrador', 'super_admin', 'agency_admin', 'company_admin']
  const isAdmin = adminRoles.includes(roleRaw)

  if (!isAdmin) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  // Re-run the full checkAdminPermissions to get the AppUser object with companyId and userType
  // This ensures the rest of the function has the necessary 'user' context
  const authCheck = await checkAdminPermissions(request)
  if (!authCheck.authorized) {
    return NextResponse.json({ error: authCheck.error }, { status: 401 })
  }
  const { user } = authCheck

  const settingId = params.id

  console.log('⚙️ Updating dashboard setting:', settingId, 'for company:', user.companyId)

  try {
    if (!supabaseAdmin) {
      console.error('❌ Supabase client not initialized - check environment variables')
      return NextResponse.json({ error: 'Database connection error' }, { status: 500 })
    }

    const body = await request.json()
    const { value } = body

    if (value === undefined) {
      return NextResponse.json({ error: 'Value is required' }, { status: 400 })
    }

    const { data: company, error: fetchError } = await supabaseAdmin
      .from('companies')
      .select('settings, subscription')
      .eq('id', user.companyId)
      .single()

    if (fetchError || !company) {
      console.error('Error fetching company:', fetchError)
      return NextResponse.json({ error: 'Failed to fetch company settings' }, { status: 500 })
    }

    let updatedSettings: any = { ...(company.settings || {}) }
    let updatedSubscription: any = { ...(company.subscription || {}) }

    if (!updatedSettings.features) updatedSettings.features = {}

    switch (settingId) {
      case 'enable_sales_crm':
        updatedSettings.features.enableSalesCRM = value
        break
      case 'enable_tickets':
        updatedSettings.features.enableTickets = value
        break
      case 'enable_analytics':
        updatedSettings.features.enableAnalytics = value
        break
      case 'enable_mcp':
        updatedSettings.features.enableMCP = value
        break
      case 'timezone':
        updatedSettings.timezone = value
        break
      case 'currency':
        updatedSettings.currency = value
        break
      case 'max_users':
        updatedSubscription.maxUsers = value
        break
      case 'max_customers':
        updatedSubscription.maxCustomers = value
        break
      default:
        return NextResponse.json({ error: 'Unknown setting ID' }, { status: 400 })
    }

    const { error: updateError } = await supabaseAdmin
      .from('companies')
      .update({
        settings: updatedSettings,
        subscription: updatedSubscription,
        updated_at: new Date().toISOString(),
      })
      .eq('id', user.companyId)

    if (updateError) {
      console.error('Error updating settings:', updateError)
      return NextResponse.json({ error: 'Failed to update settings' }, { status: 500 })
    }

    const { error: logError } = await supabaseAdmin.from('activity_logs').insert({
      company_id: user.companyId,
      user_id: user.userId,
      action: 'settings_updated',
      entity_type: 'company',
      entity_id: user.companyId,
      details: {
        setting_id: settingId,
        new_value: value,
      },
    })

    if (logError) console.warn('⚠️ activity_logs insert failed:', logError)

    return NextResponse.json({
      message: 'Setting updated successfully',
      settingId,
      value,
    })
  } catch (error) {
    console.error('Error updating dashboard setting:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
