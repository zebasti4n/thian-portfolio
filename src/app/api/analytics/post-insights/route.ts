import { NextRequest, NextResponse } from 'next/server'
import { getUserFromRequest } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

const META_BASE_URL = 'https://graph.facebook.com/v24.0'

// Reactions breakdown type (FB only)
interface ReactionsBreakdown {
    like: number
    love: number
    haha: number
    wow: number
    sad: number
    angry: number
}

interface PostInsights {
    views: number             // Total views (post_media_view)
    engagement: number        // Users who engaged (post_engaged_users)
    clicks: number            // Total clicks (post_clicks)
    videoViewTime?: number    // Total watch time in ms (post_video_view_time) - videos only
    reach?: number            // Unique viewers (IG: reach)
    saved?: number            // Times saved (IG only)
    plays?: number            // Video plays (IG videos/reels)
    reactions?: ReactionsBreakdown  // FB reaction breakdown (like, love, haha, etc.)
}

export async function GET(request: NextRequest) {
    try {
        // 1. Verify user is authenticated
        const user = await getUserFromRequest()
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        // 2. Get query params
        const { searchParams } = new URL(request.url)
        const postId = searchParams.get('postId')
        const platform = searchParams.get('platform') || 'facebook'
        const postType = searchParams.get('postType') || 'photo'  // photo, video, reel, link, status
        const clientId = searchParams.get('cid') || searchParams.get('clientId')

        if (!postId) {
            console.log('Error: Post ID required')
            return NextResponse.json({ error: 'Post ID required' }, { status: 400 })
        }

        console.log(`Fetching insights for Post: ${postId}, Platform: ${platform}, Type: ${postType}`)

        // 3. Get page access token from clients table (same as social route)
        let pageAccessToken: string | null = null

        if (clientId) {
            const { data: client } = await supabaseAdmin
                .from('clients')
                .select('meta_page_access_token')
                .eq('id', clientId)
                .single()

            pageAccessToken = client?.meta_page_access_token || null
            console.log('Found client token:', pageAccessToken ? 'Yes (truncated: ' + pageAccessToken.substring(0, 10) + '...)' : 'No')
        }

        if (!pageAccessToken) {
            // Fallback: Try user's own tokens from profiles table
            const { data: userData } = await supabaseAdmin
                .from('profiles')
                .select('meta_tokens')
                .eq('id', user.id)
                .single()

            if (userData?.meta_tokens) {
                const tokens = typeof userData.meta_tokens === 'string'
                    ? JSON.parse(userData.meta_tokens)
                    : userData.meta_tokens
                pageAccessToken = tokens.pageAccessToken || tokens.access_token || null
                console.log('Found user token:', pageAccessToken ? 'Yes (truncated: ' + pageAccessToken.substring(0, 10) + '...)' : 'No')
            }
        }

        if (!pageAccessToken) {
            console.log('Error: No Meta access token found for client or user')
            return NextResponse.json({ error: 'No Meta access token found' }, { status: 400 })
        }

        const insights: PostInsights = {
            views: 0,
            engagement: 0,
            clicks: 0,
        }

        const insightsUrl = `${META_BASE_URL}/${postId}/insights`

        if (platform === 'facebook') {
            // ============================================
            // FACEBOOK POST INSIGHTS - Updated Nov 2025
            // ============================================
            // STRATEGY: Fetch metrics individually/grouped safely to avoid 400 errors
            // if one metric is not supported for a specific post type.
            // ============================================

            // 1. SAFEST METRICS (Engagement & Clicks) - Should work for almost all posts
            try {
                const safeMetrics = 'post_engaged_users,post_clicks'
                const safeParams = new URLSearchParams({
                    access_token: pageAccessToken,
                    metric: safeMetrics
                })
                const safeRes = await fetch(`${insightsUrl}?${safeParams}`)
                const safeData = await safeRes.json()

                if (safeData.data) {
                    for (const metric of safeData.data) {
                        const value = metric.values?.[0]?.value || 0
                        if (metric.name === 'post_engaged_users') insights.engagement = value
                        if (metric.name === 'post_clicks') insights.clicks = value
                    }
                }
            } catch (e) {
                console.error('FB Safe Metrics Error:', e)
            }

            // 2. VISUALIZATIONS (Try post_media_view first, then views)
            try {
                // Try post_media_view first (Standard for media posts)
                const mediaParams = new URLSearchParams({
                    access_token: pageAccessToken,
                    metric: 'post_media_view'
                })
                const mediaRes = await fetch(`${insightsUrl}?${mediaParams}`)
                const mediaData = await mediaRes.json()

                if (mediaData.data && !mediaData.error) {
                    insights.views = mediaData.data[0]?.values?.[0]?.value || 0
                } else {
                    // Fallback to 'views' (New standard, but might not work on all valid legacy posts)
                    console.log('post_media_view failed, trying views. Error:', mediaData.error?.message)

                    const viewsParams = new URLSearchParams({
                        access_token: pageAccessToken,
                        metric: 'views'
                    })
                    const viewsRes = await fetch(`${insightsUrl}?${viewsParams}`)
                    const viewsData = await viewsRes.json()

                    if (viewsData.data && !viewsData.error) {
                        insights.views = viewsData.data[0]?.values?.[0]?.value || 0
                    }
                }
            } catch (e) {
                console.error('FB Views Metrics Error:', e)
            }

            // 3. VIDEO METRICS (Only if video/reel)
            const isVideo = postType === 'video' || postType === 'reel'
            if (isVideo) {
                try {
                    const videoParams = new URLSearchParams({
                        access_token: pageAccessToken,
                        metric: 'post_video_view_time'
                    })
                    const videoRes = await fetch(`${insightsUrl}?${videoParams}`)
                    const videoData = await videoRes.json()

                    if (videoData.data && !videoData.error) {
                        insights.videoViewTime = videoData.data[0]?.values?.[0]?.value || 0
                    }
                } catch (e) {
                    console.error('FB Video Metrics Error:', e)
                }
            }

            // 4. REACTIONS BREAKDOWN (post_reactions_by_type)
            try {
                const reactionsParams = new URLSearchParams({
                    access_token: pageAccessToken,
                    metric: 'post_reactions_by_type'
                })
                const reactionsRes = await fetch(`${insightsUrl}?${reactionsParams}`)
                const reactionsData = await reactionsRes.json()

                if (reactionsData.data && !reactionsData.error) {
                    const reactionValues = reactionsData.data[0]?.values?.[0]?.value || {}
                    insights.reactions = {
                        like: reactionValues.like || 0,
                        love: reactionValues.love || 0,
                        haha: reactionValues.haha || 0,
                        wow: reactionValues.wow || 0,
                        sad: reactionValues.sad || 0,
                        angry: reactionValues.angry || 0
                    }
                }
            } catch (e) {
                console.error('FB Reactions Metrics Error:', e)
            }
        } else if (platform === 'instagram') {
            // ============================================
            // INSTAGRAM MEDIA INSIGHTS - Updated Nov 2025
            // ============================================
            // STRATEGY: Fetch metrics individually/grouped safely.
            // ============================================

            const isVideoOrReel = postType === 'video' || postType === 'reel' || postType === 'VIDEO' || postType === 'REEL'

            // 1. SAFEST METRICS (Reach & Saved) - Generally available
            try {
                const safeMetrics = 'reach,saved'
                const safeParams = new URLSearchParams({
                    access_token: pageAccessToken,
                    metric: safeMetrics
                })
                const safeRes = await fetch(`${insightsUrl}?${safeParams}`)
                const safeData = await safeRes.json()

                if (safeData.data && !safeData.error) {
                    for (const metric of safeData.data) {
                        const value = metric.values?.[0]?.value || metric.value || 0
                        if (metric.name === 'reach') insights.reach = value
                        if (metric.name === 'saved') insights.saved = value
                    }
                }
            } catch (e) {
                console.error('IG Safe Metrics Error:', e)
            }

            // 2. VIEWS (New metric, might fail on old posts/API versions)
            try {
                const viewsParams = new URLSearchParams({
                    access_token: pageAccessToken,
                    metric: 'views' // Try standard 'views' first
                })
                const viewsRes = await fetch(`${insightsUrl}?${viewsParams}`)
                const viewsData = await viewsRes.json()

                if (viewsData.data && !viewsData.error) {
                    insights.views = viewsData.data[0]?.values?.[0]?.value || viewsData.data[0]?.value || 0
                } else {
                    // Fallback to impressions if views fails
                    console.log('IG views failed, trying impressions. Error:', viewsData.error?.message)
                    const impParams = new URLSearchParams({
                        access_token: pageAccessToken,
                        metric: 'impressions'
                    })
                    const impRes = await fetch(`${insightsUrl}?${impParams}`)
                    const impData = await impRes.json()
                    if (impData.data && !impData.error) {
                        insights.views = impData.data[0]?.values?.[0]?.value || impData.data[0]?.value || 0
                    }
                }
            } catch (e) {
                console.error('IG Views Metrics Error:', e)
            }

            // 3. VIDEO METRICS (Plays - only for videos)
            if (isVideoOrReel) {
                try {
                    const videoParams = new URLSearchParams({
                        access_token: pageAccessToken,
                        metric: 'plays'
                    })
                    const videoRes = await fetch(`${insightsUrl}?${videoParams}`)
                    const videoData = await videoRes.json()

                    if (videoData.data && !videoData.error) {
                        insights.plays = videoData.data[0]?.values?.[0]?.value || videoData.data[0]?.value || 0
                        // If views is 0 but plays has value, use plays as views
                        if (insights.views === 0) insights.views = insights.plays || 0
                    }
                } catch (e) {
                    console.error('IG Video Metrics Error:', e)
                }
            }
        }

        return NextResponse.json(insights)

    } catch (error) {
        console.error('Post insights error:', error)
        return NextResponse.json(
            { error: 'Failed to fetch post insights' },
            { status: 500 }
        )
    }
}
