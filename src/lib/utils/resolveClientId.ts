// src/lib/utils/resolveClientId.ts
// Helper to resolve company slugs (like 'company_guido') to actual client UUIDs

import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// Helper to check if a string is a valid UUID
export function isValidUUID(str: string): boolean {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    return uuidRegex.test(str)
}

/**
 * Resolves a potential company slug or non-UUID ID to an actual client UUID.
 * If the ID is already a valid UUID, returns it as-is.
 * Otherwise, attempts to find the matching client via:
 * 1. Looking up user.client_id from users with matching company_id
 * 2. Looking up clients.company_id matching the provided ID
 * 
 * @param id - The ID to resolve (could be UUID or company slug like 'company_guido')
 * @returns The resolved client UUID or null if not found
 */
export async function resolveClientId(id: string | null | undefined): Promise<string | null> {
    if (!id) return null

    // If it's a UUID, first verify whether it is an actual client ID.
    // Some user records store a company UUID here, which cannot be used
    // directly in tables that reference clients.id.
    if (isValidUUID(id)) {
        const { data: clientById } = await supabase
            .from('clients')
            .select('id')
            .eq('id', id)
            .maybeSingle()

        if (clientById?.id) {
            return clientById.id
        }

        const { data: clientByCompanyUuid } = await supabase
            .from('clients')
            .select('id')
            .eq('company_id', id)
            .maybeSingle()

        if (clientByCompanyUuid?.id) {
            console.log(`[resolveClientId] UUID matched clients.company_id, resolved to client: ${clientByCompanyUuid.id}`)
            return clientByCompanyUuid.id
        }
    }

    console.log(`[resolveClientId] Non-UUID ID received: "${id}", attempting lookup...`)

    // Strategy 1: Check if there's a user with this company_id and get their client_id
    const { data: userData } = await supabase
        .from('users')
        .select('client_id')
        .eq('company_id', id)
        .not('client_id', 'is', null)
        .maybeSingle()

    if (userData?.client_id && isValidUUID(userData.client_id)) {
        console.log(`[resolveClientId] Resolved via user.client_id: ${userData.client_id}`)
        return userData.client_id
    }

    // Strategy 2: Find client by company_id field in clients table directly
    const { data: clientByCompanyId } = await supabase
        .from('clients')
        .select('id')
        .eq('company_id', id)
        .maybeSingle()

    if (clientByCompanyId?.id) {
        console.log(`[resolveClientId] Resolved via clients.company_id: ${clientByCompanyId.id}`)
        return clientByCompanyId.id
    }

    // Strategy 3: Find client where main_contact_id belongs to this company ID (User -> Company)
    // We infer it via the main contact.
    try {
        const { data: clientByContact } = await supabase
            .from('clients')
            .select('id, main_contact_id')
            .not('main_contact_id', 'is', null) // Must have a contact

        if (clientByContact) {
            // We have to filter in application code or do a complex join, 
            // but Supabase JS join syntax is: select('id, users!inner(company_id)')

            const { data: clientViaJoin } = await supabase
                .from('clients')
                .select('id, users!main_contact_id(company_id)')
                .eq('users.company_id', id)
                .maybeSingle()

            if (clientViaJoin) {
                console.log(`[resolveClientId] Resolved via clients.main_contact_id -> users.company_id: ${clientViaJoin.id}`)
                return clientViaJoin.id
            }
        }
    } catch (e) {
        console.warn('[resolveClientId] Error in strategy 2:', e)
    }

    // Strategy 3: Try to find by Company Name (fuzzy match)
    // If ID looks like 'company_guido', maybe we can match client name? 
    // Usually risky. Let's rely on users first.

    // Strategy 4 (Fallback): Check if the ID *IS* a company ID in 'companies' table, 
    // and if we can find ANY user in that company who has a client_id.
    const { data: anyUser } = await supabase
        .from('users')
        .select('client_id')
        .eq('company_id', id)
        .not('client_id', 'is', null)
        .limit(1)
        .maybeSingle()

    if (anyUser?.client_id) {
        console.log(`[resolveClientId] Resolved via any neighbor user.client_id: ${anyUser.client_id}`)
        return anyUser.client_id
    }

    console.log(`[resolveClientId] Could not resolve client for: "${id}"`)
    return null
}
