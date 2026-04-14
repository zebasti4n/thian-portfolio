'use client'

import React, { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { Users, TrendingUp, Eye, MousePointerClick, MessageCircle, Share2, ThumbsUp, Building2, MapPin, Globe } from 'lucide-react'
import { useTranslations } from 'next-intl'

interface AnalyticsLinkedInProps {
    dateRange: string
    userId?: string
    companyId?: string
}

export default function AnalyticsLinkedIn({ dateRange, companyId }: AnalyticsLinkedInProps) {
    const t = useTranslations('analytics')
    const [loading, setLoading] = useState(false)
    const [data, setData] = useState<any>(null)
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
        async function fetchData() {
            if (!companyId) return

            try {
                setLoading(true)
                setError(null)

                const params = new URLSearchParams({
                    cid: companyId,
                    from: dateRange
                })

                const res = await fetch(`/api/analytics/linkedin?${params.toString()}`)

                if (!res.ok) {
                    if (res.status === 400) {
                        // Not connected or bad request
                        setData(null)
                        return
                    }
                    throw new Error('Failed to fetch data')
                }

                const jsonData = await res.json()
                setData(jsonData)
            } catch (err) {
                console.error(err)
                setError('Error cargando datos de LinkedIn. Asegúrate de que la cuenta esté conectada.')
            } finally {
                setLoading(false)
            }
        }

        fetchData()
    }, [companyId, dateRange])

    // If companyId is missing or API returns null (not connected)
    if (!companyId || (!data && !loading && !error)) {
        return (
            <div className="flex flex-col items-center justify-center p-12 bg-gray-50 rounded-xl border-2 border-dashed border-gray-200">
                <Building2 className="w-12 h-12 text-gray-300 mb-4" />
                <h3 className="text-lg font-semibold text-gray-700">{t('linkedin.notConnected')}</h3>
                <p className="text-sm text-gray-500 mb-6">{t('linkedin.connectTip')}</p>
            </div>
        )
    }

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center p-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mb-4"></div>
                <p className="text-gray-500">{t('linkedin.loading')}</p>
            </div>
        )
    }

    if (error) {
        return (
            <div className="p-8 text-center bg-red-50 rounded-xl border border-red-100">
                <p className="text-red-600 font-medium">{error}</p>
            </div>
        )
    }

    if (data && data.error) {
        return (
            <div className="p-8 text-center bg-red-50 rounded-xl border border-red-100">
                <p className="text-red-600 font-medium">{data.error}</p>
            </div>
        )
    }

    // If we have data but it's empty
    if (!data) return null

    return (
        <div className="space-y-8">
            {/* 1. Datos destacados (Highlights) */}
            <Card>
                <CardHeader>
                    <CardTitle className="text-xl font-bold flex items-center gap-2">
                        <TrendingUp className="w-5 h-5 text-blue-600" />
                        {t('linkedin.highlights')}
                    </CardTitle>
                    <CardDescription>{t('linkedin.generalPerformance')}</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-8">
                        <div>
                            <p className="text-sm text-gray-500 mb-1">{t('linkedin.impressions')}</p>
                            <h3 className="text-3xl font-bold text-gray-900">{data.highlights?.impressions?.value?.toLocaleString() || 0}</h3>
                            <p className="text-xs text-red-500 font-medium mt-1">▼ 0%</p>
                        </div>
                        <div>
                            <p className="text-sm text-gray-500 mb-1">{t('linkedin.reactions')}</p>
                            <h3 className="text-3xl font-bold text-gray-900">{data.highlights?.reactions?.value?.toLocaleString() || 0}</h3>
                            <p className="text-xs text-red-500 font-medium mt-1">▼ 0%</p>
                        </div>
                        <div>
                            <p className="text-sm text-gray-500 mb-1">{t('linkedin.comments')}</p>
                            <h3 className="text-3xl font-bold text-gray-900">{data.highlights?.comments?.value?.toLocaleString() || 0}</h3>
                            <p className="text-xs text-gray-400 font-medium mt-1">• 0%</p>
                        </div>
                        <div>
                            <p className="text-sm text-gray-500 mb-1">{t('linkedin.shares')}</p>
                            <h3 className="text-3xl font-bold text-gray-900">{data.highlights?.shares?.value?.toLocaleString() || 0}</h3>
                            <p className="text-xs text-gray-400 font-medium mt-1">• 0%</p>
                        </div>
                    </div>

                    <div className="h-[300px]">
                        <p className="text-sm font-semibold mb-4 text-green-700 bg-green-50 inline-block px-3 py-1 rounded-full">{t('linkedin.impressions')}</p>
                        <ResponsiveContainer width="100%" height="90%">
                            <AreaChart data={data.dailyReach || []}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                                <XAxis
                                    dataKey="date"
                                    axisLine={false}
                                    tickLine={false}
                                    tick={{ fontSize: 12, fill: '#6B7280' }}
                                    tickFormatter={(val) => new Date(val).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}
                                />
                                <YAxis
                                    axisLine={false}
                                    tickLine={false}
                                    tick={{ fontSize: 12, fill: '#6B7280' }}
                                />
                                <Tooltip
                                    contentStyle={{ border: 'none', borderRadius: '8px', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                                />
                                <Area
                                    type="monotone"
                                    dataKey="reach"
                                    stroke="#3B82F6"
                                    fill="none"
                                    strokeWidth={3}
                                />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </CardContent>
            </Card>

            {/* 2. Datos de visitantes */}
            <Card>
                <CardHeader>
                    <CardTitle className="text-xl font-bold flex items-center gap-2">
                        <Users className="w-5 h-5 text-blue-600" />
                        {t('linkedin.visitors.title')}
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8 border-b border-gray-100 pb-8">
                        <div>
                            <h4 className="text-3xl font-bold text-gray-900">{data.visitors?.highlights?.pageViews?.toLocaleString() || 0}</h4>
                            <p className="text-sm text-gray-500">{t('linkedin.visitors.pageViews')}</p>
                            <p className="text-xs text-red-500 font-medium mt-1">▼ 0%</p>
                        </div>
                        <div>
                            <h4 className="text-3xl font-bold text-gray-900">{data.visitors?.highlights?.uniqueVisitors?.toLocaleString() || 0}</h4>
                            <p className="text-sm text-gray-500">{t('linkedin.visitors.uniqueVisitors')}</p>
                            <p className="text-xs text-red-500 font-medium mt-1">▼ 0%</p>
                        </div>
                        <div>
                            <h4 className="text-3xl font-bold text-gray-900">{data.visitors?.highlights?.customButtonClicks?.toLocaleString() || 0}</h4>
                            <p className="text-sm text-gray-500">{t('linkedin.visitors.customButtonClicks')}</p>
                        </div>
                    </div>

                    <div className="h-[300px]">
                        <div className="flex gap-2 mb-4">
                            <span className="px-4 py-1.5 bg-green-700 text-white text-sm font-medium rounded-full">{t('linkedin.visitors.viewsTag')}</span>
                        </div>
                        <ResponsiveContainer width="100%" height="90%">
                            <AreaChart data={data.visitors?.daily || []}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                                <XAxis
                                    dataKey="date"
                                    axisLine={false}
                                    tickLine={false}
                                    tick={{ fontSize: 12, fill: '#6B7280' }}
                                    tickFormatter={(val) => new Date(val).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}
                                />
                                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6B7280' }} />
                                <Tooltip />
                                <Area type="monotone" dataKey="desktop" stackId="1" stroke="#3B82F6" fill="#3B82F6" name={t('linkedin.visitors.desktop')} />
                                <Area type="monotone" dataKey="mobile" stackId="1" stroke="#10B981" fill="#10B981" name={t('linkedin.visitors.mobile')} />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </CardContent>
            </Card>

            {/* 3. Datos de seguidores */}
            <Card>
                <CardHeader>
                    <CardTitle className="text-xl font-bold flex items-center gap-2">
                        <Users className="w-5 h-5 text-blue-600" />
                        {t('linkedin.followers.title')}
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="grid grid-cols-2 gap-8 mb-8 border-b border-gray-100 pb-8">
                        <div>
                            <h4 className="text-3xl font-bold text-gray-900">{data.followers?.total?.toLocaleString() || 0}</h4>
                            <p className="text-sm text-gray-500">{t('linkedin.followers.total')}</p>
                        </div>
                        <div>
                            <h4 className="text-3xl font-bold text-gray-900">{data.followers?.new?.toLocaleString() || 0}</h4>
                            <p className="text-sm text-gray-500">{t('linkedin.followers.new')}</p>
                            <p className="text-xs text-red-500 font-medium mt-1">▼ 0%</p>
                        </div>
                    </div>

                    <div className="h-[200px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={data.followers?.daily || []}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                <XAxis dataKey="date" hide />
                                <YAxis hide />
                                <Tooltip />
                                <Area type="monotone" dataKey="organic" stroke="#84CC16" strokeWidth={2} fill="none" name={t('linkedin.followers.organic')} dot={{ r: 4, fill: '#84CC16' }} />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </CardContent>
            </Card>

            {/* 4. Top Posts (Original) */}
            <Card>
                <CardHeader>
                    <CardTitle className="text-lg font-semibold text-gray-800">{t('linkedin.recentPosts.title')}</CardTitle>
                    <CardDescription>{t('linkedin.recentPosts.subtitle')}</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="space-y-4">
                        {data.topPosts && data.topPosts.length > 0 ? data.topPosts.map((post: any) => (
                            <div key={post.id} className="p-4 border rounded-xl hover:bg-gray-50 transition-colors flex gap-4 items-start">
                                {post.fullPicture ? (
                                    <div className="w-16 h-16 rounded-lg bg-gray-100 shrink-0 overflow-hidden">
                                        <img src={post.fullPicture} alt="Post" className="w-full h-full object-cover" />
                                    </div>
                                ) : (
                                    <div className="w-16 h-16 rounded-lg bg-blue-50 flex items-center justify-center shrink-0">
                                        <Building2 className="w-8 h-8 text-blue-300" />
                                    </div>
                                )}
                                <div className="flex-1 min-w-0">
                                    <div className="flex justify-between items-start mb-1">
                                        <p className="text-sm text-gray-800 font-medium line-clamp-2 pr-4">
                                            {post.message || t('linkedin.recentPosts.sharedContent')}
                                        </p>
                                        <span className="text-xs text-gray-500 whitespace-nowrap">
                                            {new Date(post.createdTime).toLocaleDateString('es-ES', { month: 'short', day: 'numeric' })}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-4 text-xs text-gray-500 mt-2">
                                        <a href={post.permalink} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline flex items-center gap-1">
                                            {t('linkedin.recentPosts.viewOnLinkedin')} <Share2 className="w-3 h-3" />
                                        </a>
                                    </div>
                                </div>
                            </div>
                        )) : (
                            <div className="text-center py-8 text-gray-500">{t('linkedin.recentPosts.noPosts')}</div>
                        )}
                    </div>
                </CardContent>
            </Card>
        </div>
    )
}
