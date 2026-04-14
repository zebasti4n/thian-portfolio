import { useState, useEffect } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { useTranslations } from 'next-intl'
import { Star, MessageSquare, Facebook, MapPin, Loader2, ChevronLeft, ChevronRight, Quote } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'

interface Review {
    id: string
    author: string
    avatar?: string
    rating: number
    comment: string
    date: string
    source: 'google' | 'facebook'
}

interface ReputationData {
    summary: {
        totalReviews: number
        averageRating: number
    }
    sources: {
        google: { totalReviews: number; averageRating: number }
        facebook: { totalReviews: number; averageRating: number }
    }
    reviews: Review[]
}

export default function AnalyticsReputation({ companyId }: { companyId: string }) {
    const t = useTranslations('analytics.reputation')
    const [data, setData] = useState<ReputationData | null>(null)
    const [loading, setLoading] = useState(true)
    const [currentReviewIndex, setCurrentReviewIndex] = useState(0)

    useEffect(() => {
        async function loadData() {
            try {
                setLoading(true)
                const res = await fetch(`/api/analytics/reputation?clientId=${companyId}`)
                if (res.ok) {
                    const json = await res.json()
                    setData(json)
                }
            } catch (error) {
                console.error('Failed to load reputation data', error)
            } finally {
                setLoading(false)
            }
        }
        if (companyId) loadData()
    }, [companyId])

    const nextReview = () => {
        if (!data?.reviews) return
        setCurrentReviewIndex((prev) => (prev + 1) % data.reviews.length)
    }

    const prevReview = () => {
        if (!data?.reviews) return
        setCurrentReviewIndex((prev) => (prev - 1 + data.reviews.length) % data.reviews.length)
    }

    if (loading) {
        return (
            <div className="flex h-64 items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
        )
    }

    if (!data || data.summary.totalReviews === 0) {
        return (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/60 p-12 text-center">
                <MessageSquare className="mb-4 h-12 w-12 text-muted-foreground" />
                <h3 className="text-lg font-medium text-foreground">{t('noReviews')}</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                    Connect your Google Business Profile or Facebook Page to see reviews here.
                </p>
            </div>
        )
    }

    const currentReview = data.reviews[currentReviewIndex]

    return (
        <div className="space-y-6">
            {/* KPI Cards */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <Card>
                    <CardContent className="flex items-center gap-4 p-6">
                        <div className="rounded-full bg-yellow-100 p-3">
                            <Star className="h-6 w-6 text-yellow-600" />
                        </div>
                        <div>
                            <p className="text-sm font-medium text-muted-foreground">{t('averageRating')}</p>
                            <div className="flex items-baseline gap-2">
                                <h3 className="text-2xl font-bold text-foreground">{data.summary.averageRating.toFixed(1)}</h3>
                                <span className="text-xs text-muted-foreground">/ 5.0</span>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardContent className="flex items-center gap-4 p-6">
                        <div
                            className="rounded-full p-3"
                            style={{ backgroundColor: 'color-mix(in srgb, var(--brand-primary) 12%, white)' }}
                        >
                            <MessageSquare className="h-6 w-6" style={{ color: 'var(--brand-primary)' }} />
                        </div>
                        <div>
                            <p className="text-sm font-medium text-muted-foreground">{t('totalReviews')}</p>
                            <h3 className="text-2xl font-bold text-foreground">{data.summary.totalReviews}</h3>
                        </div>
                    </CardContent>
                </Card>

                {/* Source Breakdown */}
                <Card className="col-span-2">
                    <CardContent className="flex h-full items-center justify-around p-6">
                        <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-red-100">
                                <MapPin className="h-5 w-5 text-red-600" />
                            </div>
                            <div>
                                <p className="text-xs text-muted-foreground">{t('sources.google')}</p>
                                <div className="flex items-center gap-2">
                                    <span className="font-bold text-foreground">{data.sources.google.averageRating.toFixed(1)}</span>
                                    <span className="text-xs text-muted-foreground">({data.sources.google.totalReviews})</span>
                                </div>
                            </div>
                        </div>
                        <div className="h-8 w-px bg-border" />
                        <div className="flex items-center gap-3">
                            <div
                                className="flex h-10 w-10 items-center justify-center rounded-full"
                                style={{ backgroundColor: 'color-mix(in srgb, var(--brand-primary) 12%, white)' }}
                            >
                                <Facebook className="h-5 w-5" style={{ color: 'var(--brand-primary)' }} />
                            </div>
                            <div>
                                <p className="text-xs text-muted-foreground">{t('sources.facebook')}</p>
                                <div className="flex items-center gap-2">
                                    <span className="font-bold text-foreground">{data.sources.facebook.averageRating.toFixed(1)}</span>
                                    <span className="text-xs text-muted-foreground">({data.sources.facebook.totalReviews})</span>
                                </div>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Review Carousel */}
            <div
                className="relative overflow-hidden rounded-2xl p-8 shadow-xl"
                style={{ background: 'linear-gradient(135deg, var(--brand-primary), var(--brand-secondary))' }}
            >
                <div className="absolute top-0 right-0 p-4 opacity-10">
                    <Quote className="h-32 w-32 text-white" />
                </div>

                <div className="relative z-10 mx-auto max-w-4xl">
                    <div className="mb-4 flex items-center justify-between text-white/80">
                        <h3 className="text-lg font-medium">{t('latestReviews')}</h3>
                        <div className="flex gap-2">
                            <button onClick={prevReview} className="rounded-full bg-white/20 p-2 hover:bg-white/30 transition">
                                <ChevronLeft className="h-5 w-5 text-white" />
                            </button>
                            <button onClick={nextReview} className="rounded-full bg-white/20 p-2 hover:bg-white/30 transition">
                                <ChevronRight className="h-5 w-5 text-white" />
                            </button>
                        </div>
                    </div>

                    <AnimatePresence mode='wait'>
                        <motion.div
                            key={currentReview.id}
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -20 }}
                            transition={{ duration: 0.3 }}
                            className="bg-white/10 backdrop-blur-md rounded-xl p-6 border border-white/20 shadow-inner"
                        >
                            <div className="flex gap-4">
                                {currentReview.avatar ? (
                                    <img src={currentReview.avatar} alt={currentReview.author} className="h-12 w-12 rounded-full border-2 border-white/50" />
                                ) : (
                                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/20 text-lg font-bold text-white uppercase">
                                        {currentReview.author.charAt(0)}
                                    </div>
                                )}
                                <div className="flex-1">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <h4 className="font-bold text-white text-lg">{currentReview.author}</h4>
                                            <div className="flex items-center gap-1">
                                                {/* Render Stars */}
                                                {[1, 2, 3, 4, 5].map((s) => (
                                                    <Star
                                                        key={s}
                                                        className={`h-4 w-4 ${s <= currentReview.rating ? 'text-yellow-400 fill-yellow-400' : 'text-gray-400'}`}
                                                    />
                                                ))}
                                                <span className="ml-2 text-xs text-white/60">
                                                    via {currentReview.source === 'google' ? 'Google' : 'Facebook'}
                                                </span>
                                            </div>
                                        </div>
                                        <span className="text-sm text-white/60">
                                            {new Date(currentReview.date).toLocaleDateString()}
                                        </span>
                                    </div>
                                    <p className="mt-4 text-lg italic leading-relaxed text-white/90">
                                        &ldquo;{currentReview.comment}&rdquo;
                                    </p>
                                </div>
                            </div>
                        </motion.div>
                    </AnimatePresence>

                    {/* Dots Indicator */}
                    <div className="mt-6 flex justify-center gap-2">
                        {data.reviews.slice(0, 5).map((_, idx) => ( // Only show dots for first 5 for UI cleanliness if many reviews
                            <button
                                key={idx}
                                onClick={() => setCurrentReviewIndex(idx)}
                                className={`h-2 w-2 rounded-full transition-all ${idx === currentReviewIndex ? 'bg-white w-6' : 'bg-white/30'}`}
                            />
                        ))}
                    </div>
                </div>
            </div>

            {/* List of recent reviews */}
            <div className="space-y-4">
                <h3 className="text-lg font-semibold text-foreground">All Recent Reviews</h3>
                <div className="grid gap-4 md:grid-cols-2">
                    {data.reviews.map((review) => (
                        <div key={review.id} className="rounded-lg border border-border bg-card p-4 shadow-sm transition hover:shadow-md">
                            <div className="flex items-start justify-between">
                                <div className="flex items-center gap-3">
                                    <div
                                        className="flex h-8 w-8 items-center justify-center rounded-full"
                                        style={{
                                            backgroundColor: review.source === 'google'
                                                ? 'color-mix(in srgb, var(--brand-tertiary) 24%, white)'
                                                : 'color-mix(in srgb, var(--brand-primary) 12%, white)',
                                            color: review.source === 'google' ? 'var(--brand-secondary)' : 'var(--brand-primary)',
                                        }}
                                    >
                                        {review.source === 'google' ? <MapPin className="h-4 w-4" /> : <Facebook className="h-4 w-4" />}
                                    </div>
                                    <div>
                                        <p className="text-sm font-bold text-foreground">{review.author}</p>
                                        <div className="flex items-center gap-1">
                                            <Star className="h-3 w-3 text-yellow-400 fill-yellow-400" />
                                            <span className="text-xs font-medium text-muted-foreground">{review.rating}</span>
                                        </div>
                                    </div>
                                </div>
                                <span className="text-xs text-muted-foreground">{new Date(review.date).toLocaleDateString()}</span>
                            </div>
                            <p className="mt-3 line-clamp-3 text-sm text-muted-foreground">&ldquo;{review.comment}&rdquo;</p>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    )
}
