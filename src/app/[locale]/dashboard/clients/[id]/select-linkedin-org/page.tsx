'use client'

import React, { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Loader2, CheckCircle, RefreshCcw, Building2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { toast } from 'react-hot-toast'
import Link from 'next/link'

interface Organization {
    id: number
    vanityName: string
    localizedName: string
    logoV2?: any
}

export default function SelectLinkedInOrgPage() {
    const params = useParams()
    const router = useRouter()
    const t = useTranslations('selectLinkedinOrg')

    // params.id is likely an array or string depending on Next.js version/routing, usually string for [id]
    const clientId = params.id as string

    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [organizations, setOrganizations] = useState<Organization[]>([])
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
        fetchOrganizations()
    }, [])

    const fetchOrganizations = async () => {
        try {
            setLoading(true)
            // Fetch organizations from our API (which fetches from LinkedIn using the cookie token)
            const res = await fetch('/api/auth/linkedin/organizations')

            if (!res.ok) {
                if (res.status === 401) {
                    setError(t('messages.unauthorized'))
                    return
                }
                throw new Error('Failed to fetch organizations')
            }

            const data = await res.json()
            setOrganizations(data.elements || [])
        } catch (err) {
            console.error(err)
            setError(t('messages.fetchError'))
        } finally {
            setLoading(false)
        }
    }

    const handleSelect = async (org: Organization) => {
        try {
            setSaving(true)
            const res = await fetch('/api/auth/linkedin/select', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    clientId,
                    organizationId: org.id.toString(),
                    organizationName: org.localizedName
                })
            })

            if (!res.ok) throw new Error('Failed to save selection')

            toast.success(t('messages.connectSuccess'))
            router.push(`/es/dashboard/clients/${clientId}`)
            router.refresh()
        } catch (err) {
            console.error(err)
            toast.error(t('messages.connectError'))
        } finally {
            setSaving(false)
        }
    }

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[60vh]">
                <Loader2 className="w-12 h-12 animate-spin text-blue-600 mb-4" />
                <p className="text-gray-500">{t('loading')}</p>
            </div>
        )
    }

    if (error) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-4">
                <div className="bg-red-50 p-4 rounded-full mb-4">
                    <RefreshCcw className="w-8 h-8 text-red-500" />
                </div>
                <h2 className="text-xl font-bold text-gray-800 mb-2">{t('error')}</h2>
                <p className="text-gray-600 mb-6">{error}</p>
                <div className="flex gap-4">
                    <Button variant="outline" onClick={() => window.location.reload()}>{t('retryButton')}</Button>
                    <Link href={`/es/dashboard/clients/${clientId}`}>
                        <Button variant="ghost">{t('cancelButton')}</Button>
                    </Link>
                </div>
            </div>
        )
    }

    return (
        <div className="container max-w-2xl mx-auto py-12 px-4">
            <Card>
                <CardHeader>
                    <CardTitle className="text-2xl flex items-center gap-2">
                        <Building2 className="w-6 h-6 text-blue-700" />
                        {t('title')}
                    </CardTitle>
                    <CardDescription>
                        {t('subtitle')}
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {organizations.length === 0 ? (
                        <div className="text-center py-8">
                            <p className="text-gray-500 mb-4">{t('noOrgs')}</p>
                            <Link href={`/es/dashboard/clients/${clientId}`}>
                                <Button variant="outline">{t('backButton')}</Button>
                            </Link>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {organizations.map((org) => (
                                <div
                                    key={org.id}
                                    className="flex items-center justify-between p-4 border rounded-xl hover:bg-gray-50 transition-colors group cursor-pointer"
                                    onClick={() => !saving && handleSelect(org)}
                                >
                                    <div className="flex items-center gap-4">
                                        <div className="w-12 h-12 bg-gray-200 rounded-lg flex items-center justify-center overflow-hidden">
                                            {/* Note: Logo parsing is complex in LinkedIn API v2, often nested. Skipping for MVP unless critical */}
                                            <Building2 className="w-6 h-6 text-gray-400" />
                                        </div>
                                        <div>
                                            <h3 className="font-semibold text-gray-900 group-hover:text-blue-700 transition-colors">
                                                {org.localizedName}
                                            </h3>
                                            <p className="text-sm text-gray-500">ID: {org.id}</p>
                                        </div>
                                    </div>
                                    <Button
                                        size="sm"
                                        disabled={saving}
                                        onClick={(e) => {
                                            e.stopPropagation()
                                            handleSelect(org)
                                        }}
                                    >
                                        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : t('connectButton')}
                                    </Button>
                                </div>
                            ))}
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    )
}
