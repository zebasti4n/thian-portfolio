import { NextResponse } from 'next/server'
import { getUserFromRequest } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

export async function GET() {
    try {
        const user = await getUserFromRequest()
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        // Get company_id from metadata or query user profile if needed
        // getUserFromRequest ensures the user exists in DB and syncs metadata, 
        // but let's be sure to get the company_id that is linked to the user.

        // Check if user has company_id in metadata
        let companyId = user.user_metadata?.company_id

        // Fallback: Query the user record to be sure
        if (!companyId) {
            const { data: userData } = await supabaseAdmin
                .from('users')
                .select('company_id')
                .eq('id', user.id)
                .single()
            companyId = userData?.company_id
        }

        if (!companyId) {
            return NextResponse.json({ error: 'No company assigned to user' }, { status: 400 })
        }

        // Fetch Company Analytics Config
        const { data: company, error } = await supabaseAdmin
            .from('companies')
            .select('name, ga4_property_id, gsc_domain, google_ads_id, meta_ad_account_id')
            .eq('id', companyId)
            .single()

        if (error || !company) {
            console.error('Error fetching company config:', error)
            return NextResponse.json({ error: 'Company not found' }, { status: 404 })
        }

        return NextResponse.json({ config: company })

    } catch (err: any) {
        console.error('Error in GET /api/analytics/config:', err)
        return NextResponse.json(
            { error: 'Internal Server Error' },
            { status: 500 }
        )
    }
}
