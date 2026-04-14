import { NextResponse } from 'next/server'
import { getUserFromRequest } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

export async function DELETE() {
    try {
        // 1. Verify user is authenticated and is admin
        const user = await getUserFromRequest()
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        // Get company ID
        let companyId = user.user_metadata?.company_id
        if (!companyId) {
            const { data: userData } = await supabaseAdmin
                .from('users')
                .select('company_id')
                .eq('id', user.id)
                .single()
            companyId = userData?.company_id
        }

        if (!companyId) {
            return NextResponse.json({ error: 'No company found' }, { status: 400 })
        }

        // 2. Delete the Google token from the database
        const { error: dbError } = await supabaseAdmin
            .from('integration_tokens')
            .delete()
            .eq('company_id', companyId)
            .eq('provider', 'google')

        if (dbError) {
            console.error('Error deleting token:', dbError)
            return NextResponse.json({ error: 'Failed to disconnect' }, { status: 500 })
        }

        return NextResponse.json({ success: true, message: 'Google account disconnected' })

    } catch (error) {
        console.error('Disconnect error:', error)
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
}
