/**
 * Select a specific page and save it to the client
 */

import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

const META_API_VERSION = 'v18.0'
const META_GRAPH_URL = `https://graph.facebook.com/${META_API_VERSION}`

export async function POST(request: NextRequest) {
    const cookieStore = await cookies()
    const userToken = cookieStore.get('meta_oauth_user_token')?.value
    const clientId = cookieStore.get('meta_oauth_client_id')?.value

    if (!userToken || !clientId) {
        return NextResponse.json({ error: 'Session expired. Please restart OAuth flow.' }, { status: 401 })
    }

    try {
        const { pageId } = await request.json()

        if (!pageId) {
            return NextResponse.json({ error: 'pageId is required' }, { status: 400 })
        }

        // Get the specific page's access token and details
        const pagesUrl = `${META_GRAPH_URL}/me/accounts?access_token=${userToken}&fields=id,name,access_token,instagram_business_account`
        const pagesRes = await fetch(pagesUrl)
        const pagesData = await pagesRes.json()

        if (pagesData.error) {
            return NextResponse.json({ error: pagesData.error.message }, { status: 400 })
        }

        const selectedPage = pagesData.data?.find((p: any) => p.id === pageId)

        if (!selectedPage) {
            return NextResponse.json({ error: 'Page not found or not accessible' }, { status: 404 })
        }

        // Get user info
        const meRes = await fetch(`${META_GRAPH_URL}/me?access_token=${userToken}`)
        const meData = await meRes.json()

        // Update client in database
        const { error: updateError } = await supabase
            .from('clients')
            .update({
                meta_page_id: selectedPage.id,
                meta_page_access_token: selectedPage.access_token,
                meta_page_name: selectedPage.name,
                meta_user_id: meData.id,
                meta_connected_at: new Date().toISOString(),
                instagram_account_id: selectedPage.instagram_business_account?.id || null
            })
            .eq('id', clientId)

        if (updateError) {
            console.error('Database update error:', updateError)
            return NextResponse.json({ error: 'Failed to save connection' }, { status: 500 })
        }

        // Clear cookies
        cookieStore.delete('meta_oauth_user_token')
        cookieStore.delete('meta_oauth_client_id')

        return NextResponse.json({
            success: true,
            page: {
                id: selectedPage.id,
                name: selectedPage.name,
                instagramId: selectedPage.instagram_business_account?.id
            }
        })

    } catch (error) {
        console.error('Error selecting page:', error)
        return NextResponse.json({ error: 'Failed to select page' }, { status: 500 })
    }
}
