import { NextResponse } from 'next/server'
import { getUserFromRequest } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { authorizeMenuAccess } from '@/lib/server/dashboard-menu-permissions'

export async function GET(request: Request) {
    try {
        const menuAuth = await authorizeMenuAccess({
            menuKeys: ['user_mgmt', 'module_admin'],
            required: 'VER',
        })
        if (!menuAuth.authorized) {
            return NextResponse.json({ error: menuAuth.error }, { status: menuAuth.status })
        }

        // 1. Get User
        const user = await getUserFromRequest()
        if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

        // 2. Get User's Company
        const { data: userData, error: userError } = await supabaseAdmin
            .from('users')
            .select('company_id, companies(name)')
            .eq('id', user.id)
            .single()

        if (userError || !userData?.company_id) {
            return NextResponse.json({ error: 'No company found for user' }, { status: 400 })
        }

        // 3. Check for Google Token
        const { data: googleToken } = await supabaseAdmin
            .from('integration_tokens')
            .select('updated_at, scope, provider, expires_at')
            .eq('company_id', userData.company_id)
            .eq('provider', 'google')
            .maybeSingle()

        // 4. Check for Meta Token (Future proofing)
        const { data: metaToken } = await supabaseAdmin
            .from('integration_tokens')
            .select('updated_at, scope, provider')
            .eq('company_id', userData.company_id)
            .eq('provider', 'meta')
            .maybeSingle()

        const companyName = Array.isArray(userData.companies)
            ? userData.companies[0]?.name
            : (userData.companies as any)?.name

        // Check if Meta is configured via env vars (System User Token)
        const metaConfigured = !!process.env.META_SYSTEM_USER_TOKEN

        return NextResponse.json({
            company_name: companyName,
            google: {
                connected: !!googleToken,
                last_updated: googleToken?.updated_at,
                expires_at: googleToken?.expires_at,
                scope: googleToken?.scope,
                // Valid if we have a token. Expiration logic handled by refresh token flow.
                is_valid: !!googleToken
            },
            meta: {
                connected: metaConfigured,
                configured: metaConfigured,
                last_updated: metaToken?.updated_at || (metaConfigured ? new Date().toISOString() : null)
            }
        })
    } catch (err: any) {
        console.error('Connections API Error:', err)
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
    }
}
