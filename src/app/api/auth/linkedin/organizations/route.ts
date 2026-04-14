/**
 * List User Organizations
 * Fetches the organizations the user provides access to
 */

import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { linkedInClient } from '@/lib/linkedin/client'

export async function GET(request: NextRequest) {
    try {
        const cookieStore = await cookies()
        const accessToken = cookieStore.get('linkedin_access_token')?.value

        if (!accessToken) {
            return NextResponse.json({ error: 'No access token' }, { status: 401 })
        }

        // Fetch user's organizations
        const orgs = await linkedInClient.getUserOrganizations(accessToken)

        return NextResponse.json({ elements: orgs })

    } catch (err) {
        console.error('LinkedIn Organizations API Error:', err)
        return NextResponse.json({ error: 'Failed to fetch organizations' }, { status: 500 })
    }
}
