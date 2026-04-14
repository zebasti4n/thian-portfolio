/**
 * Meta Social API Helper
 * Fetches organic content and insights from Facebook Pages and Instagram Business
 * Uses Page Access Token for full insights when available
 */

const META_API_VERSION = 'v18.0'
const META_BASE_URL = `https://graph.facebook.com/${META_API_VERSION}`

interface PostData {
    id: string
    message: string
    createdTime: string
    fullPicture?: string
    type: 'photo' | 'video' | 'link' | 'status' | 'reel'
    likes: number
    comments: number
    shares: number
    views?: number
    reach?: number
    impressions?: number
    videoViews?: number
    videoAvgTimeWatched?: number // Seconds
    videoTotalWatchTime?: number // Seconds
    plays?: number // For Reels
    permalink: string
}

interface DailyInsight {
    date: string
    views: number
    organic: number
    paid: number
    reach: number
}

// New: Content distribution interface
interface ContentDistribution {
    photos: number
    videos: number
    reels: number
    carousels: number
}

// New: Calculated metrics interface
interface CalculatedMetrics {
    engagementRate: number        // (engagement / reach) * 100
    avgEngagementPerPost: number  // engagement / totalPosts
    avgDailyReach: number         // totalReach / days
    postsPerWeek: number          // totalPosts / weeksInRange
    totalPosts: number
    contentDistribution: ContentDistribution
}

// New: Audience Demographics interface (for Instagram - full data)
interface AgeGenderBreakdown {
    ageRange: string  // "18-24", "25-34", "35-44", "45-54", "55-64", "65+"
    female: number    // percentage
    male: number      // percentage
}

interface LocationBreakdown {
    name: string      // City or country name
    percentage: number
}

interface AudienceDemographics {
    totalFollowers: number
    genderSplit: {
        female: number  // percentage
        male: number    // percentage
    }
    ageGender: AgeGenderBreakdown[]
    topCities: LocationBreakdown[]
    topCountries: LocationBreakdown[]
}

// Facebook Demographics (cities/countries only - age/gender removed by Meta in March 2024)
interface FacebookDemographics {
    totalFans: number
    topCities: LocationBreakdown[]
    topCountries: LocationBreakdown[]
}

interface SocialMetrics {
    facebook: {
        pageId: string
        pageName: string
        followers: number
        insights: {
            impressions: number   // Renamed from views for clarity
            reach: number
            engagement: number
            videoViews: number
        }
        calculated: CalculatedMetrics  // New calculated metrics
        demographics: FacebookDemographics | null  // Cities/countries only
        topPosts: PostData[]
        dailyData: DailyInsight[]
    } | null
    instagram: {
        accountId: string
        username: string
        followers: number
        insights: {
            reach: number
            engagement: number
        }
        calculated: CalculatedMetrics  // New calculated metrics
        demographics: AudienceDemographics | null  // New demographics data
        topPosts: PostData[]
        dailyData: DailyInsight[]
    } | null
}

export async function getMetaSocialMetrics(
    pageId: string,
    instagramAccountId: string | null,
    startDate: string,
    endDate: string,
    pageAccessToken?: string // Optional - if provided, use for full insights
): Promise<SocialMetrics> {

    const accessToken = pageAccessToken || process.env.META_SYSTEM_USER_TOKEN

    if (!accessToken) {
        throw new Error('No access token available')
    }

    const result: SocialMetrics = {
        facebook: null,
        instagram: null
    }

    const hasPageToken = !!pageAccessToken

    // ====== FACEBOOK PAGE DATA ======
    if (pageId) {
        try {
            // 1. Get Page Info
            const pageInfoUrl = `${META_BASE_URL}/${pageId}`
            const pageInfoParams = new URLSearchParams({
                access_token: accessToken,
                fields: 'name,followers_count,fan_count'
            })

            const pageInfoRes = await fetch(`${pageInfoUrl}?${pageInfoParams}`)
            const pageInfo = await pageInfoRes.json()

            if (pageInfo.error) {
                console.error('Facebook Page Error:', pageInfo.error)
            } else {
                let insights = {
                    impressions: 0,
                    reach: 0,
                    engagement: 0,
                    videoViews: 0
                }
                const dailyData: DailyInsight[] = []
                const topPosts: PostData[] = []

                // Content distribution tracking
                let contentDistribution: ContentDistribution = {
                    photos: 0,
                    videos: 0,
                    reels: 0,
                    carousels: 0
                }

                // If we have Page Access Token, get page insights
                if (hasPageToken) {
                    try {
                        const metricsConfig = [
                            { name: 'page_impressions', target: 'impressions', buildDaily: true },
                            { name: 'page_impressions_unique', target: 'reach', buildDaily: false },
                            { name: 'page_post_engagements', target: 'engagement', buildDaily: false },
                            { name: 'page_video_views', target: 'videoViews', buildDaily: false }
                        ]

                        for (const config of metricsConfig) {
                            try {
                                const insightUrl = `${META_BASE_URL}/${pageId}/insights/${config.name}`
                                const insightParams = new URLSearchParams({
                                    access_token: accessToken,
                                    period: 'day',
                                    since: startDate,
                                    until: endDate
                                })

                                const insightRes = await fetch(`${insightUrl}?${insightParams}`)
                                const insightData = await insightRes.json()

                                if (insightData.error) {
                                    console.log(`FB ${config.name}: ERROR - ${insightData.error.message}`)
                                    continue
                                }

                                if (insightData.data && insightData.data.length > 0) {
                                    const values = insightData.data[0].values || []
                                    const total = values.reduce((sum: number, v: any) => sum + (v.value || 0), 0)

                                    if (config.target === 'impressions') {
                                        insights.impressions = total
                                    } else if (config.target === 'reach') {
                                        insights.reach = total
                                    } else if (config.target === 'engagement') {
                                        insights.engagement = total
                                    } else if (config.target === 'videoViews') {
                                        insights.videoViews = total
                                    }

                                    if (config.buildDaily) {
                                        values.forEach((v: any) => {
                                            dailyData.push({
                                                date: v.end_time?.split('T')[0] || '',
                                                views: v.value || 0,
                                                organic: v.value || 0,
                                                paid: 0,
                                                reach: 0
                                            })
                                        })
                                    }
                                }
                            } catch (e) {
                                console.log(`FB ${config.name}: EXCEPTION`)
                            }
                        }
                    } catch (e) {
                        console.error('FB Page Insights error:', e)
                    }
                }

                // Get Posts with Detailed Metrics (Reach, Video Time)
                // Note: We fetch basic fields first to avoid errors, then fetch insights for top posts
                const feedUrl = `${META_BASE_URL}/${pageId}/published_posts`

                const feedFields = 'id,message,created_time,full_picture,permalink_url,shares,reactions.summary(total_count),comments.summary(total_count)'

                const feedParams = new URLSearchParams({
                    access_token: accessToken,
                    fields: feedFields,
                    limit: '25'
                })

                const feedRes = await fetch(`${feedUrl}?${feedParams}`)
                const feedData = await feedRes.json()

                if (feedData.data) {
                    for (const post of feedData.data) {
                        const likes = post.reactions?.summary?.total_count || 0
                        const comments = post.comments?.summary?.total_count || 0

                        contentDistribution.photos++

                        topPosts.push({
                            id: post.id,
                            message: post.message || '',
                            createdTime: post.created_time,
                            fullPicture: post.full_picture,
                            type: 'photo', // will update if video
                            likes,
                            comments,
                            shares: post.shares?.count || 0,
                            views: 0,
                            videoViews: 0,
                            reach: 0,
                            permalink: post.permalink_url
                        })
                    }

                    // Sort: Most recent first
                    topPosts.sort((a, b) => new Date(b.createdTime).getTime() - new Date(a.createdTime).getTime())

                    // Fetch insights for the top 5 recent posts only (optimization)
                    const recentPosts = topPosts.slice(0, 5)

                    await Promise.all(recentPosts.map(async (post) => {
                        try {
                            const postInsightsUrl = `${META_BASE_URL}/${post.id}/insights`
                            // metrics: reach, video watch time
                            const metrics = 'post_impressions_unique,post_video_avg_time_watched_seconds,post_video_view_time_organic'

                            const piParams = new URLSearchParams({
                                access_token: accessToken,
                                metric: metrics
                            })

                            const piRes = await fetch(`${postInsightsUrl}?${piParams}`)
                            const piData = await piRes.json()

                            if (piData.data) {
                                let avgWatchTime = 0

                                piData.data.forEach((m: any) => {
                                    const val = m.values?.[0]?.value || 0
                                    if (m.name === 'post_impressions_unique') post.reach = val
                                    if (m.name === 'post_video_avg_time_watched_seconds') {
                                        avgWatchTime = Math.round(val)
                                        post.videoAvgTimeWatched = avgWatchTime
                                    }
                                    if (m.name === 'post_video_view_time_organic') post.videoTotalWatchTime = Math.round(val / 1000)
                                })

                                // Update type if we have watch time
                                if (avgWatchTime > 0) {
                                    post.type = 'video'
                                    contentDistribution.videos++
                                    contentDistribution.photos-- // correction
                                }
                            }
                        } catch (err) {
                            console.log(`FB Post Insight Error (${post.id}):`, err)
                        }
                    }))
                }

                const daysInRange = Math.max(1, dailyData.length || 30)
                const weeksInRange = Math.max(1, daysInRange / 7)
                const totalPosts = topPosts.length

                const calculated: CalculatedMetrics = {
                    engagementRate: insights.reach > 0
                        ? Number(((insights.engagement / insights.reach) * 100).toFixed(2))
                        : 0,
                    avgEngagementPerPost: totalPosts > 0
                        ? Math.round(insights.engagement / totalPosts)
                        : 0,
                    avgDailyReach: Math.round(insights.reach / daysInRange),
                    postsPerWeek: Number((totalPosts / weeksInRange).toFixed(1)),
                    totalPosts,
                    contentDistribution
                }

                const fanCount = pageInfo.followers_count || pageInfo.fan_count || 0

                result.facebook = {
                    pageId,
                    pageName: pageInfo.name || '',
                    followers: fanCount,
                    insights,
                    calculated,
                    demographics: null,
                    topPosts: topPosts.slice(0, 5),
                    dailyData
                }
            }
        } catch (error) {
            console.error('Facebook API Error:', error)
        }
    }

    // ====== INSTAGRAM DATA ======
    if (instagramAccountId) {
        try {
            const igInfoUrl = `${META_BASE_URL}/${instagramAccountId}`
            const igInfoParams = new URLSearchParams({
                access_token: accessToken,
                fields: 'id,username,name,followers_count,media_count,profile_picture_url'
            })

            const igInfoRes = await fetch(`${igInfoUrl}?${igInfoParams}`)
            const igInfo = await igInfoRes.json()

            let igUsername = ''
            let igFollowers = 0

            if (igInfo.error) {
                console.error('Instagram Account Error:', igInfo.error)
                igUsername = instagramAccountId
            } else {
                igUsername = igInfo.username || igInfo.name || instagramAccountId
                igFollowers = igInfo.followers_count || 0
            }

            let insights = {
                reach: 0,
                engagement: 0
            }

            let contentDistribution: ContentDistribution = {
                photos: 0,
                videos: 0,
                reels: 0,
                carousels: 0
            }

            const igDailyData: DailyInsight[] = []
            const igTopPosts: PostData[] = []

            if (hasPageToken) {
                try {
                    const start = new Date(startDate)
                    const end = new Date(endDate)
                    const diffDays = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24))

                    let igStartDate = startDate
                    if (diffDays > 30) {
                        const newStart = new Date(end)
                        newStart.setDate(newStart.getDate() - 29)
                        igStartDate = newStart.toISOString().split('T')[0]
                    }

                    const igInsightsUrl = `${META_BASE_URL}/${instagramAccountId}/insights`
                    const igInsightsParams = new URLSearchParams({
                        access_token: accessToken,
                        metric: 'reach',
                        period: 'day',
                        since: igStartDate,
                        until: endDate
                    })

                    const igInsightsRes = await fetch(`${igInsightsUrl}?${igInsightsParams}`)
                    const igInsightsData = await igInsightsRes.json()

                    if (igInsightsData.data) {
                        igInsightsData.data.forEach((metric: any) => {
                            const values = metric.values || []
                            values.forEach((v: any, idx: number) => {
                                if (metric.name === 'reach') {
                                    insights.reach += v.value || 0

                                    if (!igDailyData[idx]) {
                                        igDailyData[idx] = {
                                            date: v.end_time?.split('T')[0] || '',
                                            views: 0,
                                            organic: v.value || 0,
                                            paid: 0,
                                            reach: v.value || 0
                                        }
                                    } else {
                                        igDailyData[idx].reach = v.value || 0
                                        igDailyData[idx].organic = v.value || 0
                                    }
                                }
                            })
                        })
                    }
                } catch (e) {
                    console.error('IG Insights Error:', e)
                }
            }

            // Get Instagram Media
            const igMediaUrl = `${META_BASE_URL}/${instagramAccountId}/media`
            const igMediaFields = 'id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count'

            const igMediaParams = new URLSearchParams({
                access_token: accessToken,
                fields: igMediaFields,
                limit: '50' // Get more to sort, but only process insights for top few
            })

            const igMediaRes = await fetch(`${igMediaUrl}?${igMediaParams}`)
            const igMediaData = await igMediaRes.json()

            if (igMediaData.data) {
                // Pre-sort by date to process most recent first
                const sortedMedia = igMediaData.data.sort((a: any, b: any) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())

                // Only fetch insights for top 10 most recent posts to save API calls/time
                const recentPosts = sortedMedia.slice(0, 10)

                for (const media of recentPosts) {
                    insights.engagement += (media.like_count || 0) + (media.comments_count || 0)

                    const mediaType = media.media_type?.toUpperCase()
                    const productType = media.media_product_type?.toUpperCase() // REELS or FEED

                    if (mediaType === 'VIDEO' || productType === 'REELS') {
                        contentDistribution.videos++
                    } else if (mediaType === 'CAROUSEL_ALBUM') {
                        contentDistribution.carousels++
                    } else {
                        contentDistribution.photos++
                    }

                    // Fetch individual post insights
                    let reach = 0
                    let plays = 0
                    let impressions = 0
                    let videoAvgWatchTime = 0
                    let videoTotalWatchTime = 0

                    try {
                        let metrics = ''

                        // Determine metrics based on type
                        if (mediaType === 'VIDEO' || productType === 'REELS') {
                            // Reels/Video metrics
                            metrics = 'reach,plays,total_interactions,ig_reels_avg_watch_time,ig_reels_video_view_total_time'
                        } else if (mediaType === 'CAROUSEL_ALBUM') {
                            metrics = 'reach,impressions,total_interactions,carousel_album_impressions'
                        } else {
                            metrics = 'reach,impressions,total_interactions'
                        }

                        // NOTE: 'ig_reels_avg_watch_time' and 'ig_reels_video_view_total_time' require specific scopes and might fail for some counts.
                        // We try to request them.

                        const mediaInsightUrl = `${META_BASE_URL}/${media.id}/insights`
                        const mediaInsightParams = new URLSearchParams({
                            access_token: accessToken,
                            metric: metrics
                        })

                        const miRes = await fetch(`${mediaInsightUrl}?${mediaInsightParams}`)
                        const miData = await miRes.json()

                        if (miData.data) {
                            miData.data.forEach((m: any) => {
                                const val = m.values?.[0]?.value || 0
                                if (m.name === 'reach') reach = val
                                if (m.name === 'plays') plays = val
                                if (m.name === 'impressions') impressions = val
                                if (m.name === 'ig_reels_avg_watch_time') videoAvgWatchTime = Math.round(val / 1000) // ms to seconds? Check docs. Usually ms.
                                if (m.name === 'ig_reels_video_view_total_time') videoTotalWatchTime = Math.round(val / 1000) // ms to seconds
                            })
                        }
                    } catch (err) {
                        console.log(`IG Media Insight Error (${media.id}):`, err)
                    }

                    // For Reels, format type as 'reel' or 'video'
                    const displayType = (mediaType === 'VIDEO' || productType === 'REELS') ? 'video' : 'photo'

                    igTopPosts.push({
                        id: media.id,
                        message: media.caption || '',
                        createdTime: media.timestamp,
                        fullPicture: (mediaType === 'VIDEO' || productType === 'REELS') ? media.thumbnail_url : media.media_url,
                        type: displayType,
                        likes: media.like_count || 0,
                        comments: media.comments_count || 0,
                        shares: 0,
                        views: 0,
                        reach,
                        impressions,
                        plays,
                        videoAvgTimeWatched: videoAvgWatchTime > 0 ? videoAvgWatchTime : undefined,
                        videoTotalWatchTime: videoTotalWatchTime > 0 ? videoTotalWatchTime : undefined,
                        permalink: media.permalink
                    })
                }
            }

            const daysInRange = Math.max(1, igDailyData.length || 30)
            const weeksInRange = Math.max(1, daysInRange / 7)
            const totalPosts = igTopPosts.length

            const calculated: CalculatedMetrics = {
                engagementRate: insights.reach > 0
                    ? Number(((insights.engagement / insights.reach) * 100).toFixed(2))
                    : 0,
                avgEngagementPerPost: totalPosts > 0
                    ? Math.round(insights.engagement / totalPosts)
                    : 0,
                avgDailyReach: Math.round(insights.reach / daysInRange),
                postsPerWeek: Number((totalPosts / weeksInRange).toFixed(1)),
                totalPosts,
                contentDistribution
            }

            let demographics: AudienceDemographics | null = null

            if (hasPageToken && igFollowers >= 100) {
                try {
                    const demoUrl = `${META_BASE_URL}/${instagramAccountId}/insights`
                    const demoParams = new URLSearchParams({
                        access_token: accessToken,
                        metric: 'follower_demographics',
                        period: 'lifetime',
                        metric_type: 'total_value',
                        breakdown: 'age,gender'
                    })

                    const demoRes = await fetch(`${demoUrl}?${demoParams}`)
                    const demoData = await demoRes.json()

                    const ageGender: AgeGenderBreakdown[] = []
                    let totalFemale = 0
                    let totalMale = 0
                    let totalCount = 0

                    if (demoData.data?.[0]?.total_value?.breakdowns?.[0]?.results) {
                        const results = demoData.data[0].total_value.breakdowns[0].results
                        const ageGroups: Record<string, { female: number; male: number }> = {}

                        for (const item of results) {
                            const dims = item.dimension_values || []
                            const value = item.value || 0
                            const age = dims[0]
                            const gender = dims[1]

                            if (!ageGroups[age]) {
                                ageGroups[age] = { female: 0, male: 0 }
                            }

                            if (gender === 'F') {
                                ageGroups[age].female = value
                                totalFemale += value
                            } else if (gender === 'M') {
                                ageGroups[age].male = value
                                totalMale += value
                            }
                            totalCount += value
                        }

                        for (const [age, data] of Object.entries(ageGroups)) {
                            ageGender.push({
                                ageRange: age,
                                female: totalCount > 0 ? Number(((data.female / totalCount) * 100).toFixed(1)) : 0,
                                male: totalCount > 0 ? Number(((data.male / totalCount) * 100).toFixed(1)) : 0
                            })
                        }

                        ageGender.sort((a, b) => {
                            const order = ['13-17', '18-24', '25-34', '35-44', '45-54', '55-64', '65+']
                            return order.indexOf(a.ageRange) - order.indexOf(b.ageRange)
                        })
                    }

                    const cityParams = new URLSearchParams({
                        access_token: accessToken,
                        metric: 'follower_demographics',
                        period: 'lifetime',
                        metric_type: 'total_value',
                        breakdown: 'city'
                    })

                    const cityRes = await fetch(`${demoUrl}?${cityParams}`)
                    const cityData = await cityRes.json()

                    const topCities: LocationBreakdown[] = []
                    if (cityData.data?.[0]?.total_value?.breakdowns?.[0]?.results) {
                        const results = cityData.data[0].total_value.breakdowns[0].results
                        const cityTotal = results.reduce((sum: number, r: any) => sum + (r.value || 0), 0)
                        const sortedResults = [...results].sort((a: any, b: any) => (b.value || 0) - (a.value || 0))

                        for (const item of sortedResults.slice(0, 5)) {
                            topCities.push({
                                name: item.dimension_values?.[0] || 'Unknown',
                                percentage: cityTotal > 0 ? Number(((item.value / cityTotal) * 100).toFixed(1)) : 0
                            })
                        }
                    }

                    const countryParams = new URLSearchParams({
                        access_token: accessToken,
                        metric: 'follower_demographics',
                        period: 'lifetime',
                        metric_type: 'total_value',
                        breakdown: 'country'
                    })

                    const countryRes = await fetch(`${demoUrl}?${countryParams}`)
                    const countryData = await countryRes.json()

                    const topCountries: LocationBreakdown[] = []
                    if (countryData.data?.[0]?.total_value?.breakdowns?.[0]?.results) {
                        const results = countryData.data[0].total_value.breakdowns[0].results
                        const countryTotal = results.reduce((sum: number, r: any) => sum + (r.value || 0), 0)

                        const countryNames: Record<string, string> = {
                            'CO': 'Colombia', 'MX': 'México', 'US': 'Estados Unidos',
                            'ES': 'España', 'AR': 'Argentina', 'CL': 'Chile',
                            'PE': 'Perú', 'EC': 'Ecuador', 'VE': 'Venezuela',
                            'IT': 'Italia', 'BR': 'Brasil', 'DE': 'Alemania',
                            'FR': 'Francia', 'GB': 'Reino Unido', 'CA': 'Canadá',
                            'PA': 'Panamá', 'CR': 'Costa Rica', 'GT': 'Guatemala',
                            'DO': 'Rep. Dominicana', 'BO': 'Bolivia', 'UY': 'Uruguay',
                            'PY': 'Paraguay', 'HN': 'Honduras', 'SV': 'El Salvador',
                            'NI': 'Nicaragua', 'PR': 'Puerto Rico', 'AU': 'Australia'
                        }

                        const sortedResults = [...results].sort((a: any, b: any) => (b.value || 0) - (a.value || 0))

                        for (const item of sortedResults.slice(0, 5)) {
                            const code = item.dimension_values?.[0] || 'Unknown'
                            topCountries.push({
                                name: countryNames[code] || code,
                                percentage: countryTotal > 0 ? Number(((item.value / countryTotal) * 100).toFixed(1)) : 0
                            })
                        }
                    }

                    demographics = {
                        totalFollowers: igFollowers,
                        genderSplit: {
                            female: totalCount > 0 ? Number(((totalFemale / totalCount) * 100).toFixed(1)) : 0,
                            male: totalCount > 0 ? Number(((totalMale / totalCount) * 100).toFixed(1)) : 0
                        },
                        ageGender,
                        topCities,
                        topCountries
                    }

                } catch (e) {
                    console.error('IG Demographics Error:', e)
                }
            }

            result.instagram = {
                accountId: instagramAccountId,
                username: igUsername,
                followers: igFollowers,
                insights,
                calculated,
                demographics,
                topPosts: igTopPosts.slice(0, 5),
                dailyData: igDailyData
            }
        } catch (error) {
            console.error('Instagram API Error:', error)
        }
    }

    return result
}

export interface FacebookReview {
    created_time: string
    recommendation_type: 'positive' | 'negative'
    review_text?: string
    reviewer: {
        name: string
        id: string
    }
    rating?: number // Some endpoints return rating, others just recommendation
}

export async function getFacebookReviews(
    pageId: string,
    accessToken: string
) {
    if (!accessToken || !pageId) return null

    try {
        // 1. Get Page Access Token
        // The /ratings endpoint requires a Page Access Token.
        // We exchange our User Token (accessToken) for the Page's token.
        const tokenRes = await fetch(`${META_BASE_URL}/${pageId}?fields=access_token&access_token=${accessToken}`)
        const tokenData = await tokenRes.json()

        if (tokenData.error) {
            console.error('FB Page Token Error:', tokenData.error)
            // Fallback: Try with the provided token anyway, though it will likely fail for ratings
        }

        const pageToken = tokenData.access_token || accessToken

        // 2. Fetch Reviews using Page Token
        const url = `${META_BASE_URL}/${pageId}/ratings`
        const params = new URLSearchParams({
            access_token: pageToken,
            fields: 'created_time,recommendation_type,review_text,reviewer{name,id},rating',
            limit: '50'
        })

        const res = await fetch(`${url}?${params}`)
        const data = await res.json()

        if (data.error) {
            console.error('FB Ratings Error:', data.error)
            return null
        }

        const reviews = (data.data || []) as FacebookReview[]

        // Calculate average
        // Note: New FB reviews often use "recommendation_type" (positive/negative) instead of 1-5 stars.
        // Legacy reviews have 'rating'.
        // We will normalize: Positive = 5, Negative = 1 if rating is missing.

        let sum = 0
        let count = 0

        const normalizedReviews = reviews.map(r => {
            let rating = r.rating
            if (!rating) {
                // Approximate rating for recommendation since FB removed star ratings for many pages
                rating = r.recommendation_type === 'positive' ? 5 : 1
            }

            sum += rating
            count++

            return {
                id: `${r.reviewer?.id || 'anon'}_${r.created_time}`,
                author: r.reviewer?.name || 'Anonymous User',
                avatar: null, // FB API doesn't easily give reviewer picture without more permissions
                rating: rating,
                comment: r.review_text || (r.recommendation_type === 'positive' ? 'Recomienda' : 'No recomienda'),
                date: r.created_time,
                source: 'facebook'
            }
        })

        const avg = count > 0 ? sum / count : 0

        return {
            summary: {
                totalReviews: count,
                averageRating: Number(avg.toFixed(1))
            },
            reviews: normalizedReviews
        }

    } catch (error) {
        console.error('Facebook Reviews Fetch Error:', error)
        return null
    }
}
