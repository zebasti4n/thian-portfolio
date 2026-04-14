'use client'

import React, { useState, useEffect, useMemo } from 'react'
import { useTranslations } from 'next-intl'
import DashboardLayout from '@/components/DashboardLayout'
import { Card, CardContent } from '@/components/ui/card'
import { BarChart3, Globe, Megaphone, Share2, Search, Loader2, AlertCircle, Linkedin, Music2, Youtube, ShoppingCart, Star } from 'lucide-react'
import { cn } from '@/lib/utils'
import AnalyticsOverview from '@/components/analytics/AnalyticsOverview'
import AnalyticsWeb from '@/components/analytics/AnalyticsWeb'
import AnalyticsSEO from '@/components/analytics/AnalyticsSEO'
import AnalyticsAds from '@/components/analytics/AnalyticsAds'
import AnalyticsSocial from '@/components/analytics/AnalyticsSocial'
import AnalyticsReputation from '@/components/analytics/AnalyticsReputation'
// import AnalyticsLinkedIn from '@/components/analytics/AnalyticsLinkedIn'
import UnderConstruction from '@/components/UnderConstruction'
// import AnalyticsAIChat from '@/components/analytics/AnalyticsAIChat'

interface ClientConfig {
    id: string
    name: string
    ga4_property_id?: string | null
    gsc_domain?: string | null
    google_ads_id?: string | null
    meta_ad_account_id?: string | null
    meta_page_id?: string | null
    instagram_account_id?: string | null
}

type TabId = 'overview' | 'web' | 'seo' | 'ads' | 'social' | 'linkedin' | 'tiktok' | 'youtube' | 'ecommerce' | 'reputation'

export default function AnalyticsPage() {
    const t = useTranslations('analytics')
    const [activeTab, setActiveTab] = useState<TabId>('overview')
    const [dateRange, setDateRange] = useState('last30Days')

    // User & Role State
    const [isAdmin, setIsAdmin] = useState(false)
    const [isClient, setIsClient] = useState(false)
    const [loading, setLoading] = useState(true)

    // Client Selection
    const [clients, setClients] = useState<ClientConfig[]>([])
    const [selectedClientId, setSelectedClientId] = useState<string>('')
    const [selectedClient, setSelectedClient] = useState<ClientConfig | null>(null)

    // All available tabs
    const allTabs = [
        { id: 'overview' as TabId, label: t('tabs.overview'), icon: BarChart3 },
        { id: 'web' as TabId, label: t('tabs.web'), icon: Globe },
        { id: 'seo' as TabId, label: t('tabs.seo'), icon: Search },
        { id: 'ads' as TabId, label: t('tabs.ads'), icon: Megaphone },
        { id: 'social' as TabId, label: t('tabs.social'), icon: Share2 },
        { id: 'linkedin' as TabId, label: t('tabs.linkedin'), icon: Linkedin },
        { id: 'tiktok' as TabId, label: t('tabs.tiktok'), icon: Music2 },
        { id: 'youtube' as TabId, label: t('tabs.youtube'), icon: Youtube },
        { id: 'ecommerce' as TabId, label: t('tabs.ecommerce'), icon: ShoppingCart },
        { id: 'reputation' as TabId, label: t('tabs.reputation'), icon: Star },
    ]

    // Filter tabs based on client configuration
    const visibleTabs = useMemo(() => {
        if (!selectedClient) return allTabs // Show all if no client selected yet

        return allTabs.filter(tab => {
            switch (tab.id) {
                case 'overview':
                    return true // Always show overview
                case 'web':
                    return !!selectedClient.ga4_property_id
                case 'seo':
                    return !!selectedClient.gsc_domain
                case 'ads':
                    return !!(selectedClient.google_ads_id || selectedClient.meta_ad_account_id)
                case 'social':
                    return !!(selectedClient.meta_page_id || selectedClient.instagram_account_id)
                case 'linkedin':
                case 'tiktok':
                case 'youtube':
                case 'ecommerce':
                    return true
                default:
                    return true
            }
        })
    }, [selectedClient, allTabs])

    // Initialize: Check role and load data
    useEffect(() => {
        async function init() {
            try {
                setLoading(true)
                const resMe = await fetch('/api/auth/me')
                const meData = await resMe.json()
                const user = meData?.user

                if (!user) return

                const role = user.role?.toLowerCase()
                const isAdminRole = ['administrador', 'admin', 'super_admin'].includes(role)
                const isClientRole = ['cliente', 'customer'].includes(role)

                setIsAdmin(isAdminRole)
                setIsClient(isClientRole)

                if (isAdminRole) {
                    // Admin: Fetch all clients
                    const resClients = await fetch('/api/admin/clients')
                    const dataClients = await resClients.json()
                    if (dataClients.clients) {
                        setClients(dataClients.clients)
                    }
                } else if (isClientRole) {
                    // Client: Auto-select their own client
                    const clientId = user.client_id || user.companyId
                    if (clientId) {
                        setSelectedClientId(clientId)
                        // Fetch client details
                        try {
                            const resClient = await fetch(`/api/admin/clients/${clientId}`)
                            const dataClient = await resClient.json()
                            if (dataClient.client) {
                                setSelectedClient(dataClient.client)
                            }
                        } catch (e) {
                            console.error('Error loading client config:', e)
                        }
                    }
                } else {
                    // Agent: Also fetch all clients (read-only)
                    const resClients = await fetch('/api/admin/clients')
                    const dataClients = await resClients.json()
                    if (dataClients.clients) {
                        setClients(dataClients.clients)
                    }
                }
            } catch (e) {
                console.error("Error initializing analytics", e)
            } finally {
                setLoading(false)
            }
        }
        init()
    }, [])

    // When admin/agent selects a client, load their config
    useEffect(() => {
        if (!selectedClientId || isClient) return

        async function loadClientConfig() {
            try {
                const res = await fetch(`/api/admin/clients/${selectedClientId}`)
                const data = await res.json()
                if (data.client) {
                    setSelectedClient(data.client)
                }
            } catch (e) {
                console.error('Error loading client config:', e)
            }
        }
        loadClientConfig()
    }, [selectedClientId, isClient])

    // Ensure activeTab is valid when tabs change
    useEffect(() => {
        if (visibleTabs.length > 0 && !visibleTabs.find(t => t.id === activeTab)) {
            setActiveTab(visibleTabs[0].id)
        }
    }, [visibleTabs, activeTab])

    if (loading) {
        return (
            <DashboardLayout>
                <div className="flex items-center justify-center min-h-[400px]">
                    <Loader2 className="w-8 h-8 animate-spin text-gray-400" />
                </div>
            </DashboardLayout>
        )
    }

    // Client without configured IDs
    const hasNoConfig = isClient && selectedClient && !selectedClient.ga4_property_id && !selectedClient.gsc_domain && !selectedClient.google_ads_id && !selectedClient.meta_ad_account_id && !selectedClient.meta_page_id && !selectedClient.instagram_account_id

    if (hasNoConfig) {
        return (
            <DashboardLayout>
                <div className="flex flex-col items-center justify-center min-h-[400px] text-center">
                    <AlertCircle className="w-16 h-16 text-amber-400 mb-4" />
                    <h2 className="text-xl font-semibold text-gray-800 mb-2">{t('noConfigTitle') || 'Configuración Pendiente'}</h2>
                    <p className="text-gray-500 max-w-md">
                        {t('noConfigMessage') || 'Tu cuenta aún no tiene las plataformas de analítica configuradas. Contacta a tu gestor de cuenta para activar esta funcionalidad.'}
                    </p>
                </div>
            </DashboardLayout>
        )
    }

    return (
        <DashboardLayout>
            <div className="space-y-6">
                {/* Header & Controls */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-3xl font-bold text-gray-900">{t('title')}</h1>
                        <p className="text-gray-500 mt-1">
                            {isClient && selectedClient
                                ? selectedClient.name
                                : t('subtitle')
                            }
                        </p>
                    </div>

                    <div className="flex items-center gap-2">
                        <select
                            className="bg-white border border-gray-300 text-gray-700 text-sm rounded-lg focus:ring-sky-500 focus:border-sky-500 block p-2.5"
                            value={dateRange}
                            onChange={(e) => setDateRange(e.target.value)}
                        >
                            <option value="last7Days">{t('dateRange.last7Days')}</option>
                            <option value="last30Days">{t('dateRange.last30Days')}</option>
                            <option value="thisMonth">{t('dateRange.thisMonth')}</option>
                            <option value="lastMonth">{t('dateRange.lastMonth')}</option>
                            <option value="last90Days">{t('dateRange.last90Days')}</option>
                        </select>
                    </div>
                </div>

                {/* Client Selector - Only for Admin/Agent */}
                {!isClient && clients.length > 0 && (
                    <div className="w-full md:w-1/3">
                        <select
                            className="w-full bg-white border border-gray-300 text-gray-700 text-sm rounded-lg focus:ring-sky-500 focus:border-sky-500 block p-2.5"
                            value={selectedClientId}
                            onChange={(e) => setSelectedClientId(e.target.value)}
                        >
                            <option value="">{t('selectClient') || 'Selecciona un cliente...'}</option>
                            {clients.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.name} {c.ga4_property_id ? '✅' : ''}
                                </option>
                            ))}
                        </select>
                    </div>
                )}

                {/* Message when no client selected (Admin/Agent only) */}
                {!isClient && !selectedClientId && (
                    <Card className="border-dashed border-2 border-gray-200">
                        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                            <BarChart3 className="w-12 h-12 text-gray-300 mb-4" />
                            <p className="text-gray-500">
                                {t('selectClientPrompt') || 'Selecciona un cliente para ver sus analíticas'}
                            </p>
                        </CardContent>
                    </Card>
                )}

                {/* Show analytics when client is selected */}
                {selectedClientId && (
                    <>
                        {/* Tabs Navigation */}
                        <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-1">
                            {visibleTabs.map((tab) => {
                                const Icon = tab.icon
                                const isActive = activeTab === tab.id
                                return (
                                    <button
                                        key={tab.id}
                                        onClick={() => setActiveTab(tab.id)}
                                        className={cn(
                                            "flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-t-lg transition-colors border-b-2",
                                            isActive
                                                ? "border-sky-500 text-sky-600 bg-sky-50/50"
                                                : "border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50"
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
                            {activeTab === 'overview' ? (
                                <AnalyticsOverview dateRange={dateRange} companyId={selectedClientId} />
                            ) : activeTab === 'web' ? (
                                <AnalyticsWeb dateRange={dateRange} companyId={selectedClientId} />
                            ) : activeTab === 'seo' ? (
                            <AnalyticsSEO dateRange={dateRange} companyId={selectedClientId} isAdmin={isAdmin} />
                            ) : activeTab === 'ads' ? (
                                <AnalyticsAds dateRange={dateRange} companyId={selectedClientId} />
                            ) : activeTab === 'social' ? (
                                <AnalyticsSocial dateRange={dateRange} companyId={selectedClientId} />
                            ) : activeTab === 'linkedin' ? (
                                <UnderConstruction title="LinkedIn Analytics" description={t('comingSoonDescription') || "Próximamente podrás ver tus métricas de LinkedIn aquí."} />
                            ) : activeTab === 'tiktok' ? (
                                <UnderConstruction title="TikTok Ads & Insights" description={t('comingSoonDescription') || "Próximamente podrás ver tus métricas de TikTok aquí."} />
                            ) : activeTab === 'youtube' ? (
                                <UnderConstruction title="YouTube Analytics" description={t('comingSoonDescription') || "Próximamente podrás ver tus métricas de YouTube aquí."} />
                            ) : activeTab === 'ecommerce' ? (
                                <UnderConstruction title="E-commerce Analytics" description={t('comingSoonDescription') || "Próximamente podrás integrar tus tiendas de Shopify, WooCommerce y VTEX."} />
                            ) : activeTab === 'reputation' ? (
                                <AnalyticsReputation companyId={selectedClientId} />
                            ) : null}
                        </div>
                    </>
                )}
            </div>

            {/* AI Assistant Chatbot - Disabled for now */}
            {/* <AnalyticsAIChat
                companyId={selectedClientId}
                context={{
                    clientName: selectedClient?.name,
                    activeTab: activeTab,
                    dateRange: dateRange,
                    platforms: {
                        googleAnalytics: !!selectedClient?.ga4_property_id,
                        searchConsole: !!selectedClient?.gsc_domain,
                        googleAds: !!selectedClient?.google_ads_id,
                        metaAds: !!selectedClient?.meta_ad_account_id
                    }
                }}
            /> */}
        </DashboardLayout>
    )
}
