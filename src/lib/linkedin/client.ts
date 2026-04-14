/**
 * LinkedIn API Client
 * Handles OAuth token exchange and data fetching for Company Pages
 */

const LINKEDIN_API_BASE = 'https://api.linkedin.com/v2'

interface LinkedInTokenResponse {
    access_token: string
    expires_in: number
    refresh_token?: string
    refresh_token_expires_in?: number
    scope?: string
}

interface LinkedInOrganization {
    id: number
    localizedName: string
    vanityName: string
    logoV2?: {
        'original~': {
            'elements': Array<{
                'identifiers': Array<{
                    'identifier': string
                }>
            }>
        }
    }
}

interface LinkedInPost {
    id: string
    urn: string
    author: string
    createdAt: number
    lifecycleState: string
    specificContent: {
        'com.linkedin.ugc.ShareContent': {
            shareCommentary: {
                text: string
            }
            media?: Array<{
                media: string
                originalUrl?: string
                title?: string
            }>
        }
    }
    visibility: {
        'com.linkedin.ugc.MemberNetworkVisibility': string
    }
}

interface LinkedInPostStats {
    organigramPurn: string
    totalShareStatistics: {
        shareCount: number
        clickCount: number
        engagement: number
        impressionCount: number
        likeCount: number
        commentCount: number
        uniqueImpressions: number
    }
}

export class LinkedInClient {
    private clientId: string
    private clientSecret: string
    private redirectUri: string

    constructor() {
        this.clientId = process.env.LINKEDIN_CLIENT_ID || ''
        this.clientSecret = process.env.LINKEDIN_CLIENT_SECRET || ''
        this.redirectUri = `${process.env.NEXT_PUBLIC_APP_URL}/api/auth/linkedin/callback`

        if (!this.clientId || !this.clientSecret) {
            console.warn('LINKEDIN_CLIENT_ID or LINKEDIN_CLIENT_SECRET are not defined in environment variables.')
        }
    }

    /**
     * Get Authorization URL
     */
    getAuthUrl(state: string): string {
        const scope = encodeURIComponent('r_organization_social rw_organization_admin w_member_social')
        return `https://www.linkedin.com/oauth/v2/authorization?response_type=code&client_id=${this.clientId}&redirect_uri=${encodeURIComponent(this.redirectUri)}&state=${state}&scope=${scope}`
    }

    /**
     * Exchange Code for Access Token
     */
    async exchangeCodeForToken(code: string): Promise<LinkedInTokenResponse> {
        const params = new URLSearchParams()
        params.append('grant_type', 'authorization_code')
        params.append('code', code)
        params.append('redirect_uri', this.redirectUri)
        params.append('client_id', this.clientId)
        params.append('client_secret', this.clientSecret)

        const res = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            body: params
        })

        if (!res.ok) {
            const error = await res.text()
            throw new Error(`LinkedIn Token Exchange Failed: ${error}`)
        }

        return res.json()
    }

    /**
     * Get User's Organizations (Admin access)
     * Note: Requires finding which orgs the user is admin of. 
     * Usually done via 'https://api.linkedin.com/v2/organizationalEntityAcls?q=roleAssignee'
     */
    async getUserOrganizations(accessToken: string): Promise<any[]> {
        const res = await fetch(`${LINKEDIN_API_BASE}/organizationalEntityAcls?q=roleAssignee&role=ADMINISTRATOR&state=APPROVED`, {
            headers: {
                'Authorization': `Bearer ${accessToken}`,
                'X-Restli-Protocol-Version': '2.0.0'
            }
        })

        if (!res.ok) {
            throw new Error('Failed to fetch user organizations')
        }

        const data = await res.json()
        const elements = data.elements || []

        // Extract Organization URNs
        const orgUrns = elements.map((e: any) => e.organizationalTarget)

        if (orgUrns.length === 0) return []

        // Fetch details for these organizations
        // Example URN: urn:li:organization:12345
        return this.getOrganizationsDetails(accessToken, orgUrns)
    }

    /**
     * Get Organization Details
     */
    async getOrganizationsDetails(accessToken: string, urns: string[]): Promise<any[]> {
        // LinkedIn allows batch fetching details
        // IDs format: List of urns
        // ?ids=List(urn:li:organization:123,urn:li:organization:456)

        // Clean URNs to get IDs if needed, but endpoint often accepts URNs
        // Usually /organizations?ids=...

        const idsString = urns.map(urn => encodeURIComponent(urn)).join(',')
        const url = `${LINKEDIN_API_BASE}/organizations?ids=List(${idsString})`

        const res = await fetch(url, {
            headers: {
                'Authorization': `Bearer ${accessToken}`,
                'X-Restli-Protocol-Version': '2.0.0'
            }
        })

        const data = await res.json()
        // Transform response structure from object by ID to array
        return Object.values(data.results || {})
    }

    /**
     * Get Organization Page Statistics (Time-bound)
     */
    async getPageStatistics(accessToken: string, orgId: string, startDate: string, endDate: string) {
        // LinkedIn timeIntervals are milliseconds
        const start = new Date(startDate).getTime()
        const end = new Date(endDate).getTime()

        // Org URN format: urn:li:organization:{id}
        const orgUrn = `urn:li:organization:${orgId}`

        const params = new URLSearchParams()
        params.append('q', 'organization')
        params.append('organization', orgUrn)
        params.append('timeIntervals.timeRange.start', start.toString())
        params.append('timeIntervals.timeRange.end', end.toString())
        params.append('timeIntervals.timeGranularityType', 'DAY')

        const url = `${LINKEDIN_API_BASE}/organizationPageStatistics?${params.toString()}`

        const res = await fetch(url, {
            headers: {
                'Authorization': `Bearer ${accessToken}`,
                'X-Restli-Protocol-Version': '2.0.0'
            }
        })

        if (!res.ok) {
            console.error('LinkedIn Stats Error:', await res.text())
            // Return empty structure to avoid crashing
            return { elements: [] }
        }

        return res.json()
    }

    /**
     * Get Top Posts
     */
    async getCompanyPosts(accessToken: string, orgId: string) {
        const orgUrn = `urn:li:organization:${orgId}`

        // 1. Fetch recent UGC posts (shares)
        // Note: 'ugcPosts' endpoint is commonly used for this
        // q=authors&authors=List(urn:li:organization:{id})

        const params = new URLSearchParams()
        params.append('q', 'authors')
        params.append('authors', `List(${encodeURIComponent(orgUrn)})`)
        params.append('sortBy', 'CREATED')
        params.append('count', '10')

        const url = `${LINKEDIN_API_BASE}/ugcPosts?${params.toString()}`

        try {
            const res = await fetch(url, {
                headers: {
                    'Authorization': `Bearer ${accessToken}`,
                    'X-Restli-Protocol-Version': '2.0.0'
                }
            })

            const data = await res.json()
            const posts = data.elements || []

            if (posts.length === 0) return []

            // 2. Fetch statistics for these posts (likes, comments, etc)
            // Need to query organizationalEntityShareStatistics
            // q=organizationalEntity&organizationalEntity={orgUrn}&shares=List(shareUrn1,shareUrn2,...)

            const shareUrns = posts.map((p: any) => p.id) // e.g. urn:li:share:123

            // Batch stats fetching might be complex, doing individual or smaller batches if needed
            // For MVP, LinkedIn often requires one-by-one or specific batch endpoints.
            // Let's try to map basic data first.

            const formattedPosts = posts.map((p: any) => {
                const content = p.specificContent?.['com.linkedin.ugc.ShareContent']
                const text = content?.shareCommentary?.text || ''
                const media = content?.media?.[0]
                const image = media?.originalUrl || media?.media || null

                return {
                    id: p.id,
                    message: text,
                    createdTime: new Date(p.created?.time || Date.now()).toISOString(),
                    fullPicture: image,
                    permalink: `https://www.linkedin.com/feed/update/${p.id}`,
                    // Initial stats (placeholder as detailed stats require 2nd call)
                    likes: 0,
                    comments: 0,
                    shares: 0,
                    impressions: 0,
                    clicks: 0
                }
            })

            return formattedPosts

        } catch (e) {
            console.error('LinkedIn Posts Error:', e)
            return []
        }
    }
}

export const linkedInClient = new LinkedInClient()
