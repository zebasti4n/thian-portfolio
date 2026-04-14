import { NextResponse } from 'next/server'
import { google } from 'googleapis'
import { supabaseAdmin } from '@/lib/supabase/admin'

// Use dedicated OAuth base URL for production, with fallbacks
function getBaseUrl(): string {
    if (process.env.OAUTH_REDIRECT_BASE) {
        return process.env.OAUTH_REDIRECT_BASE
    }
    if (process.env.VERCEL_URL) {
        return `https://${process.env.VERCEL_URL}`
    }
    return 'http://localhost:3000'
}

export async function GET(request: Request) {
    const { searchParams } = new URL(request.url)
    const code = searchParams.get('code')
    const error = searchParams.get('error')
    const stateParam = searchParams.get('state')

    const baseUrl = getBaseUrl()

    if (error) {
        return NextResponse.redirect(`${baseUrl}/dashboard/admin?error=google_auth_denied`)
    }

    if (!code) {
        return NextResponse.json({ error: 'No code provided' }, { status: 400 })
    }

    try {
        // Parse State to get client/company context
        let targetClientId: string | null = null
        let companyId: string | null = null

        if (stateParam) {
            try {
                const state = JSON.parse(decodeURIComponent(stateParam))
                targetClientId = state.clientId
                companyId = state.companyId
            } catch (e) {
                console.error('[GoogleCallback] Error parsing state:', e)
            }
        }

        console.log('[GoogleCallback] Init', { targetClientId, companyId })

        // We need either a clientId or companyId to save the token
        if (!targetClientId && !companyId) {
            console.error('[GoogleCallback] No client or company context in state')
            return NextResponse.redirect(`${baseUrl}/dashboard/admin?error=no_company_context`)
        }

        // 2. Exchange Code for Tokens
        const redirectUri = `${baseUrl}/api/auth/google/callback`
        const oauth2Client = new google.auth.OAuth2(
            process.env.GOOGLE_CLIENT_ID,
            process.env.GOOGLE_CLIENT_SECRET,
            redirectUri
        )

        const { tokens } = await oauth2Client.getToken(code)

        // 3. Save to Database
        const dbPayload: any = {
            provider: 'google',
            access_token: tokens.access_token,
            refresh_token: tokens.refresh_token,
            expires_at: tokens.expiry_date,
            scope: tokens.scope,
            updated_at: new Date().toISOString()
        }

        // Check if token exists
        let query = supabaseAdmin
            .from('integration_tokens')
            .select('id')
            .eq('provider', 'google')

        if (targetClientId) {
            query = query.eq('client_id', targetClientId)
            dbPayload.client_id = targetClientId
        } else {
            query = query.eq('company_id', companyId)
            dbPayload.company_id = companyId
        }

        const { data: existingData } = await query.maybeSingle()

        let dbOperation
        if (existingData) {
            // Update existing
            dbOperation = supabaseAdmin
                .from('integration_tokens')
                .update(dbPayload)
                .eq('id', existingData.id)
        } else {
            // Insert new
            dbOperation = supabaseAdmin
                .from('integration_tokens')
                .insert(dbPayload)
        }

        const { error: dbError } = await dbOperation

        if (dbError) {
            console.error('DB Token Error:', dbError)
            return NextResponse.redirect(`${baseUrl}/dashboard/admin?error=db_save_failed`)
        }

        console.log('[GoogleCallback] Success! Saved token for:', { companyId, targetClientId })
        return NextResponse.redirect(`${baseUrl}/dashboard/admin?success=google_connected`)

    } catch (err) {
        console.error('OAuth Error:', err)
        return NextResponse.redirect(`${baseUrl}/dashboard/admin?error=auth_failed`)
    }
}

