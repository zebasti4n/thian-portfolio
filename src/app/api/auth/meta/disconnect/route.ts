/**
 * Disconnect Meta from a client
 */

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { getUserFromRequest } from '@/lib/supabase/server'

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function POST(request: NextRequest) {
    try {
        // Verify user is authenticated
        const user = await getUserFromRequest()
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const { clientId } = await request.json()

        if (!clientId) {
            return NextResponse.json({ error: 'clientId is required' }, { status: 400 })
        }

        // Clear Meta connection fields
        const { error: updateError } = await supabase
            .from('clients')
            .update({
                meta_page_access_token: null,
                meta_page_name: null,
                meta_user_id: null,
                meta_connected_at: null
            })
            .eq('id', clientId)

        if (updateError) {
            console.error('Database update error:', updateError)
            return NextResponse.json({ error: 'Failed to disconnect' }, { status: 500 })
        }

        return NextResponse.json({ success: true })

    } catch (error) {
        console.error('Error disconnecting Meta:', error)
        return NextResponse.json({ error: 'Failed to disconnect' }, { status: 500 })
    }
}
