import { NextResponse } from 'next/server'
import { google } from 'googleapis'

export async function GET() {
    const oauth2Client = new google.auth.OAuth2(
        process.env.GOOGLE_CLIENT_ID,
        process.env.GOOGLE_CLIENT_SECRET,
        'http://localhost:3000/api/auth/google/callback'
    )

    const scopes = [
        'https://www.googleapis.com/auth/analytics.readonly',
        'https://www.googleapis.com/auth/webmasters.readonly', // Search Console
        'https://www.googleapis.com/auth/userinfo.email'
    ]

    const url = oauth2Client.generateAuthUrl({
        access_type: 'offline', // Crucial for Refresh Token
        scope: scopes,
        prompt: 'consent' // Force consent to ensure we get refresh_token every time
    })

    return NextResponse.redirect(url)
}
