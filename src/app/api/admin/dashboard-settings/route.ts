import { NextRequest, NextResponse } from 'next/server'
import { getUserFromRequest } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

export const runtime = 'nodejs'

async function checkAdminPermissions() {
  const user = await getUserFromRequest()
  if (!user) {
    return { authorized: false, error: 'Unauthorized' }
  }

  const role = (user.user_metadata?.role || '').toLowerCase()
  const adminRoles = [
    'super_admin',
    'agency_admin',
    'company_admin',
    'admin',
    'administrador',
  ]

  if (!adminRoles.includes(role)) {
    return { authorized: false, error: 'Insufficient permissions' }
  }

  const companyId = user.user_metadata?.company_id
  if (!companyId) {
    return { authorized: false, error: 'Company not found for user' }
  }

  return {
    authorized: true,
    user,
    userId: user.id,
    companyId,
  }
}

export async function GET(_request: NextRequest) {
  const authCheck = await checkAdminPermissions()
  if (!authCheck.authorized) {
    return NextResponse.json({ error: authCheck.error }, { status: 401 })
  }

  const { companyId } = authCheck

  try {
    const { data: company, error } = await supabaseAdmin
      .from('companies')
      .select('settings, subscription')
      .eq('id', companyId)
      .single()

    if (error) {
      console.error('❌ Error fetching company settings:', error)
      return NextResponse.json(
        { error: 'Failed to fetch dashboard settings' },
        { status: 500 }
      )
    }

    const settings = [
      {
        id: 'enable_sales_crm',
        category: 'General',
        name: 'Enable Sales CRM',
        description: 'Allow access to sales pipeline and deal management',
        type: 'boolean',
        value: company.settings?.features?.enableSalesCRM ?? true,
        defaultValue: true,
      },
      {
        id: 'enable_tickets',
        category: 'General',
        name: 'Enable Support Tickets',
        description: 'Allow access to support ticket system',
        type: 'boolean',
        value: company.settings?.features?.enableTickets ?? true,
        defaultValue: true,
      },
      {
        id: 'enable_analytics',
        category: 'General',
        name: 'Enable Marketing Analytics',
        description: 'Allow access to marketing channels and analytics',
        type: 'boolean',
        value: company.settings?.features?.enableAnalytics ?? true,
        defaultValue: true,
      },
      {
        id: 'enable_mcp',
        category: 'General',
        name: 'Enable MCP Integration',
        description: 'Allow Model Context Protocol integrations',
        type: 'boolean',
        value: company.settings?.features?.enableMCP ?? false,
        defaultValue: false,
      },
      {
        id: 'timezone',
        category: 'Localization',
        name: 'Default Timezone',
        description: 'Default timezone for all users',
        type: 'select',
        value: company.settings?.timezone ?? 'UTC',
        defaultValue: 'UTC',
        options: [
          'UTC',
          'America/New_York',
          'America/Los_Angeles',
          'Europe/London',
          'Europe/Paris',
          'Asia/Tokyo',
        ],
      },
      {
        id: 'currency',
        category: 'Localization',
        name: 'Default Currency',
        description: 'Default currency for financial data',
        type: 'select',
        value: company.settings?.currency ?? 'USD',
        defaultValue: 'USD',
        options: ['USD', 'EUR', 'GBP', 'JPY', 'CAD', 'AUD'],
      },
      {
        id: 'max_users',
        category: 'Subscription',
        name: 'Maximum Users',
        description: 'Maximum number of users allowed',
        type: 'number',
        value: company.subscription?.maxUsers ?? 10,
        defaultValue: 10,
      },
      {
        id: 'max_customers',
        category: 'Subscription',
        name: 'Maximum Customers',
        description: 'Maximum number of customers allowed',
        type: 'number',
        value: company.subscription?.maxCustomers ?? 100,
        defaultValue: 100,
      },
    ]

    return NextResponse.json({ settings })
  } catch (err) {
    console.error('💥 GET dashboard-settings error:', err)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  const authCheck = await checkAdminPermissions()
  if (!authCheck.authorized) {
    return NextResponse.json({ error: authCheck.error }, { status: 401 })
  }

  const { companyId, userId } = authCheck

  try {
    const body = await request.json()
    const { settingId, value } = body

    if (!settingId || value === undefined) {
      return NextResponse.json(
        { error: 'Setting ID and value are required' },
        { status: 400 }
      )
    }

    const { data: company, error: fetchError } = await supabaseAdmin
      .from('companies')
      .select('settings, subscription')
      .eq('id', companyId)
      .single()

    if (fetchError) {
      console.error('❌ Error fetching company:', fetchError)
      return NextResponse.json(
        { error: 'Failed to fetch company settings' },
        { status: 500 }
      )
    }

    let updatedSettings = { ...(company.settings || {}) }
    let updatedSubscription = { ...(company.subscription || {}) }

    switch (settingId) {
      case 'enable_sales_crm':
        updatedSettings.features = {
          ...(updatedSettings.features || {}),
          enableSalesCRM: value,
        }
        break
      case 'enable_tickets':
        updatedSettings.features = {
          ...(updatedSettings.features || {}),
          enableTickets: value,
        }
        break
      case 'enable_analytics':
        updatedSettings.features = {
          ...(updatedSettings.features || {}),
          enableAnalytics: value,
        }
        break
      case 'enable_mcp':
        updatedSettings.features = {
          ...(updatedSettings.features || {}),
          enableMCP: value,
        }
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
        return NextResponse.json(
          { error: 'Unknown setting ID' },
          { status: 400 }
        )
    }

    const { error: updateError } = await supabaseAdmin
      .from('companies')
      .update({
        settings: updatedSettings,
        subscription: updatedSubscription,
        updated_at: new Date().toISOString(),
      })
      .eq('id', companyId)

    if (updateError) {
      console.error('❌ Error updating settings:', updateError)
      return NextResponse.json(
        { error: 'Failed to update settings' },
        { status: 500 }
      )
    }

    await supabaseAdmin.from('activity_logs').insert({
      company_id: companyId,
      user_id: userId,
      action: 'settings_updated',
      entity_type: 'company',
      entity_id: companyId,
      details: {
        setting_id: settingId,
        new_value: value,
      },
    })

    return NextResponse.json({
      message: 'Setting updated successfully',
      settingId,
      value,
    })
  } catch (err) {
    console.error('💥 PUT dashboard-settings error:', err)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
