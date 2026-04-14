/**
 * Office 365 OAuth Callback Route
 * Handles the redirect from Microsoft after user authorizes the app
 */

import { NextRequest, NextResponse } from 'next/server'
import { getUserFromRequest } from '@/lib/supabase/server'
import { exchangeCodeForTokens, saveOAuthTokens } from '@/lib/office365'

export async function GET(request: NextRequest) {
    const { searchParams } = new URL(request.url)
    const code = searchParams.get('code')
    const error = searchParams.get('error')

    const baseUrl = process.env.OAUTH_REDIRECT_BASE ||
        (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000')

    if (error) {
        console.error('Office 365 OAuth error:', error)
        return NextResponse.redirect(`${baseUrl}/dashboard/agenda/admin/config?error=oauth_denied`)
    }

    if (!code) {
        return NextResponse.redirect(`${baseUrl}/dashboard/agenda/admin/config?error=no_code`)
    }

    try {
        const user = await getUserFromRequest()

        if (!user) {
            console.error('[O365 Callback] No user found in request')
            return NextResponse.redirect(`${baseUrl}/login?error=unauthorized`)
        }

        const redirectUri = `${baseUrl}/api/agenda/admin/office365/callback`
        console.log('[O365 Callback] Exchanging code for tokens...')
        console.log('[O365 Callback] redirectUri:', redirectUri)
        console.log('[O365 Callback] MICROSOFT_CLIENT_ID present:', !!process.env.MICROSOFT_CLIENT_ID)
        console.log('[O365 Callback] MICROSOFT_CLIENT_SECRET present:', !!process.env.MICROSOFT_CLIENT_SECRET)
        console.log('[O365 Callback] MICROSOFT_TENANT_ID:', process.env.MICROSOFT_TENANT_ID)

        const tokens = await exchangeCodeForTokens(code, redirectUri)

        await saveOAuthTokens(user.id, tokens)

        return NextResponse.redirect(`${baseUrl}/dashboard/agenda/admin/config?success=connected`)
    } catch (error: any) {
        console.error('[O365 Callback] Token exchange FAILED')
        console.error('[O365 Callback] Error message:', error?.message)
        console.error('[O365 Callback] Full error:', JSON.stringify(error, null, 2))
        return NextResponse.redirect(`${baseUrl}/dashboard/agenda/admin/config?error=token_exchange_failed`)
    }
}
