import { NextRequest, NextResponse } from 'next/server';
import { getUserFromRequest } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin'

// Check if user has admin permissions
async function checkAdminPermissions(request: NextRequest) {
  const user = await getUserFromRequest();
  if (!user) {
    return { authorized: false, error: 'Unauthorized' };
  }

  const adminRoles = ['super_admin', 'agency_admin', 'company_admin'];
  if (!adminRoles.includes(user.userType)) {
    return { authorized: false, error: 'Insufficient permissions' };
  }

  return { authorized: true, user };
}

// GET /api/admin/personalization - Get personalization settings
export async function GET(request: NextRequest) {
  // Check if Supabase is available
  if (!supabaseAdmin) {
    console.error('❌ Supabase client not initialized - check environment variables');
    return NextResponse.json({ error: 'Database connection error' }, { status: 500 });
  }

  const authCheck = await checkAdminPermissions(request);
  if (!authCheck.authorized) {
    return NextResponse.json({ error: authCheck.error }, { status: 401 });
  }

  const { user } = authCheck;
  if (!user) {
    return NextResponse.json({ error: 'User not found' }, { status: 401 });
  }

  console.log('🎨 Fetching personalization settings for company:', user.companyId);

  try {
    // For now, return default personalization settings from companies table
    // TODO: Create personalization_settings table for custom user preferences
    const { data: company, error: companyError } = await supabaseAdmin
      .from('companies')
      .select('name, settings')
      .eq('id', user.companyId)
      .single();

    if (companyError) {
      console.error('❌ Database error fetching company:', companyError);
      return NextResponse.json({
        error: 'Failed to fetch personalization settings',
        details: companyError.message
      }, { status: 500 });
    }

    // Return default personalization based on company settings
    const settings = [
      {
        id: 'primary_color',
        category: 'theme',
        setting: 'primaryColor',
        value: company?.settings?.theme?.primaryColor || '#3b82f6',
        isGlobal: true
      },
      {
        id: 'dark_mode',
        category: 'theme',
        setting: 'darkMode',
        value: company?.settings?.theme?.darkMode || false,
        isGlobal: true
      },
      {
        id: 'company_logo',
        category: 'branding',
        setting: 'companyLogo',
        value: company?.settings?.branding?.logo || '/logo.png',
        isGlobal: true
      },
      {
        id: 'company_name',
        category: 'branding',
        setting: 'companyName',
        value: company?.name || 'Company',
        isGlobal: true
      },
      {
        id: 'sidebar_collapsed',
        category: 'layout',
        setting: 'sidebarCollapsed',
        value: false,
        isGlobal: false
      }
    ];

    console.log(`✅ Retrieved ${settings.length} personalization settings`);
    return NextResponse.json({ settings });

  } catch (error) {
    console.error('❌ Error fetching personalization settings:', error);
    return NextResponse.json({
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

// PUT /api/admin/personalization - Update personalization settings
export async function PUT(request: NextRequest) {
  const authCheck = await checkAdminPermissions(request);
  if (!authCheck.authorized) {
    return NextResponse.json({ error: authCheck.error }, { status: 401 });
  }

  const { user } = authCheck;
  if (!user) {
    return NextResponse.json({ error: 'User not found' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { settingId, value, isGlobal, userId } = body;

    if (!settingId || value === undefined) {
      return NextResponse.json({ error: 'Setting ID and value are required' }, { status: 400 });
    }

    // Check if setting exists
    const { data: existingSetting, error: fetchError } = await supabaseAdmin
      .from('personalization_settings')
      .select('*')
      .eq('id', settingId)
      .eq('company_id', user.companyId)
      .single();

    if (fetchError && fetchError.code !== 'PGRST116') { // PGRST116 is "not found"
      console.error('Error fetching setting:', fetchError);
      return NextResponse.json({ error: 'Failed to fetch setting' }, { status: 500 });
    }

    const settingData = {
      setting_value: value,
      user_id: isGlobal ? null : userId,
      updated_at: new Date().toISOString()
    };

    if (existingSetting) {
      // Update existing setting
      const { error: updateError } = await supabaseAdmin
        .from('personalization_settings')
        .update(settingData)
        .eq('id', settingId)
        .eq('company_id', user.companyId);

      if (updateError) {
        console.error('Error updating setting:', updateError);
        return NextResponse.json({ error: 'Failed to update setting' }, { status: 500 });
      }
    } else {
      // Create new setting (this would require additional fields like category and setting_key)
      return NextResponse.json({ error: 'Setting not found and creation not implemented' }, { status: 404 });
    }

    // Log the activity
    await supabaseAdmin.from('activity_logs').insert({
      company_id: user.companyId,
      user_id: user.userId,
      action: 'personalization_updated',
      entity_type: 'personalization_setting',
      entity_id: settingId,
      details: {
        setting_id: settingId,
        new_value: value,
        is_global: isGlobal
      }
    });

    return NextResponse.json({
      message: 'Personalization setting updated successfully',
      settingId,
      value
    });

  } catch (error) {
    console.error('Error updating personalization settings:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST /api/admin/personalization - Create new personalization setting
export async function POST(request: NextRequest) {
  const authCheck = await checkAdminPermissions(request);
  if (!authCheck.authorized) {
    return NextResponse.json({ error: authCheck.error }, { status: 401 });
  }

  const { user } = authCheck;
  if (!user) {
    return NextResponse.json({ error: 'User not found' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { category, settingKey, value, isGlobal, userId } = body;

    if (!category || !settingKey || value === undefined) {
      return NextResponse.json({ error: 'Category, setting key, and value are required' }, { status: 400 });
    }

    // Create new personalization setting
    const { data: newSetting, error: insertError } = await supabaseAdmin
      .from('personalization_settings')
      .insert({
        company_id: user.companyId,
        user_id: isGlobal ? null : userId,
        category,
        setting_key: settingKey,
        setting_value: value,
        created_by: user.userId
      })
      .select()
      .single();

    if (insertError) {
      console.error('Error creating setting:', insertError);
      return NextResponse.json({ error: 'Failed to create setting' }, { status: 500 });
    }

    // Log the activity
    await supabaseAdmin.from('activity_logs').insert({
      company_id: user.companyId,
      user_id: user.userId,
      action: 'personalization_created',
      entity_type: 'personalization_setting',
      entity_id: newSetting.id,
      details: {
        category,
        setting_key: settingKey,
        value,
        is_global: isGlobal
      }
    });

    return NextResponse.json({
      message: 'Personalization setting created successfully',
      setting: {
        id: newSetting.id,
        category: newSetting.category,
        setting: newSetting.setting_key,
        value: newSetting.setting_value,
        isGlobal: !newSetting.user_id
      }
    }, { status: 201 });

  } catch (error) {
    console.error('Error creating personalization setting:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
