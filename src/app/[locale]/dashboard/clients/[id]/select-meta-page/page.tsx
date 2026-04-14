'use client'

import React, { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import DashboardLayout from '@/components/DashboardLayout'
import { Loader2, Check, ArrowLeft } from 'lucide-react'
import { motion } from 'framer-motion'
import { toast } from 'react-hot-toast'
import { useTranslations } from 'next-intl'

interface Page {
    id: string
    name: string
    picture?: string
    hasInstagram: boolean
    instagramId?: string
}

export default function SelectMetaPagePage() {
    const t = useTranslations('selectMetaPage')
    const { id: clientId } = useParams()
    const router = useRouter()
    const [pages, setPages] = useState<Page[]>([])
    const [loading, setLoading] = useState(true)
    const [selecting, setSelecting] = useState<string | null>(null)
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
        fetchPages()
    }, [])

    const fetchPages = async () => {
        try {
            const res = await fetch('/api/auth/meta/pages')
            const data = await res.json()

            if (data.error) {
                setError(data.error)
            } else {
                setPages(data.pages || [])
            }
        } catch (err) {
            setError(t('error'))
        } finally {
            setLoading(false)
        }
    }

    const selectPage = async (pageId: string) => {
        setSelecting(pageId)
        try {
            const res = await fetch('/api/auth/meta/select', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ pageId })
            })

            const data = await res.json()

            if (data.error) {
                toast.error(data.error)
                setSelecting(null)
            } else {
                toast.success(t('connectSuccess'))
                router.push(`/es/dashboard/clients/${clientId}?meta_connected=true`)
            }
        } catch (err) {
            toast.error(t('connectError'))
            setSelecting(null)
        }
    }

    return (
        <DashboardLayout>
            <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-purple-50/20 p-8">
                <div className="max-w-3xl mx-auto">
                    <Button
                        variant="ghost"
                        onClick={() => router.push(`/es/dashboard/clients/${clientId}`)}
                        className="mb-6 text-slate-600 hover:text-slate-800"
                    >
                        <ArrowLeft className="w-4 h-4 mr-2" />
                        {t('backButton')}
                    </Button>

                    <Card className="rounded-[2rem] border-0 shadow-2xl shadow-blue-200/30 overflow-hidden">
                        <CardHeader className="p-8 bg-gradient-to-r from-blue-600 to-purple-600 text-white">
                            <CardTitle className="text-2xl font-bold flex items-center gap-3">
                                <svg className="w-8 h-8" viewBox="0 0 24 24" fill="currentColor">
                                    <path d="M12 2.03998C6.5 2.03998 2 6.52998 2 12.06C2 17.06 5.66 21.21 10.44 21.96V14.96H7.9V12.06H10.44V9.84998C10.44 7.33998 11.93 5.95998 14.15 5.95998C15.21 5.95998 16.12 6.03998 16.39 6.07998V8.69998H14.86C13.65 8.69998 13.42 9.27998 13.42 10.09V12.06H16.33L15.86 14.96H13.42V21.96C18.2 21.21 21.86 17.06 21.86 12.06C21.86 6.52998 17.36 2.03998 12 2.03998Z" />
                                </svg>
                                {t('title')}
                            </CardTitle>
                            <p className="text-blue-100 mt-2">
                                {t('subtitle')}
                            </p>
                        </CardHeader>

                        <CardContent className="p-8">
                            {loading && (
                                <div className="flex items-center justify-center py-12">
                                    <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
                                    <span className="ml-3 text-slate-600">{t('loading')}</span>
                                </div>
                            )}

                            {error && (
                                <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center">
                                    <p className="text-red-700 font-medium">{error}</p>
                                    <Button
                                        onClick={() => router.push(`/es/dashboard/clients/${clientId}`)}
                                        className="mt-4"
                                        variant="outline"
                                    >
                                        {t('retryButton')}
                                    </Button>
                                </div>
                            )}

                            {!loading && !error && pages.length === 0 && (
                                <div className="text-center py-12">
                                    <p className="text-slate-600">{t('noPages')}</p>
                                    <p className="text-slate-500 text-sm mt-2">
                                        {t('permissionsTip')}
                                    </p>
                                </div>
                            )}

                            {!loading && !error && pages.length > 0 && (
                                <div className="space-y-4">
                                    {pages.map((page, idx) => (
                                        <motion.div
                                            key={page.id}
                                            initial={{ opacity: 0, y: 20 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ delay: idx * 0.1 }}
                                            className={`p-6 rounded-2xl border-2 transition-all cursor-pointer ${selecting === page.id
                                                ? 'border-blue-500 bg-blue-50'
                                                : 'border-slate-200 hover:border-blue-300 hover:bg-slate-50'
                                                }`}
                                            onClick={() => !selecting && selectPage(page.id)}
                                        >
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-4">
                                                    {page.picture ? (
                                                        <img
                                                            src={page.picture}
                                                            alt={page.name}
                                                            className="w-14 h-14 rounded-xl object-cover"
                                                        />
                                                    ) : (
                                                        <div className="w-14 h-14 rounded-xl bg-blue-100 flex items-center justify-center">
                                                            <svg className="w-7 h-7 text-blue-600" viewBox="0 0 24 24" fill="currentColor">
                                                                <path d="M12 2.03998C6.5 2.03998 2 6.52998 2 12.06C2 17.06 5.66 21.21 10.44 21.96V14.96H7.9V12.06H10.44V9.84998C10.44 7.33998 11.93 5.95998 14.15 5.95998C15.21 5.95998 16.12 6.03998 16.39 6.07998V8.69998H14.86C13.65 8.69998 13.42 9.27998 13.42 10.09V12.06H16.33L15.86 14.96H13.42V21.96C18.2 21.21 21.86 17.06 21.86 12.06C21.86 6.52998 17.36 2.03998 12 2.03998Z" />
                                                            </svg>
                                                        </div>
                                                    )}
                                                    <div>
                                                        <h3 className="font-bold text-slate-800 text-lg">{page.name}</h3>
                                                        <p className="text-sm text-slate-500">ID: {page.id}</p>
                                                        {page.hasInstagram && (
                                                            <span className="inline-flex items-center gap-1 mt-1 text-xs text-pink-600 bg-pink-50 px-2 py-0.5 rounded-full">
                                                                <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor">
                                                                    <path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2m-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6m9.65 1.5a1.25 1.25 0 0 1 1.25 1.25A1.25 1.25 0 0 1 17.25 8 1.25 1.25 0 0 1 16 6.75a1.25 1.25 0 0 1 1.25-1.25M12 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5m0 2a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3z" />
                                                                </svg>
                                                                {t('instagramConnected')}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                                <div>
                                                    {selecting === page.id ? (
                                                        <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
                                                    ) : (
                                                        <Button
                                                            className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl"
                                                            disabled={!!selecting}
                                                        >
                                                            <Check className="w-4 h-4 mr-2" />
                                                            {t('selectButton')}
                                                        </Button>
                                                    )}
                                                </div>
                                            </div>
                                        </motion.div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>
        </DashboardLayout>
    )
}
