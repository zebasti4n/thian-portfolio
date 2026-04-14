export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { getUnreadNotifications, markAsRead, markAllAsRead } from '@/lib/notifications'

// Helper for Auth
async function getUser(req: NextRequest) {
    const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
            cookieEncoding: 'raw',
            cookies: {
                getAll() {
                    return req.cookies.getAll()
                },
                setAll(cookies) {
                    // We don't need to set cookies here for just reading
                },
            },
        }
    )
    const { data: { user }, error } = await supabase.auth.getUser()
    if (error || !user) return null
    return user
}

export async function GET(req: NextRequest) {
    try {
        const user = await getUser(req)
        if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

        console.log('[Notifications GET] Fetching for auth user:', user.id, user.email)
        const notifications = await getUnreadNotifications(user.id)
        console.log('[Notifications GET] Found', notifications.length, 'notifications')
        return NextResponse.json({ notifications })
    } catch (err) {
        console.error('[Notifications GET] Fatal error:', err)
        return NextResponse.json({ error: 'Internal Server Error', notifications: [] }, { status: 500 })
    }
}

export async function PUT(req: NextRequest) {
    const user = await getUser(req)
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    try {
        const body = await req.json()
        const { id, all } = body

        if (all) {
            await markAllAsRead(user.id)
        } else if (id) {
            await markAsRead(id)
        }

        return NextResponse.json({ success: true })
    } catch (err) {
        return NextResponse.json({ error: 'Bad Request' }, { status: 400 })
    }
}
