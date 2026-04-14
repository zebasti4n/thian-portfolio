/**
 * Meta OAuth Initiation Endpoint
 * Redirects user to Facebook Login dialog
 */

import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'

export async function GET(request: NextRequest) {
    const { searchParams } = new URL(request.url)
    const clientId = searchParams.get('clientId')

    if (!clientId) {
        return NextResponse.json({ error: 'clientId is required' }, { status: 400 })
    }

    const appId = process.env.META_APP_ID
    // Use dedicated OAuth base URL for production, with fallbacks
    const baseUrl = process.env.OAUTH_REDIRECT_BASE
        || process.env.VERCEL_URL && `https://${process.env.VERCEL_URL}`
        || 'http://localhost:3000'
    const redirectUri = `${baseUrl}/api/auth/meta/callback`

    if (!appId) {
        return NextResponse.json({ error: 'META_APP_ID not configured' }, { status: 500 })
    }

    // Store clientId in cookie for callback
    const cookieStore = await cookies()
    cookieStore.set('meta_oauth_client_id', clientId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 600 // 10 minutes
    })

    // Required permissions for full page insights
    const permissions = [
        'pages_show_list',
        'pages_read_engagement',
        'pages_read_user_content',
        'read_insights',
        'instagram_basic',
        'instagram_manage_insights',
        'business_management'
    ].join(',')

    // Build Facebook OAuth URL
    const oauthUrl = new URL('https://www.facebook.com/v18.0/dialog/oauth')
    oauthUrl.searchParams.set('client_id', appId)
    oauthUrl.searchParams.set('redirect_uri', redirectUri)
    oauthUrl.searchParams.set('scope', permissions)
    oauthUrl.searchParams.set('response_type', 'code')
    oauthUrl.searchParams.set('state', clientId) // Use clientId as state for CSRF protection

    return NextResponse.redirect(oauthUrl.toString())
}
