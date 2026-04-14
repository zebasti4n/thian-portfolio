/**
 * LinkedIn OAuth Callback Handler
 * Exchanges code for tokens and redirects to organization selection
 */

import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { linkedInClient } from '@/lib/linkedin/client'

export async function GET(request: NextRequest) {
    const { searchParams } = new URL(request.url)
    const code = searchParams.get('code')
    const error = searchParams.get('error')
    const state = searchParams.get('state')

    const cookieStore = await cookies()
    const storedState = cookieStore.get('linkedin_oauth_state')?.value
    const clientId = cookieStore.get('linkedin_oauth_client_id')?.value

    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'

    if (error) {
        console.error('LinkedIn OAuth Error:', error)
        return NextResponse.redirect(`${baseUrl}/es/dashboard/clients/${clientId}?linkedin_error=${error}`)
    }

    if (!code || !state) {
        return NextResponse.redirect(`${baseUrl}/es/dashboard/clients/${clientId}?linkedin_error=invalid_request`)
    }

    // Validate state
    if (state !== storedState) {
        return NextResponse.redirect(`${baseUrl}/es/dashboard/clients/${clientId}?linkedin_error=csrf_violation`)
    }

    try {
        // Exchange code for token
        const tokenData = await linkedInClient.exchangeCodeForToken(code)

        // Store token in cookie for the next step (Selection)
        cookieStore.set('linkedin_access_token', tokenData.access_token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: 600 // 10 minutes
        })

        // Redirect to Organization Selection Page
        // Note: New page we need to create
        return NextResponse.redirect(`${baseUrl}/es/dashboard/clients/${clientId}/select-linkedin-org`)

    } catch (err) {
        console.error('LinkedIn Callback Error:', err)
        return NextResponse.redirect(`${baseUrl}/es/dashboard/clients/${clientId}?linkedin_error=token_exchange`)
    }
}
