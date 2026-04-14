import { request as httpRequest } from 'node:http'
import { request as httpsRequest } from 'node:https'
import { Readable } from 'node:stream'

/**
 * SharePoint API Client using Microsoft Graph API
 * Handles file browsing and download for the Documentation module
 */

const MICROSOFT_GRAPH_API = 'https://graph.microsoft.com/v1.0'

// SharePoint configuration from environment
const SHAREPOINT_HOSTNAME = process.env.SHAREPOINT_HOSTNAME || 'mtagenciadigital.sharepoint.com'
const SHAREPOINT_SITE_PATH = process.env.SHAREPOINT_SITE_PATH || '/sites/intranet'
const SHAREPOINT_BASE_FOLDER = process.env.SHAREPOINT_BASE_FOLDER || '/2. MT AGENCIA - CLIENTES/1. UNIDAD DE ESTRATEGIA/1. CLIENTES MARKETING'

export interface SharePointFolder {
    id: string
    name: string
    webUrl: string
    createdDateTime: string
    lastModifiedDateTime: string
    size?: number
    childCount?: number
}

export interface SharePointFile {
    id: string
    name: string
    webUrl: string
    createdDateTime: string
    lastModifiedDateTime: string
    size: number
    mimeType?: string
    downloadUrl?: string
    thumbnailUrl?: string
    previewUrl?: string
}

export interface SharePointItem {
    id: string
    name: string
    webUrl: string
    createdDateTime: string
    lastModifiedDateTime: string
    size?: number
    isFolder: boolean
    mimeType?: string
    downloadUrl?: string
    previewUrl?: string
    childCount?: number
}

/**
 * Get access token for SharePoint using delegated authentication
 * Uses the same Office 365 tokens as the Agenda module
 * @param userId - The admin user ID who is accessing SharePoint
 */
export async function getSharePointAccessToken(userId: string): Promise<string> {
    const { pool } = await import('@/lib/server/db')

    // Get user's Office 365 token from admin_calendar_config
    const result = await pool.query(
        `SELECT office365_access_token, office365_refresh_token, office365_token_expires_at
         FROM admin_calendar_config
         WHERE user_id = $1 AND is_enabled = true`,
        [userId]
    )

    if (result.rows.length === 0) {
        throw new Error('Office 365 not connected. Please connect your Office 365 account in Agenda settings first.')
    }

    const config = result.rows[0]
    const now = new Date()
    const expiresAt = new Date(config.office365_token_expires_at)

    // If token is still valid (with 5 min buffer), use it
    if (expiresAt > new Date(now.getTime() + 5 * 60 * 1000)) {
        return config.office365_access_token
    }

    // Token expired, refresh it
    const tenantId = process.env.MICROSOFT_TENANT_ID || 'common'
    const tokenUrl = `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`

    const params = new URLSearchParams({
        client_id: process.env.MICROSOFT_CLIENT_ID!,
        client_secret: process.env.MICROSOFT_CLIENT_SECRET!,
        refresh_token: config.office365_refresh_token,
        grant_type: 'refresh_token',
        scope: 'https://graph.microsoft.com/.default offline_access',
    })

    const response = await fetch(tokenUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params.toString(),
    })

    if (!response.ok) {
        const error = await response.text()
        console.error('[SharePoint] Token refresh error:', error)
        throw new Error(`Failed to refresh SharePoint token. Please reconnect Office 365 in Agenda settings.`)
    }

    const data = await response.json()
    const newExpiresAt = new Date(now.getTime() + data.expires_in * 1000)

    // Update token in database
    await pool.query(
        `UPDATE admin_calendar_config 
         SET office365_access_token = $1, 
             office365_token_expires_at = $2,
             office365_refresh_token = COALESCE($3, office365_refresh_token)
         WHERE user_id = $4`,
        [data.access_token, newExpiresAt, data.refresh_token, userId]
    )

    return data.access_token
}

/**
 * Get the SharePoint site ID
 */
export async function getSiteId(userId: string): Promise<string> {
    const accessToken = await getSharePointAccessToken(userId)

    // Format: {hostname}:{site-path}
    const siteUrl = `${SHAREPOINT_HOSTNAME}:${SHAREPOINT_SITE_PATH}`

    const response = await fetch(
        `${MICROSOFT_GRAPH_API}/sites/${siteUrl}`,
        {
            headers: { Authorization: `Bearer ${accessToken}` },
        }
    )

    if (!response.ok) {
        const error = await response.text()
        console.error('[SharePoint] Get site error:', error)
        throw new Error(`Failed to get SharePoint site: ${error}`)
    }

    const site = await response.json()
    console.log('[SharePoint] Site ID:', site.id)
    return site.id
}

/**
 * Get the default document library drive ID
 */
export async function getDriveId(userId: string, siteId: string): Promise<string> {
    const accessToken = await getSharePointAccessToken(userId)

    const response = await fetch(
        `${MICROSOFT_GRAPH_API}/sites/${siteId}/drive`,
        {
            headers: { Authorization: `Bearer ${accessToken}` },
        }
    )

    if (!response.ok) {
        const error = await response.text()
        console.error('[SharePoint] Get drive error:', error)
        throw new Error(`Failed to get SharePoint drive: ${error}`)
    }

    const drive = await response.json()
    console.log('[SharePoint] Drive ID:', drive.id)
    return drive.id
}

/**
 * List contents of a folder by path
 */
export async function listFolderByPath(
    userId: string,
    siteId: string,
    driveId: string,
    folderPath: string
): Promise<SharePointItem[]> {
    const accessToken = await getSharePointAccessToken(userId)

    // Encode the path properly
    const encodedPath = encodeURIComponent(folderPath).replace(/%2F/g, '/')

    const url = `${MICROSOFT_GRAPH_API}/sites/${siteId}/drives/${driveId}/root:${encodedPath}:/children?$select=id,name,webUrl,createdDateTime,lastModifiedDateTime,size,folder,file&$orderby=name`

    console.log('[SharePoint] Listing folder:', url)

    const response = await fetch(url, {
        headers: { Authorization: `Bearer ${accessToken}` },
    })

    if (!response.ok) {
        const error = await response.text()
        console.error('[SharePoint] List folder error:', error)
        throw new Error(`Failed to list folder: ${error}`)
    }

    const data = await response.json()
    const items: SharePointItem[] = (data.value || []).map((item: any) => ({
        id: item.id,
        name: item.name,
        webUrl: item.webUrl,
        createdDateTime: item.createdDateTime,
        lastModifiedDateTime: item.lastModifiedDateTime,
        size: item.size,
        isFolder: !!item.folder,
        mimeType: item.file?.mimeType,
        downloadUrl: item['@microsoft.graph.downloadUrl'],
        childCount: item.folder?.childCount,
    }))

    return items
}

/**
 * List contents of a folder by item ID
 */
export async function listFolderById(
    userId: string,
    siteId: string,
    driveId: string,
    folderId: string
): Promise<SharePointItem[]> {
    const accessToken = await getSharePointAccessToken(userId)

    const url = `${MICROSOFT_GRAPH_API}/sites/${siteId}/drives/${driveId}/items/${folderId}/children?$select=id,name,webUrl,createdDateTime,lastModifiedDateTime,size,folder,file&$orderby=name`

    const response = await fetch(url, {
        headers: { Authorization: `Bearer ${accessToken}` },
    })

    if (!response.ok) {
        const error = await response.text()
        console.error('[SharePoint] List folder by ID error:', error)
        throw new Error(`Failed to list folder: ${error}`)
    }

    const data = await response.json()
    const items: SharePointItem[] = (data.value || []).map((item: any) => ({
        id: item.id,
        name: item.name,
        webUrl: item.webUrl,
        createdDateTime: item.createdDateTime,
        lastModifiedDateTime: item.lastModifiedDateTime,
        size: item.size,
        isFolder: !!item.folder,
        mimeType: item.file?.mimeType,
        downloadUrl: item['@microsoft.graph.downloadUrl'],
        childCount: item.folder?.childCount,
    }))

    return items
}

/**
 * Get file/folder details and download URL
 */
export async function getItemById(
    userId: string,
    siteId: string,
    driveId: string,
    itemId: string
): Promise<SharePointItem & { downloadUrl?: string }> {
    const accessToken = await getSharePointAccessToken(userId)

    const response = await fetch(
        `${MICROSOFT_GRAPH_API}/sites/${siteId}/drives/${driveId}/items/${itemId}`,
        {
            headers: { Authorization: `Bearer ${accessToken}` },
        }
    )

    if (!response.ok) {
        const error = await response.text()
        console.error('[SharePoint] Get item error:', error)
        throw new Error(`Failed to get item: ${error}`)
    }

    const item = await response.json()

    return {
        id: item.id,
        name: item.name,
        webUrl: item.webUrl,
        createdDateTime: item.createdDateTime,
        lastModifiedDateTime: item.lastModifiedDateTime,
        size: item.size,
        isFolder: !!item.folder,
        mimeType: item.file?.mimeType,
        downloadUrl: item['@microsoft.graph.downloadUrl'],
        childCount: item.folder?.childCount,
    }
}

type SharePointContentResponse = {
    body: ReadableStream<Uint8Array> | null
    contentType: string | null
    contentLength: string | null
}

type StreamRequestResult = SharePointContentResponse & {
    statusCode: number
}

function isRetryableNodeError(error: unknown): boolean {
    if (!(error instanceof Error)) {
        return false
    }

    const message = error.message.toLowerCase()
    return (
        message.includes('econnreset') ||
        message.includes('socket hang up') ||
        message.includes('timeout') ||
        message.includes('network')
    )
}

async function streamUrlWithNodeRequest(
    rawUrl: string,
    headers: Record<string, string> = {},
    redirectCount = 0
): Promise<StreamRequestResult> {
    if (redirectCount > 5) {
        throw new Error('Too many redirects while fetching SharePoint content')
    }

    return await new Promise((resolve, reject) => {
        const url = new URL(rawUrl)
        const requestImpl = url.protocol === 'http:' ? httpRequest : httpsRequest
        const req = requestImpl(
            url,
            {
                method: 'GET',
                headers,
            },
            (res) => {
                const statusCode = res.statusCode || 500
                const location = res.headers.location

                if (statusCode >= 300 && statusCode < 400 && location) {
                    res.resume()
                    const nextUrl = new URL(location, url).toString()
                    streamUrlWithNodeRequest(nextUrl, headers, redirectCount + 1).then(resolve).catch(reject)
                    return
                }

                resolve({
                    statusCode,
                    body: Readable.toWeb(res) as ReadableStream<Uint8Array>,
                    contentType: Array.isArray(res.headers['content-type'])
                        ? res.headers['content-type'][0] || null
                        : res.headers['content-type'] || null,
                    contentLength: Array.isArray(res.headers['content-length'])
                        ? res.headers['content-length'][0] || null
                        : res.headers['content-length'] || null,
                })
            }
        )

        req.setTimeout(30000, () => {
            req.destroy(new Error('Request timeout while fetching SharePoint content'))
        })
        req.on('error', reject)
        req.end()
    })
}

async function streamUrlWithRetry(
    rawUrl: string,
    headers: Record<string, string> = {},
    attempts = 2
): Promise<StreamRequestResult> {
    let lastError: unknown = null

    for (let attempt = 1; attempt <= attempts; attempt++) {
        try {
            return await streamUrlWithNodeRequest(rawUrl, headers)
        } catch (error) {
            lastError = error
            if (attempt === attempts || !isRetryableNodeError(error)) {
                throw error
            }
        }
    }

    throw lastError instanceof Error ? lastError : new Error('Failed to stream SharePoint content')
}

export async function getItemContent(
    userId: string,
    siteId: string,
    driveId: string,
    itemId: string,
    downloadUrl?: string
): Promise<SharePointContentResponse> {
    const accessToken = await getSharePointAccessToken(userId)
    const contentUrl = `${MICROSOFT_GRAPH_API}/sites/${siteId}/drives/${driveId}/items/${itemId}/content`

    try {
        const response = await streamUrlWithRetry(
            contentUrl,
            { Authorization: `Bearer ${accessToken}` },
            2
        )

        if (response.statusCode >= 200 && response.statusCode < 300) {
            return {
                body: response.body,
                contentType: response.contentType,
                contentLength: response.contentLength,
            }
        }

        console.error('[SharePoint] Get item content error with status:', response.statusCode)
    } catch (error) {
        console.error('[SharePoint] Get item content request failed:', error)
    }

    if (!downloadUrl) {
        throw new Error('File content not available')
    }

    const fallbackResponse = await streamUrlWithRetry(downloadUrl, {}, 3)

    if (fallbackResponse.statusCode < 200 || fallbackResponse.statusCode >= 300) {
        throw new Error(`Failed to fetch SharePoint download URL content: ${fallbackResponse.statusCode}`)
    }

    return {
        body: fallbackResponse.body,
        contentType: fallbackResponse.contentType,
        contentLength: fallbackResponse.contentLength,
    }
}

/**
 * Get file thumbnail/preview URL
 */
export async function getFileThumbnail(
    userId: string,
    siteId: string,
    driveId: string,
    itemId: string,
    size: 'small' | 'medium' | 'large' = 'medium'
): Promise<string | null> {
    const accessToken = await getSharePointAccessToken(userId)

    const response = await fetch(
        `${MICROSOFT_GRAPH_API}/sites/${siteId}/drives/${driveId}/items/${itemId}/thumbnails/0/${size}`,
        {
            headers: { Authorization: `Bearer ${accessToken}` },
        }
    )

    if (!response.ok) {
        // Thumbnails may not be available for all file types
        return null
    }

    const thumbnail = await response.json()
    return thumbnail.url || null
}

export async function getFilePreviewUrl(
    userId: string,
    siteId: string,
    driveId: string,
    itemId: string
): Promise<string | null> {
    const accessToken = await getSharePointAccessToken(userId)

    const response = await fetch(
        `${MICROSOFT_GRAPH_API}/sites/${siteId}/drives/${driveId}/items/${itemId}/preview`,
        {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${accessToken}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({}),
        }
    )

    if (!response.ok) {
        const errorText = await response.text()
        console.error('[SharePoint] Get file preview error:', errorText)
        return null
    }

    const preview = await response.json()
    const rawUrl = preview?.getUrl || preview?.url || null

    if (!rawUrl || typeof rawUrl !== 'string') {
        return null
    }

    return rawUrl.includes('?') ? `${rawUrl}&nb=true` : `${rawUrl}?nb=true`
}

/**
 * List base folders (client folders) from the configured base path
 * Used by admin to see available folders to assign
 */
export async function listClientFolders(userId: string): Promise<SharePointFolder[]> {
    const siteId = await getSiteId(userId)
    const driveId = await getDriveId(userId, siteId)

    const items = await listFolderByPath(userId, siteId, driveId, SHAREPOINT_BASE_FOLDER)

    // Filter only folders
    return items
        .filter(item => item.isFolder)
        .map(item => ({
            id: item.id,
            name: item.name,
            webUrl: item.webUrl,
            createdDateTime: item.createdDateTime,
            lastModifiedDateTime: item.lastModifiedDateTime,
            childCount: item.childCount,
        }))
}

/**
 * Get cached site and drive IDs
 * These don't change, so we can cache them
 */
let cachedSiteId: string | null = null
let cachedDriveId: string | null = null

export async function getCachedSiteAndDriveIds(userId: string): Promise<{ siteId: string; driveId: string }> {
    if (!cachedSiteId) {
        cachedSiteId = await getSiteId(userId)
    }
    if (!cachedDriveId) {
        cachedDriveId = await getDriveId(userId, cachedSiteId)
    }
    return { siteId: cachedSiteId, driveId: cachedDriveId }
}

/**
 * Get the base folder path from environment
 */
export function getBaseFolderPath(): string {
    return SHAREPOINT_BASE_FOLDER
}
