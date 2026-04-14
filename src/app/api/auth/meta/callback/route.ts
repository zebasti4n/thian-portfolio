/**
 * Meta OAuth Callback Handler
 * Exchanges code for tokens and redirects to page selection
 */

import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'

const META_API_VERSION = 'v18.0'
const META_GRAPH_URL = `https://graph.facebook.com/${META_API_VERSION}`

export async function GET(request: NextRequest) {
    const { searchParams } = new URL(request.url)
    const code = searchParams.get('code')
    const error = searchParams.get('error')
    const state = searchParams.get('state') // clientId

    const cookieStore = await cookies()
    const clientId = cookieStore.get('meta_oauth_client_id')?.value || state

    // Use dedicated OAuth base URL for production, with fallbacks
    const baseUrl = process.env.OAUTH_REDIRECT_BASE
        || process.env.VERCEL_URL && `https://${process.env.VERCEL_URL}`
        || 'http://localhost:3000'

    if (error) {
        console.error('Meta OAuth Error:', error)
        return NextResponse.redirect(`${baseUrl}/es/dashboard/clients/${clientId}?meta_error=${error}`)
    }

    if (!code) {
        return NextResponse.redirect(`${baseUrl}/es/dashboard/clients/${clientId}?meta_error=no_code`)
    }

    if (!clientId) {
        return NextResponse.redirect(`${baseUrl}/es/dashboard/clients?meta_error=no_client_id`)
    }

    try {
        const appId = process.env.META_APP_ID!
        const appSecret = process.env.META_APP_SECRET!
        const redirectUri = `${baseUrl}/api/auth/meta/callback`

        // Step 1: Exchange code for short-lived User Access Token
        const tokenUrl = new URL(`${META_GRAPH_URL}/oauth/access_token`)
        tokenUrl.searchParams.set('client_id', appId)
        tokenUrl.searchParams.set('client_secret', appSecret)
        tokenUrl.searchParams.set('redirect_uri', redirectUri)
        tokenUrl.searchParams.set('code', code)

        const tokenRes = await fetch(tokenUrl.toString())
        const tokenData = await tokenRes.json()

        if (tokenData.error) {
            console.error('Token exchange error:', tokenData.error)
            return NextResponse.redirect(`${baseUrl}/es/dashboard/clients/${clientId}?meta_error=token_exchange`)
        }

        const shortLivedToken = tokenData.access_token

        // Step 2: Exchange for long-lived User Access Token (60 days)
        const longLivedUrl = new URL(`${META_GRAPH_URL}/oauth/access_token`)
        longLivedUrl.searchParams.set('grant_type', 'fb_exchange_token')
        longLivedUrl.searchParams.set('client_id', appId)
        longLivedUrl.searchParams.set('client_secret', appSecret)
        longLivedUrl.searchParams.set('fb_exchange_token', shortLivedToken)

        const longLivedRes = await fetch(longLivedUrl.toString())
        const longLivedData = await longLivedRes.json()

        if (longLivedData.error) {
            console.error('Long-lived token error:', longLivedData.error)
            return NextResponse.redirect(`${baseUrl}/es/dashboard/clients/${clientId}?meta_error=long_lived_token`)
        }

        const longLivedUserToken = longLivedData.access_token

        // Store token in cookie for page selection step
        cookieStore.set('meta_oauth_user_token', longLivedUserToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: 600 // 10 minutes
        })

        // Keep clientId for the selection step
        cookieStore.set('meta_oauth_client_id', clientId, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: 600
        })

        // Redirect to page selection UI
        return NextResponse.redirect(`${baseUrl}/es/dashboard/clients/${clientId}/select-meta-page`)

    } catch (err) {
        console.error('Meta OAuth callback error:', err)
        return NextResponse.redirect(`${baseUrl}/es/dashboard/clients/${clientId}?meta_error=unknown`)
    }
}
