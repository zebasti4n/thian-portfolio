/**
 * Get available pages for a user's token
 * Used for page selection after OAuth
 */

import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'

const META_API_VERSION = 'v18.0'
const META_GRAPH_URL = `https://graph.facebook.com/${META_API_VERSION}`

export async function GET(request: NextRequest) {
    const cookieStore = await cookies()
    const userToken = cookieStore.get('meta_oauth_user_token')?.value

    if (!userToken) {
        return NextResponse.json({ error: 'No token found. Please restart OAuth flow.' }, { status: 401 })
    }

    try {
        // Get user's pages
        const pagesUrl = `${META_GRAPH_URL}/me/accounts?access_token=${userToken}&fields=id,name,access_token,picture,instagram_business_account`
        const pagesRes = await fetch(pagesUrl)
        const pagesData = await pagesRes.json()

        if (pagesData.error) {
            return NextResponse.json({ error: pagesData.error.message }, { status: 400 })
        }

        // Return pages without exposing access tokens
        const pages = (pagesData.data || []).map((page: any) => ({
            id: page.id,
            name: page.name,
            picture: page.picture?.data?.url,
            hasInstagram: !!page.instagram_business_account,
            instagramId: page.instagram_business_account?.id
        }))

        return NextResponse.json({ pages })

    } catch (error) {
        console.error('Error fetching pages:', error)
        return NextResponse.json({ error: 'Failed to fetch pages' }, { status: 500 })
    }
}
