/**
 * Office 365 OAuth Connection Route
 * GET: Initiates OAuth flow to connect admin's Office 365 calendar
 */

import { NextRequest, NextResponse } from 'next/server'
import { getUserFromRequest } from '@/lib/supabase/server'
import { getAuthorizationUrl } from '@/lib/office365'

export async function GET(request: NextRequest) {
    try {
        const user = await getUserFromRequest()

        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        // Check if user is admin
        const userType = user.user_metadata?.user_type || user.user_metadata?.role
        if (userType !== 'admin' && userType !== 'administrador') {
            return NextResponse.json({ error: 'Only administrators can connect Office 365' }, { status: 403 })
        }

        const baseUrl = process.env.OAUTH_REDIRECT_BASE ||
            (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000')

        const redirectUri = `${baseUrl}/api/agenda/admin/office365/callback`
        const authUrl = getAuthorizationUrl(redirectUri)

        return NextResponse.redirect(authUrl)
    } catch (error) {
        console.error('Office 365 connect error:', error)
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
}
