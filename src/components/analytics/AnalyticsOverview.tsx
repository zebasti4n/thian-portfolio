
'use client'

import { useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Sparkles, AlertTriangle, TrendingUp, Lightbulb, ArrowUp, ArrowDown, Minus, RefreshCw, Search, Bot, Target, Users, Share2, Zap, CheckCircle, XCircle } from 'lucide-react'
import { useTranslations } from 'next-intl'


interface AnalyticsOverviewProps {
    dateRange: string
    companyId?: string
}

interface Insight {
    title: string
    value?: string
    description: string
    trend?: 'up' | 'down' | 'neutral'
    severity?: 'high' | 'medium'
}

interface LLMVisibility {
    score: number
    analysis: string
    strengths: string[]
    improvements: string[]
}

interface SEOKeywords {
    toOptimize: { keyword: string; currentPosition?: number; action: string; potential: 'high' | 'medium' }[]
    opportunities: { keyword: string; reason: string }[]
    contentGaps: string[]
}

interface SocialInsights {
    summary: string
    bestPerformingContent: string
    postingRecommendations: string[]
    contentIdeas: string[]
}

interface CompetitorAnalysis {
    identifiedCompetitors: string[]
    ourStrengths: string[]
    theirStrengths: string[]
    opportunityGaps: string[]
    actionPlan: string[]
}

interface AIResponse {
    summary: string
    highlights: Insight[]
    alerts: Insight[]
    recommendations: Insight[]
    llmVisibility?: LLMVisibility
    seoKeywords?: SEOKeywords
    socialInsights?: SocialInsights
    competitorAnalysis?: CompetitorAnalysis
    _cached?: boolean
    _generatedAt?: string
}


export default function AnalyticsOverview({ dateRange, companyId }: AnalyticsOverviewProps) {
    const t = useTranslations('analytics')
    const [aiData, setAiData] = useState<AIResponse | null>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [forceRegenerate, setForceRegenerate] = useState(false)

    useEffect(() => {
        async function fetchData() {
            // If explicit companyId is required (e.g. for admins) and not present, don't fetch
            if (typeof companyId === 'string' && companyId.trim() === '') {
                setLoading(false)
                setError('Selecciona un cliente para generar el análisis')
                return
            }

            try {
                setLoading(true)
                setError(null)
                setAiData(null)

                const thisMonthStart = (() => {
                    const now = new Date()
                    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
                })()

                const params = new URLSearchParams({
                    from: dateRange === 'last7Days' ? '7daysAgo' :
                        dateRange === 'last30Days' ? '30daysAgo' :
                            dateRange === 'lastMonth' ? '1monthAgo' :
                                dateRange === 'last90Days' ? '90daysAgo' :
                                    dateRange === 'thisMonth' ? thisMonthStart : '30daysAgo', // Default
                    ...(companyId ? { cid: companyId } : {}) // Only add cid if it exists
                })

                const queryString = params.toString()

                // Fetch all data in parallel (including social and client config)
                const [webRes, adsRes, socialRes, clientRes] = await Promise.all([
                    fetch(`/api/analytics/web?${queryString}`),
                    fetch(`/api/analytics/ads?${queryString}`),
                    fetch(`/api/analytics/social?${queryString}`),
                    companyId ? fetch(`/api/admin/clients/${companyId}`) : Promise.resolve(null)
                ])

                const webJson = await webRes.json()
                const adsJson = await adsRes.json()
                const socialJson = socialRes.ok ? await socialRes.json() : null
                const clientJson = clientRes ? await clientRes.json() : null

                const webData = webRes.ok ? webJson.ga4 : null
                const seoData = webRes.ok ? webJson.gsc : null
                const adsData = adsRes.ok ? adsJson : null
                const socialData = socialRes.ok ? socialJson : null
                const clientConfig = clientJson?.client || null

                // Call AI endpoint with all data
                const aiRes = await fetch('/api/ai/insights', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        web: webData,
                        seo: seoData,
                        ads: adsData,
                        social: socialData,
                        domain: clientConfig?.gsc_domain || clientConfig?.website || null,
                        clientName: clientConfig?.name || null,
                        dateRange,
                        clientId: companyId,
                        forceRegenerate
                    })
                })


                if (aiRes.status === 429) {
                    throw new Error('QUOTA_EXCEEDED')
                }

                const aiJson = await aiRes.json()

                if (!aiRes.ok) throw new Error(aiJson.error || 'Error generating insights')

                setAiData(aiJson)
                setForceRegenerate(false) // Reset after successful fetch
            } catch (err: unknown) {
                console.error("AI Overview Fetch Error:", err)
                const errorMessage = err instanceof Error ? err.message : ''
                setError(errorMessage === 'QUOTA_EXCEEDED' ? t('overview.quotaExceeded') : t('overview.analysisError'))
            } finally {
                setLoading(false)
            }
        }

        fetchData()
    }, [dateRange, companyId, forceRegenerate])

    if (loading) {
        return (
            <div className="space-y-6">
                <Card className="border-0 shadow-lg bg-gradient-to-r from-blue-50 to-purple-50">
                    <CardContent className="p-8 text-center space-y-4">
                        <div className="flex justify-center">
                            <Sparkles className="w-10 h-10 text-purple-600 animate-pulse" />
                        </div>
                        <h3 className="text-xl font-semibold text-foreground">{t('overview.analyzing')}</h3>
                        <p className="mx-auto max-w-md text-muted-foreground">
                            {t('overview.processingMetrics')}
                        </p>
                    </CardContent>
                </Card>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {[1, 2, 3].map((i) => (
                        <Card key={i} className="h-40 bg-gray-50 animate-pulse border-0" />
                    ))}
                </div>
            </div>
        )
    }

    if (error || !aiData) {
        return (
            <Card className="border-0 shadow-lg">
                <CardContent className="p-8 text-center text-muted-foreground">
                    {error || t('overview.noDataAvailable')}
                </CardContent>
            </Card>
        )
    }

    return (
        <div className="space-y-8 animate-in fade-in duration-500">
            {/* Cache Indicator & Regenerate Button */}
            {aiData._cached && (
                <div className="flex items-center justify-between rounded-lg border border-border bg-accent/70 px-4 py-2">
                    <p className="text-sm text-foreground">
                        <span className="font-medium">{t('overview.cachedAnalysis')}</span>
                        {aiData._generatedAt && (
                            <span className="ml-2 text-primary">
                                ({t('overview.generatedOn')} {new Date(aiData._generatedAt).toLocaleDateString('es-ES', {
                                    day: 'numeric',
                                    month: 'short',
                                    year: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit'
                                })})
                            </span>
                        )}
                    </p>
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setForceRegenerate(true)}
                        disabled={loading}
                        className="border-border text-primary hover:bg-accent"
                    >
                        <RefreshCw className="w-4 h-4 mr-2" />
                        {t('overview.regenerate')}
                    </Button>
                </div>
            )}

            {/* Executive Summary */}
            <Card
                className="relative overflow-hidden border-0 text-white shadow-lg"
                style={{ background: 'linear-gradient(90deg, var(--brand-secondary), var(--brand-primary))' }}
            >
                <div className="absolute top-0 right-0 p-4 opacity-10">
                    <Sparkles className="w-32 h-32" />
                </div>
                <CardContent className="p-8 relative z-10">
                    <div className="flex items-center gap-3 mb-4">
                        <Sparkles className="w-6 h-6 text-yellow-300" />
                        <h2 className="text-xl font-bold">{t('overview.executiveSummary')}</h2>
                    </div>
                    <p className="text-lg font-light leading-relaxed text-white/88">
                        {aiData.summary}
                    </p>
                </CardContent>
            </Card>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Highlights */}
                <div className="space-y-4">
                    <h3 className="flex items-center gap-2 text-lg font-semibold text-foreground">
                        <TrendingUp className="w-5 h-5 text-green-600" />
                        {t('overview.highlights')}
                    </h3>
                    <div className="space-y-4">
                        {aiData.highlights.map((item, idx) => (
                            <Card key={idx} className="border-l-4 border-l-green-500 shadow-md hover:shadow-lg transition-shadow">
                                <CardContent className="p-4">
                                    <div className="flex justify-between items-start">
                                        <div>
                                            <h4 className="font-semibold text-foreground">{item.title}</h4>
                                            {item.value && <p className="text-2xl font-bold text-green-600 my-1">{item.value}</p>}
                                            <p className="text-sm text-muted-foreground">{item.description}</p>
                                        </div>
                                        {item.trend === 'up' && <ArrowUp className="w-5 h-5 text-green-500" />}
                                        {item.trend === 'down' && <ArrowDown className="w-5 h-5 text-red-500" />}
                                        {item.trend === 'neutral' && <Minus className="w-5 h-5 text-gray-400" />}
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                </div>

                {/* Alerts & Risks */}
                <div className="space-y-4">
                    <h3 className="text-lg font-semibold flex items-center gap-2 text-gray-800">
                        <AlertTriangle className="w-5 h-5 text-orange-500" />
                        {t('overview.attentionRequired')}
                    </h3>
                    <div className="space-y-4">
                        {aiData.alerts.length > 0 ? (
                            aiData.alerts.map((item, idx) => (
                                <Card key={idx} className={`border-l-4 shadow-md ${item.severity === 'high' ? 'border-l-red-500 bg-red-50/50' : 'border-l-orange-400'}`}>
                                    <CardContent className="p-4">
                                        <h4 className="font-semibold text-gray-800 flex items-center gap-2">
                                            {item.title}
                                            {item.severity === 'high' && <span className="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-full">{t('overview.critical')}</span>}
                                        </h4>
                                        <p className="text-sm text-gray-700 mt-1">{item.description}</p>
                                    </CardContent>
                                </Card>
                            ))
                        ) : (
                            <Card className="border-dashed border-2 bg-gray-50">
                                <CardContent className="p-6 text-center text-gray-500 text-sm">
                                    {t('overview.noAlerts')}
                                </CardContent>
                            </Card>
                        )}
                    </div>
                </div>
            </div>

            {/* Recommendations */}
            <div className="space-y-4">
                <h3 className="flex items-center gap-2 text-lg font-semibold text-foreground">
                    <Lightbulb className="w-5 h-5 text-blue-500" />
                    {t('overview.strategicRecommendations')}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {aiData.recommendations.map((item, idx) => (
                        <Card key={idx} className="bg-gradient-to-br from-white to-blue-50/30 shadow-md transition-transform hover:-translate-y-1 hover:shadow-lg">
                            <CardContent className="p-5">
                                <h4 className="mb-2 font-semibold text-foreground">{item.title}</h4>
                                <p className="text-sm leading-relaxed text-muted-foreground">{item.description}</p>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            </div>

            {/* LLM Visibility Section */}
            {aiData.llmVisibility && (
                <div className="space-y-4">
                    <h3 className="flex items-center gap-2 text-lg font-semibold text-foreground">
                        <Bot className="w-5 h-5 text-purple-600" />
                        Visibilidad en IA (ChatGPT, Copilot, Claude, Gemini)
                    </h3>
                    <Card className="border-l-4 border-l-primary shadow-lg">
                        <CardContent className="p-6">
                            <div className="flex items-center gap-6 mb-4">
                                <div className="text-center">
                                    <div className={`text-4xl font-bold ${aiData.llmVisibility.score >= 70 ? 'text-green-600' : aiData.llmVisibility.score >= 40 ? 'text-yellow-600' : 'text-red-600'}`}>
                                        {aiData.llmVisibility.score}/100
                                    </div>
                                    <p className="text-sm text-muted-foreground">Score AI</p>
                                </div>
                                <p className="flex-1 text-muted-foreground">{aiData.llmVisibility.analysis}</p>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                                <div className="bg-green-50 rounded-lg p-4">
                                    <h4 className="font-semibold text-green-800 flex items-center gap-2 mb-2">
                                        <CheckCircle className="w-4 h-4" /> Fortalezas
                                    </h4>
                                    <ul className="text-sm text-green-700 space-y-1">
                                        {aiData.llmVisibility.strengths.map((s, i) => (
                                            <li key={i}>• {s}</li>
                                        ))}
                                    </ul>
                                </div>
                                <div className="rounded-lg bg-purple-50 p-4">
                                    <h4 className="mb-2 flex items-center gap-2 font-semibold text-foreground">
                                        <Zap className="w-4 h-4" /> Mejoras Sugeridas
                                    </h4>
                                    <ul className="space-y-1 text-sm text-muted-foreground">
                                        {aiData.llmVisibility.improvements.map((s, i) => (
                                            <li key={i}>• {s}</li>
                                        ))}
                                    </ul>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            )}

            {/* SEO Keywords Section */}
            {aiData.seoKeywords && (
                <div className="space-y-4">
                    <h3 className="flex items-center gap-2 text-lg font-semibold text-foreground">
                        <Search className="w-5 h-5 text-teal-600" />
                        Recomendaciones de Palabras Clave SEO
                    </h3>
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                        {/* Keywords to Optimize */}
                        <Card className="shadow-md">
                            <CardHeader className="pb-2">
                                <CardTitle className="text-sm font-semibold text-teal-700 flex items-center gap-2">
                                    <Target className="w-4 h-4" /> Keywords a Optimizar
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="pt-0">
                                <div className="space-y-2">
                                    {aiData.seoKeywords.toOptimize.slice(0, 5).map((kw, i) => (
                                        <div key={i} className="bg-gray-50 rounded p-2 text-sm">
                                            <div className="flex justify-between items-center">
                                                <span className="font-medium text-gray-800">{kw.keyword}</span>
                                                <span className={`text-xs px-2 py-0.5 rounded ${kw.potential === 'high' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                                                    {kw.potential === 'high' ? 'Alto' : 'Medio'}
                                                </span>
                                            </div>
                                            <p className="text-xs text-gray-600 mt-1">{kw.action}</p>
                                        </div>
                                    ))}
                                </div>
                            </CardContent>
                        </Card>

                        {/* Opportunities */}
                        <Card className="shadow-md">
                            <CardHeader className="pb-2">
                                <CardTitle className="flex items-center gap-2 text-sm font-semibold text-foreground">
                                    <TrendingUp className="w-4 h-4" /> Oportunidades
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="pt-0">
                                <div className="space-y-2">
                                    {aiData.seoKeywords.opportunities.slice(0, 5).map((opp, i) => (
                                        <div key={i} className="rounded bg-blue-50 p-2 text-sm">
                                            <span className="font-medium text-foreground">{opp.keyword}</span>
                                            <p className="mt-1 text-xs text-muted-foreground">{opp.reason}</p>
                                        </div>
                                    ))}
                                </div>
                            </CardContent>
                        </Card>

                        {/* Content Gaps */}
                        <Card className="shadow-md">
                            <CardHeader className="pb-2">
                                <CardTitle className="text-sm font-semibold text-orange-700 flex items-center gap-2">
                                    <AlertTriangle className="w-4 h-4" /> Brechas de Contenido
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="pt-0">
                                <ul className="space-y-2 text-sm text-gray-700">
                                    {aiData.seoKeywords.contentGaps.slice(0, 5).map((gap, i) => (
                                        <li key={i} className="flex items-start gap-2">
                                            <span className="text-orange-500 mt-1">•</span>
                                            {gap}
                                        </li>
                                    ))}
                                </ul>
                            </CardContent>
                        </Card>
                    </div>
                </div>
            )}

            {/* Social Insights Section */}
            {aiData.socialInsights && (
                <div className="space-y-4">
                    <h3 className="flex items-center gap-2 text-lg font-semibold text-foreground">
                        <Share2 className="w-5 h-5 text-pink-600" />
                        Insights de Redes Sociales
                    </h3>
                    <Card className="shadow-lg bg-gradient-to-r from-pink-50 to-purple-50">
                        <CardContent className="p-6">
                            <p className="mb-4 text-muted-foreground">{aiData.socialInsights.summary}</p>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div className="bg-white rounded-lg p-4 shadow-sm">
                                    <h4 className="mb-2 text-sm font-semibold text-foreground">Mejor Contenido</h4>
                                    <p className="text-sm text-muted-foreground">{aiData.socialInsights.bestPerformingContent}</p>
                                </div>
                                <div className="bg-white rounded-lg p-4 shadow-sm">
                                    <h4 className="mb-2 text-sm font-semibold text-foreground">Recomendaciones de Publicación</h4>
                                    <ul className="space-y-1 text-xs text-muted-foreground">
                                        {aiData.socialInsights.postingRecommendations.slice(0, 3).map((rec, i) => (
                                            <li key={i}>• {rec}</li>
                                        ))}
                                    </ul>
                                </div>
                                <div className="bg-white rounded-lg p-4 shadow-sm">
                                    <h4 className="mb-2 text-sm font-semibold text-foreground">Ideas de Contenido</h4>
                                    <ul className="space-y-1 text-xs text-muted-foreground">
                                        {aiData.socialInsights.contentIdeas.slice(0, 3).map((idea, i) => (
                                            <li key={i}>• {idea}</li>
                                        ))}
                                    </ul>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            )}

            {/* Competitor Analysis Section */}
            {aiData.competitorAnalysis && (
                <div className="space-y-4">
                    <h3 className="flex items-center gap-2 text-lg font-semibold text-foreground">
                        <Users className="w-5 h-5 text-indigo-600" />
                        Análisis de Competencia
                    </h3>
                    <Card className="border-l-4 border-l-secondary shadow-lg">
                        <CardContent className="p-6">
                            {/* Identified Competitors */}
                            <div className="mb-4">
                                <h4 className="mb-2 text-sm font-semibold text-foreground">Competidores Identificados:</h4>
                                <div className="flex flex-wrap gap-2">
                                    {aiData.competitorAnalysis.identifiedCompetitors.map((comp, i) => (
                                        <span key={i} className="rounded-full bg-indigo-100 px-3 py-1 text-sm font-medium text-foreground">
                                            {comp}
                                        </span>
                                    ))}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                                {/* Our Strengths */}
                                <div className="bg-green-50 rounded-lg p-4">
                                    <h4 className="font-semibold text-green-800 flex items-center gap-2 mb-2">
                                        <CheckCircle className="w-4 h-4" /> Nuestras Fortalezas
                                    </h4>
                                    <ul className="text-sm text-green-700 space-y-1">
                                        {aiData.competitorAnalysis.ourStrengths.map((s, i) => (
                                            <li key={i}>✓ {s}</li>
                                        ))}
                                    </ul>
                                </div>

                                {/* Their Strengths */}
                                <div className="bg-red-50 rounded-lg p-4">
                                    <h4 className="font-semibold text-red-800 flex items-center gap-2 mb-2">
                                        <XCircle className="w-4 h-4" /> Fortalezas de Competidores
                                    </h4>
                                    <ul className="text-sm text-red-700 space-y-1">
                                        {aiData.competitorAnalysis.theirStrengths.map((s, i) => (
                                            <li key={i}>• {s}</li>
                                        ))}
                                    </ul>
                                </div>
                            </div>

                            {/* Opportunity Gaps */}
                            <div className="bg-yellow-50 rounded-lg p-4 mb-4">
                                <h4 className="font-semibold text-yellow-800 mb-2">Brechas de Oportunidad</h4>
                                <ul className="text-sm text-yellow-700 space-y-1">
                                    {aiData.competitorAnalysis.opportunityGaps.map((gap, i) => (
                                        <li key={i}>→ {gap}</li>
                                    ))}
                                </ul>
                            </div>

                            {/* Action Plan */}
                            <div className="rounded-lg bg-indigo-50 p-4">
                                <h4 className="mb-2 flex items-center gap-2 font-semibold text-foreground">
                                    <Zap className="w-4 h-4" /> Plan de Acción
                                </h4>
                                <ol className="ml-4 list-decimal space-y-1 text-sm text-muted-foreground">
                                    {aiData.competitorAnalysis.actionPlan.map((action, i) => (
                                        <li key={i}>{action}</li>
                                    ))}
                                </ol>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            )}
        </div>
    )
}
