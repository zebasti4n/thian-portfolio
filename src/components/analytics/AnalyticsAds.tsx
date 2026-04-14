'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'
import { Megaphone, Search, Linkedin, Music2, LayoutGrid } from 'lucide-react'
import AnalyticsAdsMeta from './AnalyticsAdsMeta'
import AnalyticsAdsGoogle from './AnalyticsAdsGoogle'
import UnderConstruction from '@/components/UnderConstruction'

interface AnalyticsAdsProps {
    dateRange: string
    companyId?: string
}

type AdsTab = 'meta' | 'google' | 'tiktok' | 'linkedin'

export default function AnalyticsAds({ dateRange, companyId }: AnalyticsAdsProps) {
    const t = useTranslations('analytics')
    const [activeTab, setActiveTab] = useState<AdsTab>('meta')

    const tabs = [
        { id: 'meta' as AdsTab, label: t('tabs.meta_ads'), icon: Megaphone },
        { id: 'google' as AdsTab, label: t('tabs.google_ads'), icon: Search },
        { id: 'tiktok' as AdsTab, label: t('tabs.tiktok_ads'), icon: Music2 },
        { id: 'linkedin' as AdsTab, label: t('tabs.linkedin_ads'), icon: Linkedin },
    ]

    return (
        <div className="space-y-6">
            {/* Sub-tabs Navigation */}
            <div className="flex flex-wrap gap-2 mb-6">
                {tabs.map((tab) => {
                    const Icon = tab.icon
                    const isActive = activeTab === tab.id
                    return (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={cn(
                                "flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-full transition-all border",
                                isActive
                                    ? "bg-sky-50 border-sky-200 text-sky-700 shadow-sm"
                                    : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                            )}
                        >
                            <Icon className="w-4 h-4" />
                            {tab.label}
                        </button>
                    )
                })}
            </div>

            {/* Content Area */}
            <div className="min-h-[400px]">
                {activeTab === 'meta' && (
                    <AnalyticsAdsMeta dateRange={dateRange} companyId={companyId} />
                )}

                {activeTab === 'google' && (
                    <AnalyticsAdsGoogle dateRange={dateRange} companyId={companyId} />
                )}

                {activeTab === 'tiktok' && (
                    <UnderConstruction
                        title="TikTok Ads"
                        description={t('comingSoonDescription') || "Próximamente podrás ver el rendimiento de tus campañas de TikTok Ads aquí."}
                    />
                )}

                {activeTab === 'linkedin' && (
                    <UnderConstruction
                        title="LinkedIn Ads"
                        description={t('comingSoonDescription') || "Próximamente podrás ver el rendimiento de tus campañas de LinkedIn Ads aquí."}
                    />
                )}
            </div>
        </div>
    )
}
