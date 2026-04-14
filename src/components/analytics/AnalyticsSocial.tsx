'use client'

import React, { useEffect, useState } from 'react'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, BarChart, Bar, Legend } from 'recharts'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Facebook, Instagram, Eye, Users, Heart, MessageCircle, Share2, TrendingUp, Play, ExternalLink, Percent, BarChart3, Calendar, MapPin, Globe, X, Clock, Bookmark, MousePointerClick } from 'lucide-react'
import { useTranslations } from 'next-intl'

interface AnalyticsSocialProps {
    dateRange: string
    companyId?: string
}

interface PostData {
    id: string
    message: string
    createdTime: string
    fullPicture?: string
    type: string
    likes: number
    comments: number
    shares: number
    impressions?: number
    reach?: number
    plays?: number
    videoAvgTimeWatched?: number
    videoTotalWatchTime?: number
    permalink: string
}

interface ContentDistribution {
    photos: number
    videos: number
    reels: number
    carousels: number
}

interface CalculatedMetrics {
    engagementRate: number
    avgEngagementPerPost: number
    avgDailyReach: number
    postsPerWeek: number
    totalPosts: number
    contentDistribution: ContentDistribution
}

// Demographics interfaces
interface AgeGenderBreakdown {
    ageRange: string
    female: number
    male: number
}

interface LocationBreakdown {
    name: string
    percentage: number
}

interface AudienceDemographics {
    totalFollowers: number
    genderSplit: {
        female: number
        male: number
    }
    ageGender: AgeGenderBreakdown[]
    topCities: LocationBreakdown[]
    topCountries: LocationBreakdown[]
}

interface SocialData {
    facebook: {
        pageId: string
        pageName: string
        followers: number
        insights: {
            impressions: number
            reach: number
            engagement: number
            videoViews: number
        }
        calculated: CalculatedMetrics
        demographics: {
            totalFans: number
            topCities: LocationBreakdown[]
            topCountries: LocationBreakdown[]
        } | null
        topPosts: PostData[]
        dailyData: Array<{
            date: string
            views: number
            organic: number
            paid: number
            reach: number
        }>
    } | null
    instagram: {
        accountId: string
        username: string
        followers: number
        insights: {
            reach: number
            engagement: number
        }
        calculated: CalculatedMetrics
        demographics: AudienceDemographics | null
        topPosts: PostData[]
        dailyData: Array<{
            date: string
            views: number
            organic: number
            paid: number
            reach: number
        }>
    } | null
}

// Reactions breakdown type (FB only)
interface ReactionsBreakdown {
    like: number
    love: number
    haha: number
    wow: number
    sad: number
    angry: number
}

// Post insights from API
interface PostInsights {
    views: number             // post_media_view (FB) or plays (IG)
    engagement: number        // post_engaged_users
    clicks: number            // post_clicks
    videoViewTime?: number    // post_video_view_time (videos only)
    reach?: number            // IG only
    saved?: number            // IG only
    plays?: number            // IG videos/reels
    reactions?: ReactionsBreakdown  // FB reaction breakdown
}

export default function AnalyticsSocial({ dateRange, companyId }: AnalyticsSocialProps) {
    const t = useTranslations('analytics')
    const [data, setData] = useState<SocialData | null>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [selectedPost, setSelectedPost] = useState<PostData | null>(null)
    const [selectedPlatform, setSelectedPlatform] = useState<'facebook' | 'instagram' | null>(null)
    const [postInsights, setPostInsights] = useState<PostInsights | null>(null)
    const [loadingInsights, setLoadingInsights] = useState(false)

    // Fetch post insights when a post is selected
    useEffect(() => {
        if (selectedPost && selectedPlatform) {
            const fetchInsights = async () => {
                setLoadingInsights(true)
                setPostInsights(null)
                try {
                    const params = new URLSearchParams({
                        postId: selectedPost.id,
                        platform: selectedPlatform,
                        postType: selectedPost.type || 'photo', // Pass post type for correct metric selection
                        ...(companyId && { cid: companyId })
                    })
                    const res = await fetch(`/api/analytics/post-insights?${params}`)
                    if (res.ok) {
                        const insights = await res.json()
                        setPostInsights(insights)
                    }
                } catch (e) {
                    console.error('Failed to load post insights:', e)
                } finally {
                    setLoadingInsights(false)
                }
            }
            fetchInsights()
        } else {
            setPostInsights(null)
        }
    }, [selectedPost, selectedPlatform, companyId])

    useEffect(() => {
        async function fetchData() {
            // If no companyId provided (admin without selection), show prompt
            if (typeof companyId === 'string' && companyId.trim() === '') {
                setLoading(false)
                setError('SELECT_CLIENT')
                return
            }

            try {
                setLoading(true)
                setError(null)

                let from = '30daysAgo'
                if (dateRange === 'last7Days') from = '7daysAgo'
                if (dateRange === 'last30Days') from = '30daysAgo'
                if (dateRange === 'lastMonth') from = '1monthAgo'
                if (dateRange === 'last90Days') from = '90daysAgo'
                if (dateRange === 'thisMonth') {
                    const now = new Date()
                    from = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
                }

                let url = `/api/analytics/social?from=${from}`
                if (companyId) url += `&cid=${companyId}`

                const res = await fetch(url)
                const json = await res.json()

                if (!res.ok) {
                    if (json.error?.includes('No Facebook Page') || json.error?.includes('No Instagram Account')) {
                        setError('NOT_CONFIGURED')
                        return
                    }
                    throw new Error(json.error || 'Error fetching data')
                }

                setData(json.data)
            } catch (err: any) {
                console.error('Social Analytics Fetch Error:', err)
                setError(err.message)
            } finally {
                setLoading(false)
            }
        }

        fetchData()
    }, [dateRange, companyId])

    if (loading) {
        return (
            <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    {[1, 2, 3, 4].map(i => (
                        <Card key={i} className="h-32 animate-pulse bg-gray-50" />
                    ))}
                </div>
                <Card className="h-80 animate-pulse bg-gray-50" />
            </div>
        )
    }

    if (error === 'SELECT_CLIENT') {
        return (
            <Card className="border-dashed border-2 shadow-sm bg-gray-50/50">
                <CardContent className="flex flex-col items-center justify-center py-20 text-center">
                    <div className="w-16 h-16 bg-pink-100 rounded-full flex items-center justify-center mb-4">
                        <Instagram className="w-8 h-8 text-pink-600" />
                    </div>
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">
                        {t('social.selectClient.title')}
                    </h3>
                    <p className="text-gray-500 max-w-md mx-auto">
                        {t('social.selectClient.description')}
                    </p>
                </CardContent>
            </Card>
        )
    }

    if (error === 'NOT_CONFIGURED') {
        return (
            <Card className="border-dashed border-2 shadow-sm bg-gray-50/50">
                <CardContent className="flex flex-col items-center justify-center py-20 text-center">
                    <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mb-4">
                        <Facebook className="w-8 h-8 text-blue-600" />
                    </div>
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">
                        {t('social.errors.notConfigured.title')}
                    </h3>
                    <p className="text-gray-500 max-w-md mx-auto">
                        {t('social.errors.notConfigured.description')}
                    </p>
                </CardContent>
            </Card>
        )
    }

    if (error || !data) {
        return (
            <Card className="border-0 shadow-lg">
                <CardContent className="p-8 text-center text-gray-500">
                    {error || t('social.errors.generic')}
                </CardContent>
            </Card>
        )
    }

    const fb = data.facebook
    const ig = data.instagram

    const formatNumber = (num: number | undefined | null) => {
        if (num === undefined || num === null) return '0'
        if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`
        if (num >= 1000) return `${(num / 1000).toFixed(1)}K`
        return Intl.NumberFormat('us').format(num).toString()
    }

    function formatDuration(seconds: number): string {
        if (!seconds) return '0s'
        const h = Math.floor(seconds / 3600)
        const m = Math.floor((seconds % 3600) / 60)
        const s = seconds % 60

        const parts = []
        if (h > 0) parts.push(`${h}h`)
        if (m > 0) parts.push(`${m}min`)
        if (s > 0 || parts.length === 0) parts.push(`${s}s`)

        return parts.join(' ')
    }

    const formatDate = (dateStr: string) => {
        const date = new Date(dateStr)
        return date.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })
    }

    // Convert milliseconds to human readable format (e.g., "5 min 30 s")
    const formatWatchTime = (ms: number): string => {
        const totalSeconds = Math.floor(ms / 1000)
        const hours = Math.floor(totalSeconds / 3600)
        const minutes = Math.floor((totalSeconds % 3600) / 60)
        const seconds = totalSeconds % 60

        if (hours > 0) {
            return `${hours} h ${minutes} min`
        } else if (minutes > 0) {
            return `${minutes} min ${seconds} s`
        }
        return `${seconds} s`
    }

    return (
        <div className="space-y-6">
            {/* Platform Tabs / Headers */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Facebook Section */}
                {fb && (
                    <Card className="border-0 shadow-lg overflow-hidden">
                        <CardHeader className="bg-gradient-to-r from-blue-600 to-blue-700 text-white pb-4">
                            <div className="flex items-center gap-3">
                                <Facebook className="w-6 h-6" />
                                <div>
                                    <CardTitle className="text-lg">{fb.pageName || 'Facebook'}</CardTitle>
                                    <p className="text-blue-100 text-sm">{formatNumber(fb.followers)} {t('social.followers')}</p>
                                </div>
                            </div>
                        </CardHeader>
                        <CardContent className="p-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="text-center p-3 bg-blue-50 rounded-lg">
                                    <Heart className="w-5 h-5 text-blue-600 mx-auto mb-1" />
                                    <p className="text-2xl font-bold text-gray-900">{formatNumber(fb.insights.engagement)}</p>
                                    <p className="text-xs text-gray-500">{t('social.kpi.engagement')}</p>
                                </div>
                                <div className="text-center p-3 bg-blue-50 rounded-lg">
                                    <Percent className="w-5 h-5 text-blue-600 mx-auto mb-1" />
                                    <p className="text-2xl font-bold text-gray-900">{fb.calculated.engagementRate}%</p>
                                    <p className="text-xs text-gray-500">{t('social.kpi.engagementRate')}</p>
                                </div>
                                <div className="text-center p-3 bg-blue-50 rounded-lg">
                                    <TrendingUp className="w-5 h-5 text-blue-600 mx-auto mb-1" />
                                    <p className="text-2xl font-bold text-gray-900">{formatNumber(fb.calculated.avgDailyReach)}</p>
                                    <p className="text-xs text-gray-500">{t('social.kpi.avgDailyReach')}</p>
                                </div>
                                <div className="text-center p-3 bg-blue-50 rounded-lg">
                                    <Calendar className="w-5 h-5 text-blue-600 mx-auto mb-1" />
                                    <p className="text-2xl font-bold text-gray-900">{fb.calculated.postsPerWeek}</p>
                                    <p className="text-xs text-gray-500">{t('social.kpi.postsPerWeek')}</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                )}

                {/* Instagram Section */}
                {ig && (
                    <Card className="border-0 shadow-lg overflow-hidden">
                        <CardHeader className="bg-gradient-to-r from-pink-500 via-purple-500 to-orange-400 text-white pb-4">
                            <div className="flex items-center gap-3">
                                <Instagram className="w-6 h-6" />
                                <div>
                                    <CardTitle className="text-lg">@{ig.username || 'Instagram'}</CardTitle>
                                    <p className="text-pink-100 text-sm">{formatNumber(ig.followers)} {t('social.followers')}</p>
                                </div>
                            </div>
                        </CardHeader>
                        <CardContent className="p-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="text-center p-3 bg-pink-50 rounded-lg">
                                    <Users className="w-5 h-5 text-pink-600 mx-auto mb-1" />
                                    <p className="text-2xl font-bold text-gray-900">{formatNumber(ig.insights.reach)}</p>
                                    <p className="text-xs text-gray-500">{t('social.kpi.reach')}</p>
                                </div>
                                <div className="text-center p-3 bg-pink-50 rounded-lg">
                                    <Percent className="w-5 h-5 text-pink-600 mx-auto mb-1" />
                                    <p className="text-2xl font-bold text-gray-900">{ig.calculated.engagementRate}%</p>
                                    <p className="text-xs text-gray-500">{t('social.kpi.engagementRate')}</p>
                                </div>
                                <div className="text-center p-3 bg-pink-50 rounded-lg">
                                    <Heart className="w-5 h-5 text-pink-600 mx-auto mb-1" />
                                    <p className="text-2xl font-bold text-gray-900">{formatNumber(ig.calculated.avgEngagementPerPost)}</p>
                                    <p className="text-xs text-gray-500">{t('social.kpi.avgPerPost')}</p>
                                </div>
                                <div className="text-center p-3 bg-pink-50 rounded-lg">
                                    <Calendar className="w-5 h-5 text-pink-600 mx-auto mb-1" />
                                    <p className="text-2xl font-bold text-gray-900">{ig.calculated.postsPerWeek}</p>
                                    <p className="text-xs text-gray-500">{t('social.kpi.postsPerWeek')}</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                )}
            </div>

            {/* Facebook Daily Reach Chart */}
            {fb && fb.dailyData && fb.dailyData.length > 0 && (
                <Card className="border-0 shadow-lg">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                            <Facebook className="w-5 h-5 text-blue-600" />
                            {t('social.chart.title')}
                        </CardTitle>
                        <CardDescription>{t('social.chart.description')}</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <ResponsiveContainer width="100%" height={300}>
                            <AreaChart data={fb.dailyData}>
                                <defs>
                                    <linearGradient id="fbReach" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                                    </linearGradient>
                                    <linearGradient id="fbOrganic" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                                        <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                                <XAxis
                                    dataKey="date"
                                    tick={{ fontSize: 11 }}
                                    tickFormatter={(value) => formatDate(value)}
                                />
                                <YAxis tick={{ fontSize: 11 }} />
                                <Tooltip
                                    contentStyle={{ backgroundColor: 'white', border: '1px solid #e5e7eb', borderRadius: '8px' }}
                                    formatter={(value: number, name: string) => [
                                        formatNumber(value),
                                        name === 'views' ? t('social.kpi.impressions') : t('social.kpi.reach')
                                    ]}
                                    labelFormatter={(label) => formatDate(label)}
                                />
                                <Area
                                    type="monotone"
                                    dataKey="views"
                                    stroke="#3b82f6"
                                    fill="url(#fbReach)"
                                    strokeWidth={2}
                                    name="views"
                                />
                                <Area
                                    type="monotone"
                                    dataKey="organic"
                                    stroke="#10b981"
                                    fill="url(#fbOrganic)"
                                    strokeWidth={2}
                                    name="organic"
                                />
                            </AreaChart>
                        </ResponsiveContainer>
                    </CardContent>
                </Card>
            )}

            {/* Engagement per Post Chart - Facebook */}
            {fb && fb.topPosts && fb.topPosts.length > 0 && (
                <Card className="border-0 shadow-lg">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                            <BarChart3 className="w-5 h-5 text-blue-600" />
                            {t('social.chart.engagementFb')}
                        </CardTitle>
                        <CardDescription>{t('social.chart.engagementSubtitle')}</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <ResponsiveContainer width="100%" height={200}>
                            <AreaChart data={fb.topPosts.slice(0, 10).map((post) => ({
                                name: post.message?.slice(0, 15) || 'Sin título',
                                fullName: post.message?.slice(0, 50) || 'Sin descripción',
                                engagement: post.likes + post.comments,
                                likes: post.likes,
                                comments: post.comments
                            }))}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                                <XAxis dataKey="name" tick={{ fontSize: 9 }} angle={-20} textAnchor="end" height={50} />
                                <YAxis tick={{ fontSize: 11 }} />
                                <Tooltip
                                    contentStyle={{ backgroundColor: 'white', border: '1px solid #e5e7eb', borderRadius: '8px' }}
                                    formatter={(value: number, name: string) => [formatNumber(value), name === 'engagement' ? 'Total' : name]}
                                    labelFormatter={(label, payload) => payload?.[0]?.payload?.fullName || label}
                                />
                                <Area
                                    type="monotone"
                                    dataKey="engagement"
                                    stroke="#3b82f6"
                                    fill="#3b82f6"
                                    fillOpacity={0.3}
                                    strokeWidth={2}
                                />
                            </AreaChart>
                        </ResponsiveContainer>
                    </CardContent>
                </Card>
            )}

            {/* Featured Content - Facebook */}
            {fb && fb.topPosts && fb.topPosts.length > 0 && (
                <Card className="border-0 shadow-lg">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                            <Facebook className="w-5 h-5 text-blue-600" />
                            {t('social.topPosts.titleFb')}
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                            {fb.topPosts.map((post) => (
                                <div
                                    key={post.id}
                                    onClick={() => {
                                        setSelectedPost(post)
                                        setSelectedPlatform('facebook')
                                    }}
                                    className="group block cursor-pointer"
                                >
                                    <div className="relative aspect-square rounded-lg overflow-hidden bg-gray-100 mb-2">
                                        {post.fullPicture ? (
                                            <img
                                                src={post.fullPicture}
                                                alt={post.message?.slice(0, 50) || 'Post'}
                                                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                            />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center bg-blue-50">
                                                <Facebook className="w-12 h-12 text-blue-300" />
                                            </div>
                                        )}
                                        {post.type === 'video' && (
                                            <div className="absolute top-2 right-2 bg-black/60 rounded-full p-1">
                                                <Play className="w-4 h-4 text-white" fill="white" />
                                            </div>
                                        )}
                                        {/* Click indicator */}
                                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                                            <MousePointerClick className="w-8 h-8 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                                        </div>
                                    </div>
                                    <p className="text-sm text-gray-700 line-clamp-2 mb-2 min-h-[40px]">
                                        {post.message || t('social.topPosts.noCaption')}
                                    </p>
                                    <p className="text-xs text-gray-400 mb-2">{formatDate(post.createdTime)}</p>
                                    <div className="flex items-center gap-3 text-xs text-gray-500">
                                        <span className="flex items-center gap-1">
                                            <Heart className="w-3.5 h-3.5" /> {post.likes}
                                        </span>
                                        <span className="flex items-center gap-1">
                                            <MessageCircle className="w-3.5 h-3.5" /> {post.comments}
                                        </span>
                                        <span className="flex items-center gap-1">
                                            <Share2 className="w-3.5 h-3.5" /> {post.shares}
                                        </span>
                                    </div>
                                    <div className="mt-2 text-xs space-y-1">
                                        {(post.reach !== undefined && post.reach > 0) && (
                                            <p className="text-gray-500 font-medium">
                                                {t('social.kpi.reach')}: <span className="text-gray-900">{formatNumber(post.reach)}</span>
                                            </p>
                                        )}
                                        {post.type === 'video' && (
                                            <>
                                                {post.videoAvgTimeWatched && (
                                                    <p className="text-gray-500">
                                                        {t('social.kpi.avgWatchTime')}: <span className="text-gray-900">{post.videoAvgTimeWatched}s</span>
                                                    </p>
                                                )}
                                                {post.videoTotalWatchTime && (
                                                    <p className="text-gray-500">
                                                        {t('social.kpi.totalWatchTime')}: <span className="text-gray-900">{formatDuration(post.videoTotalWatchTime)}</span>
                                                    </p>
                                                )}
                                            </>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Audience Demographics Card - Facebook */}
            {fb && fb.demographics && (
                <Card className="border-0 shadow-lg">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                            <Users className="w-5 h-5 text-blue-600" />
                            {t('social.demographics.titleFb')}
                        </CardTitle>
                        <CardDescription>
                            {t('social.demographics.subtitleFb', { count: formatNumber(fb.demographics.totalFans) })}
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        {/* Note about limited data */}
                        <div className="mb-4 p-3 bg-blue-50 rounded-lg text-sm text-blue-700">
                            {t('social.demographics.noDataNote')}
                        </div>

                        {/* Cities and Countries Grid */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {/* Top Cities */}
                            {fb.demographics.topCities.length > 0 && (
                                <div>
                                    <h4 className="text-sm font-medium text-gray-600 mb-3 flex items-center gap-2">
                                        <MapPin className="w-4 h-4" />
                                        {t('social.demographics.cities')}
                                    </h4>
                                    <div className="space-y-2">
                                        {fb.demographics.topCities.map((city, idx) => (
                                            <div key={idx}>
                                                <div className="flex justify-between text-sm mb-1">
                                                    <span className="text-gray-700">{city.name}</span>
                                                    <span className="text-gray-500">{city.percentage}%</span>
                                                </div>
                                                <div className="w-full bg-gray-200 rounded-full h-2">
                                                    <div
                                                        className="bg-gradient-to-r from-blue-400 to-blue-500 h-2 rounded-full"
                                                        style={{ width: `${Math.min(city.percentage * 2, 100)}%` }}
                                                    />
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Top Countries */}
                            {fb.demographics.topCountries.length > 0 && (
                                <div>
                                    <h4 className="text-sm font-medium text-gray-600 mb-3 flex items-center gap-2">
                                        <Globe className="w-4 h-4" />
                                        {t('social.demographics.countries')}
                                    </h4>
                                    <div className="space-y-2">
                                        {fb.demographics.topCountries.map((country, idx) => (
                                            <div key={idx}>
                                                <div className="flex justify-between text-sm mb-1">
                                                    <span className="text-gray-700">{country.name}</span>
                                                    <span className="text-gray-500">{country.percentage}%</span>
                                                </div>
                                                <div className="w-full bg-gray-200 rounded-full h-2">
                                                    <div
                                                        className="bg-gradient-to-r from-indigo-400 to-indigo-500 h-2 rounded-full"
                                                        style={{ width: `${Math.min(country.percentage, 100)}%` }}
                                                    />
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Instagram Daily Reach Chart */}
            {ig && ig.dailyData && ig.dailyData.length > 0 && (
                <Card className="border-0 shadow-lg">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                            <Instagram className="w-5 h-5 text-pink-600" />
                            {t('social.chart.titleIg')}
                        </CardTitle>
                        <CardDescription>{t('social.chart.dailyReach')}</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <ResponsiveContainer width="100%" height={250}>
                            <LineChart data={ig.dailyData}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                                <XAxis
                                    dataKey="date"
                                    tick={{ fontSize: 11 }}
                                    tickFormatter={(value) => formatDate(value)}
                                />
                                <YAxis tick={{ fontSize: 11 }} />
                                <Tooltip
                                    contentStyle={{ backgroundColor: 'white', border: '1px solid #e5e7eb', borderRadius: '8px' }}
                                    formatter={(value: number) => [formatNumber(value), t('social.kpi.reach')]}
                                    labelFormatter={(label) => formatDate(label)}
                                />
                                <Line
                                    type="monotone"
                                    dataKey="reach"
                                    stroke="#ec4899"
                                    strokeWidth={2}
                                    dot={{ fill: '#ec4899', strokeWidth: 2, r: 3 }}
                                    activeDot={{ r: 5 }}
                                />
                            </LineChart>
                        </ResponsiveContainer>
                    </CardContent>
                </Card>
            )}

            {/* Engagement per Post Chart - Instagram */}
            {ig && ig.topPosts && ig.topPosts.length > 0 && (
                <Card className="border-0 shadow-lg">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                            <BarChart3 className="w-5 h-5 text-pink-600" />
                            {t('social.chart.engagementIg')}
                        </CardTitle>
                        <CardDescription>{t('social.chart.engagementSubtitle')}</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <ResponsiveContainer width="100%" height={200}>
                            <AreaChart data={ig.topPosts.slice(0, 10).map((post) => ({
                                name: post.message?.slice(0, 15) || 'Sin título',
                                fullName: post.message?.slice(0, 50) || 'Sin descripción',
                                engagement: post.likes + post.comments,
                                likes: post.likes,
                                comments: post.comments
                            }))}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                                <XAxis dataKey="name" tick={{ fontSize: 9 }} angle={-20} textAnchor="end" height={50} />
                                <YAxis tick={{ fontSize: 11 }} />
                                <Tooltip
                                    contentStyle={{ backgroundColor: 'white', border: '1px solid #e5e7eb', borderRadius: '8px' }}
                                    formatter={(value: number, name: string) => [formatNumber(value), name === 'engagement' ? 'Total' : name]}
                                    labelFormatter={(label, payload) => payload?.[0]?.payload?.fullName || label}
                                />
                                <Area
                                    type="monotone"
                                    dataKey="engagement"
                                    stroke="#ec4899"
                                    fill="#ec4899"
                                    fillOpacity={0.3}
                                    strokeWidth={2}
                                />
                            </AreaChart>
                        </ResponsiveContainer>
                    </CardContent>
                </Card>
            )}

            {/* Audience Demographics Card - Instagram */}
            {ig && ig.demographics && (
                <Card className="border-0 shadow-lg">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                            <Users className="w-5 h-5 text-pink-600" />
                            {t('social.demographics.titleIg')}
                        </CardTitle>
                        <CardDescription>
                            {t('social.demographics.subtitleIg', { count: formatNumber(ig.demographics.totalFollowers) })}
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        {/* Gender Split Badge */}
                        <div className="flex gap-4 mb-4">
                            <div className="flex items-center gap-2 px-3 py-1 bg-pink-100 rounded-full">
                                <span className="w-3 h-3 bg-pink-400 rounded-full"></span>
                                <span className="text-sm font-medium text-gray-700">
                                    {t('social.demographics.female')} {ig.demographics.genderSplit.female}%
                                </span>
                            </div>
                            <div className="flex items-center gap-2 px-3 py-1 bg-blue-100 rounded-full">
                                <span className="w-3 h-3 bg-blue-500 rounded-full"></span>
                                <span className="text-sm font-medium text-gray-700">
                                    {t('social.demographics.male')} {ig.demographics.genderSplit.male}%
                                </span>
                            </div>
                        </div>

                        {/* Age/Gender Bar Chart */}
                        {ig.demographics.ageGender.length > 0 && (
                            <div className="mb-6">
                                <h4 className="text-sm font-medium text-gray-600 mb-2">{t('social.postModal.ageGender')}</h4>
                                <ResponsiveContainer width="100%" height={200}>
                                    <BarChart data={ig.demographics.ageGender}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                                        <XAxis dataKey="ageRange" tick={{ fontSize: 11 }} />
                                        <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${v}%`} />
                                        <Tooltip
                                            contentStyle={{ backgroundColor: 'white', border: '1px solid #e5e7eb', borderRadius: '8px' }}
                                            formatter={(value: number) => [`${value}%`, '']}
                                        />
                                        <Legend />
                                        <Bar dataKey="female" name={t('social.demographics.female')} fill="#f472b6" radius={[4, 4, 0, 0]} />
                                        <Bar dataKey="male" name={t('social.demographics.male')} fill="#3b82f6" radius={[4, 4, 0, 0]} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        )}

                        {/* Cities and Countries Grid */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {/* Top Cities */}
                            {ig.demographics.topCities.length > 0 && (
                                <div>
                                    <h4 className="text-sm font-medium text-gray-600 mb-3 flex items-center gap-2">
                                        <MapPin className="w-4 h-4" />
                                        {t('social.demographics.cities')}
                                    </h4>
                                    <div className="space-y-2">
                                        {ig.demographics.topCities.map((city, idx) => (
                                            <div key={idx}>
                                                <div className="flex justify-between text-sm mb-1">
                                                    <span className="text-gray-700">{city.name}</span>
                                                    <span className="text-gray-500">{city.percentage}%</span>
                                                </div>
                                                <div className="w-full bg-gray-200 rounded-full h-2">
                                                    <div
                                                        className="bg-gradient-to-r from-pink-400 to-pink-500 h-2 rounded-full"
                                                        style={{ width: `${Math.min(city.percentage * 2, 100)}%` }}
                                                    />
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Top Countries */}
                            {ig.demographics.topCountries.length > 0 && (
                                <div>
                                    <h4 className="text-sm font-medium text-gray-600 mb-3 flex items-center gap-2">
                                        <Globe className="w-4 h-4" />
                                        {t('social.demographics.countries')}
                                    </h4>
                                    <div className="space-y-2">
                                        {ig.demographics.topCountries.map((country, idx) => (
                                            <div key={idx}>
                                                <div className="flex justify-between text-sm mb-1">
                                                    <span className="text-gray-700">{country.name}</span>
                                                    <span className="text-gray-500">{country.percentage}%</span>
                                                </div>
                                                <div className="w-full bg-gray-200 rounded-full h-2">
                                                    <div
                                                        className="bg-gradient-to-r from-purple-400 to-purple-500 h-2 rounded-full"
                                                        style={{ width: `${Math.min(country.percentage, 100)}%` }}
                                                    />
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Featured Content - Instagram */}
            {ig && ig.topPosts && ig.topPosts.length > 0 && (
                <Card className="border-0 shadow-lg">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                            <Instagram className="w-5 h-5 text-pink-600" />
                            {t('social.topPosts.titleIg')}
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                            {ig.topPosts.map((post) => (
                                <div
                                    key={post.id}
                                    onClick={() => {
                                        setSelectedPost(post)
                                        setSelectedPlatform('instagram')
                                    }}
                                    className="group block cursor-pointer"
                                >
                                    <div className="relative aspect-square rounded-lg overflow-hidden bg-gray-100 mb-2">
                                        {post.fullPicture ? (
                                            <img
                                                src={post.fullPicture}
                                                alt={post.message?.slice(0, 50) || 'Post'}
                                                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                            />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center bg-pink-50">
                                                <Instagram className="w-12 h-12 text-pink-300" />
                                            </div>
                                        )}
                                        {post.type === 'video' && (
                                            <div className="absolute top-2 right-2 bg-black/60 rounded-full p-1">
                                                <Play className="w-4 h-4 text-white" fill="white" />
                                            </div>
                                        )}
                                        {/* Click indicator */}
                                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                                            <MousePointerClick className="w-8 h-8 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                                        </div>
                                    </div>
                                    <p className="text-sm text-gray-700 line-clamp-2 mb-2 min-h-[40px]">
                                        {post.message || t('social.topPosts.noCaption')}
                                    </p>
                                    <p className="text-xs text-gray-400 mb-2">{formatDate(post.createdTime)}</p>
                                    <div className="flex items-center gap-3 text-xs text-gray-500">
                                        <span className="flex items-center gap-1">
                                            <Heart className="w-3.5 h-3.5" /> {post.likes}
                                        </span>
                                        <span className="flex items-center gap-1">
                                            <MessageCircle className="w-3.5 h-3.5" /> {post.comments}
                                        </span>
                                    </div>
                                    <div className="mt-2 text-xs space-y-1">
                                        {(post.reach !== undefined && post.reach > 0) && (
                                            <p className="text-gray-500 font-medium">
                                                {t('social.kpi.reach')}: <span className="text-gray-900">{formatNumber(post.reach)}</span>
                                            </p>
                                        )}
                                        {(post.plays !== undefined && post.plays > 0) && (
                                            <p className="text-gray-500 font-medium">
                                                Plays: <span className="text-gray-900">{formatNumber(post.plays)}</span>
                                            </p>
                                        )}
                                        {(post.type === 'video' || post.type === 'reel') && (
                                            <>
                                                {post.videoAvgTimeWatched && (
                                                    <p className="text-gray-500">
                                                        {t('social.kpi.avgWatchTime')}: <span className="text-gray-900">{post.videoAvgTimeWatched}s</span>
                                                    </p>
                                                )}
                                                {post.videoTotalWatchTime && (
                                                    <p className="text-gray-500">
                                                        {t('social.kpi.totalWatchTime')}: <span className="text-gray-900">{formatDuration(post.videoTotalWatchTime)}</span>
                                                    </p>
                                                )}
                                            </>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Post Detail Modal */}
            {selectedPost && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setSelectedPost(null)}>
                    <div
                        className="bg-white rounded-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Modal Header */}
                        <div className="flex items-center justify-between p-4 border-b sticky top-0 bg-white z-10">
                            <div className="flex items-center gap-2">
                                {selectedPlatform === 'facebook' ? (
                                    <Facebook className="w-5 h-5 text-blue-600" />
                                ) : (
                                    <Instagram className="w-5 h-5 text-pink-600" />
                                )}
                                <h2 className="text-lg font-semibold">{t('social.postModal.generalInfo')}</h2>
                            </div>
                            <button
                                onClick={() => setSelectedPost(null)}
                                className="p-2 hover:bg-gray-100 rounded-full transition-colors"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Info Summary Cards */}
                        <div className="p-4 bg-gray-50 border-b">
                            {loadingInsights ? (
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                                    {[1, 2, 3, 4].map(i => (
                                        <div key={i} className="text-center animate-pulse">
                                            <div className="h-4 bg-gray-200 rounded w-20 mx-auto mb-2"></div>
                                            <div className="h-8 bg-gray-200 rounded w-16 mx-auto"></div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                                    {/* Visualizaciones (post_media_view) */}
                                    <div className="text-center">
                                        <p className="text-xs text-gray-500 mb-1 flex items-center justify-center gap-1">
                                            <Eye className="w-3.5 h-3.5" /> {t('social.postModal.views')}
                                        </p>
                                        <p className="text-2xl font-bold text-gray-800">
                                            {formatNumber(postInsights?.views || 0)}
                                        </p>
                                    </div>
                                    {/* Interacciones (likes + comments + shares) */}
                                    <div className="text-center">
                                        <p className="text-xs text-gray-500 mb-1 flex items-center justify-center gap-1">
                                            <Heart className="w-3.5 h-3.5" /> {t('social.postModal.interactions')}
                                        </p>
                                        <p className="text-2xl font-bold text-gray-800">
                                            {formatNumber(selectedPost.likes + selectedPost.comments + (selectedPost.shares || 0))}
                                        </p>
                                    </div>
                                    {/* Clics (post_clicks) */}
                                    {postInsights?.clicks !== undefined && postInsights.clicks > 0 && (
                                        <div className="text-center">
                                            <p className="text-xs text-gray-500 mb-1 flex items-center justify-center gap-1">
                                                <MousePointerClick className="w-3.5 h-3.5" /> {t('social.postModal.clicks')}
                                            </p>
                                            <p className="text-2xl font-bold text-gray-800">
                                                {formatNumber(postInsights.clicks)}
                                            </p>
                                        </div>
                                    )}
                                    {/* Tiempo de reproducción (videos) */}
                                    {postInsights?.videoViewTime && postInsights.videoViewTime > 0 && (
                                        <div className="text-center">
                                            <p className="text-xs text-gray-500 mb-1 flex items-center justify-center gap-1">
                                                <Clock className="w-3.5 h-3.5" /> {t('social.postModal.watchTime')}
                                            </p>
                                            <p className="text-2xl font-bold text-gray-800">
                                                {formatWatchTime(postInsights.videoViewTime)}
                                            </p>
                                        </div>
                                    )}
                                    {/* Guardados (only IG) */}
                                    {postInsights?.saved !== undefined && postInsights.saved > 0 && (
                                        <div className="text-center">
                                            <p className="text-xs text-gray-500 mb-1 flex items-center justify-center gap-1">
                                                <Bookmark className="w-3.5 h-3.5" /> {t('social.postModal.saved')}
                                            </p>
                                            <p className="text-2xl font-bold text-gray-800">
                                                {formatNumber(postInsights.saved)}
                                            </p>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Reactions Breakdown (FB only) */}
                        {selectedPlatform === 'facebook' && postInsights?.reactions && (
                            <div className="px-4 py-3 bg-gradient-to-r from-blue-50 to-purple-50 border-b">
                                <p className="text-xs text-gray-600 mb-2 font-medium">{t('social.postModal.reactions')}</p>
                                <div className="flex flex-wrap gap-3">
                                    {postInsights.reactions.like > 0 && (
                                        <span className="flex items-center gap-1 text-sm bg-white px-2 py-1 rounded-full shadow-sm">
                                            👍 {formatNumber(postInsights.reactions.like)}
                                        </span>
                                    )}
                                    {postInsights.reactions.love > 0 && (
                                        <span className="flex items-center gap-1 text-sm bg-white px-2 py-1 rounded-full shadow-sm">
                                            ❤️ {formatNumber(postInsights.reactions.love)}
                                        </span>
                                    )}
                                    {postInsights.reactions.haha > 0 && (
                                        <span className="flex items-center gap-1 text-sm bg-white px-2 py-1 rounded-full shadow-sm">
                                            😂 {formatNumber(postInsights.reactions.haha)}
                                        </span>
                                    )}
                                    {postInsights.reactions.wow > 0 && (
                                        <span className="flex items-center gap-1 text-sm bg-white px-2 py-1 rounded-full shadow-sm">
                                            😮 {formatNumber(postInsights.reactions.wow)}
                                        </span>
                                    )}
                                    {postInsights.reactions.sad > 0 && (
                                        <span className="flex items-center gap-1 text-sm bg-white px-2 py-1 rounded-full shadow-sm">
                                            😢 {formatNumber(postInsights.reactions.sad)}
                                        </span>
                                    )}
                                    {postInsights.reactions.angry > 0 && (
                                        <span className="flex items-center gap-1 text-sm bg-white px-2 py-1 rounded-full shadow-sm">
                                            😠 {formatNumber(postInsights.reactions.angry)}
                                        </span>
                                    )}
                                </div>
                            </div>
                        )}
                        <div className="p-4">
                            <div className="flex flex-col md:flex-row gap-4">
                                {/* Post Image */}
                                {selectedPost.fullPicture && (
                                    <div className="md:w-1/2">
                                        <div className="relative aspect-square rounded-lg overflow-hidden bg-gray-100">
                                            <img
                                                src={selectedPost.fullPicture}
                                                alt="Post"
                                                className="w-full h-full object-cover"
                                            />
                                            {selectedPost.type === 'video' && (
                                                <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                                                    <Play className="w-16 h-16 text-white" fill="white" />
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {/* Post Details */}
                                <div className={selectedPost.fullPicture ? 'md:w-1/2' : 'w-full'}>
                                    {/* Date */}
                                    <p className="text-sm text-gray-500 mb-3 flex items-center gap-2">
                                        <Calendar className="w-4 h-4" />
                                        {formatDate(selectedPost.createdTime)}
                                    </p>

                                    {/* Caption */}
                                    <div className="mb-4">
                                        <h4 className="text-sm font-medium text-gray-600 mb-2">{t('social.postModal.description')}</h4>
                                        <p className="text-gray-700 text-sm leading-relaxed">
                                            {selectedPost.message || 'Sin descripción'}
                                        </p>
                                    </div>

                                    {/* Interactions Card */}
                                    <Card className="border shadow-sm mb-4">
                                        <CardHeader className="py-3 px-4">
                                            <CardTitle className="text-sm font-medium">{t('social.postModal.interactions')}</CardTitle>
                                        </CardHeader>
                                        <CardContent className="py-3 px-4">
                                            <div className="text-3xl font-bold text-gray-800 mb-3">
                                                {formatNumber(selectedPost.likes + selectedPost.comments + (selectedPost.shares || 0))}
                                            </div>
                                            <div className="grid grid-cols-3 gap-2 text-center">
                                                <div>
                                                    <p className="text-xs text-gray-500">Me gusta</p>
                                                    <p className="text-lg font-semibold">{formatNumber(selectedPost.likes)}</p>
                                                </div>
                                                <div>
                                                    <p className="text-xs text-gray-500">Comentarios</p>
                                                    <p className="text-lg font-semibold">{formatNumber(selectedPost.comments)}</p>
                                                </div>
                                                <div>
                                                    <p className="text-xs text-gray-500">Compartido</p>
                                                    <p className="text-lg font-semibold">{formatNumber(selectedPost.shares || 0)}</p>
                                                </div>
                                            </div>
                                        </CardContent>
                                    </Card>

                                    {/* View on Platform Button */}
                                    <a
                                        href={selectedPost.permalink}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={`w-full flex items-center justify-center gap-2 py-3 px-4 rounded-lg text-white font-medium transition-colors ${selectedPlatform === 'facebook'
                                            ? 'bg-blue-600 hover:bg-blue-700'
                                            : 'bg-gradient-to-r from-purple-500 via-pink-500 to-orange-500 hover:opacity-90'
                                            }`}
                                    >
                                        <ExternalLink className="w-4 h-4" />
                                        Ver en {selectedPlatform === 'facebook' ? 'Facebook' : 'Instagram'}
                                    </a>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
