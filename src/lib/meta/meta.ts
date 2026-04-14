/**
 * Meta Marketing API Helper
 * Fetches ad performance data from Facebook/Instagram Ads
 */

const META_API_VERSION = 'v18.0'
const META_BASE_URL = `https://graph.facebook.com/${META_API_VERSION}`

interface MetaAdInsight {
    date_start: string
    date_stop: string
    impressions: string
    reach: string
    clicks: string
    spend: string
    cpc: string
    cpm: string
    ctr: string
    actions?: Array<{ action_type: string; value: string }>
}

interface CampaignData {
    id: string
    name: string
    status: string
    effectiveStatus: string
    impressions: number
    clicks: number
    spend: number
    ctr: number
    outboundCtr: number
    roas: number
    results: number
    resultType: string
}

export async function getMetaAdsMetrics(adAccountId: string, startDate: string, endDate: string) {
    const accessToken = process.env.META_SYSTEM_USER_TOKEN

    if (!accessToken) {
        throw new Error('META_SYSTEM_USER_TOKEN is not configured')
    }

    // Format ad account ID (remove 'act_' prefix if present, then add it)
    const formattedAccountId = adAccountId.replace('act_', '')
    const accountPath = `act_${formattedAccountId}`

    try {
        // Objectives to exclude from the funnel (Awareness, Traffic, Engagement)
        const IGNORED_OBJECTIVES = [
            'OUTCOME_AWARENESS', 'BRAND_AWARENESS', 'REACH',
            'OUTCOME_TRAFFIC', 'LINK_CLICKS',
            'OUTCOME_ENGAGEMENT', 'POST_ENGAGEMENT', 'VIDEO_VIEWS',
            'PAGE_LIKES', 'EVENT_RESPONSES'
        ]

        // 1. Fetch Account Insights (Totals) - Filtered
        const insightsUrl = `${META_BASE_URL}/${accountPath}/insights`
        const insightsParams = new URLSearchParams({
            access_token: accessToken,
            fields: 'impressions,reach,clicks,spend,cpc,cpm,ctr,actions',
            time_range: JSON.stringify({
                since: startDate,
                until: endDate
            }),
            level: 'account',
            filtering: JSON.stringify([
                {
                    field: 'campaign.objective',
                    operator: 'NOT_IN',
                    value: IGNORED_OBJECTIVES
                }
            ])
        })

        const insightsResponse = await fetch(`${insightsUrl}?${insightsParams}`)
        const insightsData = await insightsResponse.json()

        if (insightsData.error) {
            console.error('Meta API Error:', insightsData.error)
            throw new Error(insightsData.error.message || 'Failed to fetch Meta insights')
        }

        // 2. Fetch Daily Breakdown - Filtered
        const dailyParams = new URLSearchParams({
            access_token: accessToken,
            fields: 'impressions,clicks,spend,ctr',
            time_range: JSON.stringify({
                since: startDate,
                until: endDate
            }),
            time_increment: '1', // Daily
            level: 'account',
            filtering: JSON.stringify([
                {
                    field: 'campaign.objective',
                    operator: 'NOT_IN',
                    value: IGNORED_OBJECTIVES
                }
            ])
        })

        const dailyResponse = await fetch(`${insightsUrl}?${dailyParams}`)
        const dailyData = await dailyResponse.json()

        // 3. Fetch Campaign Performance with objective
        const campaignsUrl = `${META_BASE_URL}/${accountPath}/campaigns`
        const campaignsParams = new URLSearchParams({
            access_token: accessToken,
            fields: 'id,name,status,effective_status,objective,insights.time_range({"since":"' + startDate + '","until":"' + endDate + '"}){impressions,clicks,spend,ctr,outbound_clicks_ctr,purchase_roas,actions}',
            limit: '50',
            filtering: JSON.stringify([
                {
                    field: 'objective',
                    operator: 'NOT_IN',
                    value: IGNORED_OBJECTIVES
                }
            ])
        })

        const campaignsResponse = await fetch(`${campaignsUrl}?${campaignsParams}`)
        const campaignsData = await campaignsResponse.json()

        // Process totals
        const totals = insightsData.data?.[0] || {}
        const conversions = totals.actions?.find((a: { action_type: string }) =>
            a.action_type === 'lead' || a.action_type === 'purchase' || a.action_type === 'complete_registration'
        )

        // Process daily data for chart
        const dailyMetrics = (dailyData.data || []).map((day: MetaAdInsight) => ({
            date: new Date(day.date_start).toLocaleDateString('es-ES', { day: '2-digit', month: 'short' }),
            impressions: parseInt(day.impressions || '0'),
            clicks: parseInt(day.clicks || '0'),
            spend: parseFloat(day.spend || '0'),
            ctr: parseFloat(day.ctr || '0')
        }))

        // Result type labels in Spanish
        const resultTypeLabels: Record<string, string> = {
            'lead': 'Leads',
            'purchase': 'Compras en sitio web',
            'omni_purchase': 'Compras',
            'complete_registration': 'Registros completados',
            'link_click': 'Clics en el enlace',
            'landing_page_view': 'Vistas de página destino',
            'page_engagement': 'Interacciones con página',
            'post_engagement': 'Interacciones con publicación',
            'video_view': 'Reproducciones de video',
            'onsite_conversion': 'Conversiones en sitio',
            'submit_application': 'Solicitudes enviadas',
            'contact': 'Contactos',
            'add_to_cart': 'Agregar al carrito',
            'initiate_checkout': 'Iniciar pago',
            'subscribe': 'Suscripciones',
            'app_install': 'Instalaciones de app',
            'offsite_conversion': 'Conversiones externas',
            'mobile_app_install': 'Instalaciones móviles',
            'ig_profile_visit': 'Visitas al perfil de Instagram',
            'onsite_web_purchase': 'Compras en sitio web',
            'omni_initiated_checkout': 'Inicios de pago',
            'reach': 'Alcance',
            'impressions': 'Impresiones'
        }

        // Map campaign objective to expected result action types
        const objectiveToAction: Record<string, string[]> = {
            'OUTCOME_SALES': ['purchase', 'omni_purchase', 'onsite_web_purchase', 'add_to_cart', 'initiate_checkout'],
            'OUTCOME_LEADS': ['lead', 'complete_registration', 'submit_application', 'contact'],
            'OUTCOME_TRAFFIC': ['link_click', 'landing_page_view'],
            'OUTCOME_ENGAGEMENT': ['post_engagement', 'page_engagement', 'ig_profile_visit', 'video_view'],
            'OUTCOME_AWARENESS': ['reach', 'impressions'],
            'OUTCOME_APP_PROMOTION': ['app_install', 'mobile_app_install'],
            // Legacy objectives
            'CONVERSIONS': ['purchase', 'omni_purchase', 'lead', 'complete_registration'],
            'LINK_CLICKS': ['link_click', 'landing_page_view'],
            'POST_ENGAGEMENT': ['post_engagement', 'page_engagement'],
            'VIDEO_VIEWS': ['video_view'],
            'REACH': ['reach', 'impressions'],
            'LEAD_GENERATION': ['lead', 'complete_registration'],
            'MESSAGES': ['contact', 'lead'],
            'BRAND_AWARENESS': ['reach', 'impressions']
        }

        // Process campaigns
        const campaigns: CampaignData[] = (campaignsData.data || [])
            .filter((c: any) => c.insights?.data?.[0])
            .map((campaign: any) => {
                const insights = campaign.insights.data[0]
                const objective = campaign.objective || ''

                // Get expected action types for this objective
                const expectedActions = objectiveToAction[objective] || []

                // Find the primary result based on objective priority
                let primaryResult = { type: '', value: 0, label: '' }
                const actions = insights.actions || []

                // First try to find a matching action based on objective
                for (const expectedType of expectedActions) {
                    const matchingAction = actions.find((a: any) => a.action_type === expectedType)
                    if (matchingAction) {
                        primaryResult = {
                            type: matchingAction.action_type,
                            value: parseInt(matchingAction.value || '0'),
                            label: resultTypeLabels[matchingAction.action_type] || matchingAction.action_type
                        }
                        break
                    }
                }

                // If no match from objective, fall back to highest value action
                if (primaryResult.value === 0) {
                    const allResultActions = [
                        'lead', 'purchase', 'omni_purchase', 'complete_registration',
                        'link_click', 'landing_page_view', 'page_engagement',
                        'post_engagement', 'video_view', 'onsite_conversion',
                        'ig_profile_visit', 'contact', 'add_to_cart'
                    ]
                    actions.forEach((action: any) => {
                        if (allResultActions.includes(action.action_type)) {
                            const val = parseInt(action.value || '0')
                            if (val > primaryResult.value) {
                                primaryResult = {
                                    type: action.action_type,
                                    value: val,
                                    label: resultTypeLabels[action.action_type] || action.action_type
                                }
                            }
                        }
                    })
                }

                // Get outbound CTR (link click CTR) - array format [{ action_type, value }]
                const outboundCtr = Array.isArray(insights.outbound_clicks_ctr)
                    ? parseFloat(insights.outbound_clicks_ctr[0]?.value || '0')
                    : parseFloat(insights.outbound_clicks_ctr || '0')

                // Get ROAS - array format [{ action_type, value }]
                const roas = Array.isArray(insights.purchase_roas)
                    ? parseFloat(insights.purchase_roas[0]?.value || '0')
                    : parseFloat(insights.purchase_roas || '0')

                return {
                    id: campaign.id,
                    name: campaign.name,
                    status: campaign.status,
                    effectiveStatus: campaign.effective_status,
                    impressions: parseInt(insights.impressions || '0'),
                    clicks: parseInt(insights.clicks || '0'),
                    spend: parseFloat(insights.spend || '0'),
                    ctr: parseFloat(insights.ctr || '0'),
                    outboundCtr: outboundCtr,
                    roas: roas,
                    results: primaryResult.value,
                    resultType: primaryResult.label
                }
            })
            .sort((a: CampaignData, b: CampaignData) => b.spend - a.spend)
            .slice(0, 10) // Top 10 campaigns

        // Calculate max spend for progress bars
        const maxSpend = Math.max(...campaigns.map(c => c.spend), 1)
        const campaignsWithPercent = campaigns.map(c => ({
            ...c,
            spendPercent: ((c.spend / maxSpend) * 100).toFixed(1)
        }))

        // 4. Fetch campaigns with problematic statuses (alerts)
        const PROBLEM_STATUSES = [
            'PENDING_BILLING_INFO', 'WITH_ISSUES', 'DISAPPROVED'
        ]

        let alerts: { id: string; name: string; effectiveStatus: string; statusLabel: string; severity: 'warning' | 'error' }[] = []

        try {
            const alertsCampaignsUrl = `${META_BASE_URL}/${accountPath}/campaigns`
            const alertsParams = new URLSearchParams({
                access_token: accessToken,
                fields: 'id,name,status,effective_status',
                limit: '100',
                filtering: JSON.stringify([
                    {
                        field: 'effective_status',
                        operator: 'IN',
                        value: PROBLEM_STATUSES
                    }
                ])
            })

            const alertsResponse = await fetch(`${alertsCampaignsUrl}?${alertsParams}`)
            const alertsData = await alertsResponse.json()

            if (alertsData.data && !alertsData.error) {
                const statusLabels: Record<string, string> = {
                    'PAUSED': 'Pausada',
                    'CAMPAIGN_PAUSED': 'Campaña Pausada',
                    'ADSET_PAUSED': 'Conjunto Pausado',
                    'PENDING_BILLING_INFO': 'Problema de Facturación',
                    'WITH_ISSUES': 'Con Problemas',
                    'DISAPPROVED': 'Rechazada'
                }

                const errorStatuses = ['PENDING_BILLING_INFO', 'WITH_ISSUES', 'DISAPPROVED']

                alerts = alertsData.data.map((c: any) => ({
                    id: c.id,
                    name: c.name,
                    effectiveStatus: c.effective_status,
                    statusLabel: statusLabels[c.effective_status] || c.effective_status,
                    severity: errorStatuses.includes(c.effective_status) ? 'error' as const : 'warning' as const
                }))
            }
        } catch (alertErr) {
            console.warn('Meta Ads Alerts fetch error (non-critical):', alertErr)
        }

        return {
            totals: {
                impressions: parseInt(totals.impressions || '0'),
                reach: parseInt(totals.reach || '0'),
                clicks: parseInt(totals.clicks || '0'),
                spend: parseFloat(totals.spend || '0'),
                cpc: parseFloat(totals.cpc || '0'),
                cpm: parseFloat(totals.cpm || '0'),
                ctr: parseFloat(totals.ctr || '0'),
                conversions: parseInt(conversions?.value || '0')
            },
            daily: dailyMetrics,
            campaigns: campaignsWithPercent,
            alerts
        }

    } catch (error) {
        console.error('Meta Ads API Error:', error)
        throw error
    }
}

/**
 * Verify Meta token is valid
 */
export async function verifyMetaToken() {
    const accessToken = process.env.META_SYSTEM_USER_TOKEN

    if (!accessToken) {
        return { valid: false, error: 'No token configured' }
    }

    try {
        const debugUrl = `${META_BASE_URL}/debug_token`
        const params = new URLSearchParams({
            input_token: accessToken,
            access_token: accessToken
        })

        const response = await fetch(`${debugUrl}?${params}`)
        const data = await response.json()

        if (data.data?.is_valid) {
            return {
                valid: true,
                expires_at: data.data.expires_at,
                scopes: data.data.scopes
            }
        } else {
            return { valid: false, error: data.data?.error?.message || 'Token invalid' }
        }
    } catch (error) {
        console.error('Token verification error:', error)
        return { valid: false, error: 'Verification failed' }
    }
}

/**
 * Get list of ad accounts accessible by the token
 */
export async function getMetaAdAccounts() {
    const accessToken = process.env.META_SYSTEM_USER_TOKEN

    if (!accessToken) {
        return []
    }

    try {
        const url = `${META_BASE_URL}/me/adaccounts`
        const params = new URLSearchParams({
            access_token: accessToken,
            fields: 'id,name,account_status,currency'
        })

        const response = await fetch(`${url}?${params}`)
        const data = await response.json()

        return data.data || []
    } catch (error) {
        console.error('Get ad accounts error:', error)
        return []
    }
}
