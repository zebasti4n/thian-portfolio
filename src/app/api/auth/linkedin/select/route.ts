/**
 * Select LinkedIn Organization
 * Saves the tokens and organization details to Supabase
 */

import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { supabaseAdmin } from '@/lib/supabase/admin'

export async function POST(request: NextRequest) {
    try {
        const body = await request.json()
        const { clientId, organizationId, organizationName } = body

        if (!clientId || !organizationId) {
            return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
        }

        const cookieStore = await cookies()
        const accessToken = cookieStore.get('linkedin_access_token')?.value

        if (!accessToken) {
            return NextResponse.json({ error: 'Session expired' }, { status: 401 })
        }

        // Update Client in Supabase
        const { error } = await supabaseAdmin
            .from('clients')
            .update({
                linkedin_organization_id: organizationId,
                linkedin_access_token: accessToken,
                // Note: Refresh token logic would go here if we were handling full OAuth 2.0 refresh flow
                updated_at: new Date().toISOString()
            })
            .eq('id', clientId)

        if (error) {
            console.error('Supabase update error:', error)
            return NextResponse.json({ error: 'Database error' }, { status: 500 })
        }

        // Clear cookies
        cookieStore.delete('linkedin_access_token')
        cookieStore.delete('linkedin_oauth_state')
        cookieStore.delete('linkedin_oauth_client_id')

        return NextResponse.json({ success: true })

    } catch (err) {
        console.error('Select Organization API Error:', err)
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
    }
}
