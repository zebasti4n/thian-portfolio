/**
 * LinkedIn OAuth Initiation Endpoint
 * Redirects user to LinkedIn Login dialog
 */

import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { linkedInClient } from '@/lib/linkedin/client'

export async function GET(request: NextRequest) {
    const { searchParams } = new URL(request.url)
    const clientId = searchParams.get('clientId')

    if (!clientId) {
        return NextResponse.json({ error: 'clientId is required' }, { status: 400 })
    }

    // Generate random state for CSRF protection
    const state = crypto.randomUUID()

    // Store state and clientId in cookie for callback validation
    const cookieStore = await cookies()
    cookieStore.set('linkedin_oauth_state', state, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 600 // 10 minutes
    })

    cookieStore.set('linkedin_oauth_client_id', clientId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 600
    })

    const authUrl = linkedInClient.getAuthUrl(state)

    return NextResponse.redirect(authUrl)
}
