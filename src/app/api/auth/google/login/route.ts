import { NextResponse } from 'next/server'
import { google } from 'googleapis'

export async function GET(request: Request) {
    const { searchParams } = new URL(request.url)
    const clientId = searchParams.get('clientId')
    const companyId = searchParams.get('companyId')
    const scopeType = searchParams.get('scope')

    // Use dedicated OAuth base URL for production, with fallbacks
    let baseUrl = 'http://localhost:3000'
    if (process.env.OAUTH_REDIRECT_BASE) {
        baseUrl = process.env.OAUTH_REDIRECT_BASE
    } else if (process.env.VERCEL_URL) {
        baseUrl = `https://${process.env.VERCEL_URL}`
    }
    const redirectUri = `${baseUrl}/api/auth/google/callback`

    const oauth2Client = new google.auth.OAuth2(
        process.env.GOOGLE_CLIENT_ID,
        process.env.GOOGLE_CLIENT_SECRET,
        redirectUri
    )

    let scopes = [
        'https://www.googleapis.com/auth/userinfo.email',
        'https://www.googleapis.com/auth/userinfo.profile'
    ]

    // MERGED SCOPES: Request all permissions so the single 'google' token supports everything.
    // This fixes the issue where connecting GMB overwrites Analytics permissions.
    scopes.push(
        'https://www.googleapis.com/auth/analytics.readonly',
        'https://www.googleapis.com/auth/webmasters.readonly',
        'https://www.googleapis.com/auth/business.manage',
        'https://www.googleapis.com/auth/adwords'
    )

    // Encode state to pass clientId and companyId through the OAuth flow
    const state = JSON.stringify({
        clientId: clientId || undefined,
        companyId: companyId || undefined,
        scopeType: scopeType || 'default'
    })

    const url = oauth2Client.generateAuthUrl({
        access_type: 'offline', // Crucial for Refresh Token
        scope: scopes,
        prompt: 'consent', // Force consent to ensure we get refresh_token every time
        state: state
    })

    return NextResponse.redirect(url)
}
