import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// Helper to check if a string is a valid UUID
function isValidUUID(str: string): boolean {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    return uuidRegex.test(str)
}

export async function GET(
    request: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    try {
        let { id: clientId } = await context.params
        let client: any = null

        // Attempt 1: Direct fetch by ID
        if (isValidUUID(clientId)) {
            const { data } = await supabase
                .from('clients')
                .select('*')
                .eq('id', clientId)
                .maybeSingle()
            client = data
        }

        // Attempt 2: If no client found (either non-UUID or the UUID wasn't a client ID), attempt resolution
        if (!client) {
            console.log(`[ClientsAPI] No direct client match for "${clientId}", attempting resolution...`)

            // Strategy A: Try to find client by company_id field directly
            const { data: clientByCompanyId } = await supabase
                .from('clients')
                .select('*')
                .eq('company_id', clientId)
                .maybeSingle()

            if (clientByCompanyId) {
                client = clientByCompanyId
                clientId = clientByCompanyId.id
                console.log(`[ClientsAPI] Resolved via clients.company_id: ${clientId}`)
            } else {
                // Strategy B: Check if there's a user associated with this ID (as company_id) and get their client_id
                const { data: userData } = await supabase
                    .from('users')
                    .select('client_id')
                    .eq('company_id', clientId)
                    .not('client_id', 'is', null)
                    .maybeSingle()

                if (userData?.client_id) {
                    clientId = userData.client_id
                    const { data: resolvedClient } = await supabase
                        .from('clients')
                        .select('*')
                        .eq('id', clientId)
                        .maybeSingle()

                    if (resolvedClient) {
                        client = resolvedClient
                        console.log(`[ClientsAPI] Resolved via user.client_id: ${clientId}`)
                    }
                }
            }
        }

        if (!client) {
            console.log(`[ClientsAPI] Could not resolve client for identifier: "${clientId}"`)
            return NextResponse.json({ error: 'Cliente no encontrado.' }, { status: 404 })
        }


        const [catalogData, planData, objectiveData, rolesData, usersData] = await Promise.all([
            supabase.from('catalog_options').select('id, name'),
            supabase.from('plan_types').select('id, name'),
            supabase.from('marketing_objectives').select('id, name'),
            supabase.from('internal_profiles').select('id, name'),
            supabase.from('users').select('id, name')
        ])

        const nameMap: Record<string, string> = {}
        const addToMap = (rows: any[] | null) => {
            rows?.forEach(item => {
                if (item.id && item.name) {
                    const idStr = String(item.id).trim().toLowerCase()
                    nameMap[idStr] = item.name
                }
            })
        }

        addToMap(catalogData.data)
        addToMap(planData.data)
        addToMap(objectiveData.data)
        addToMap(rolesData.data)
        addToMap(usersData.data)

        const getName = (id: any) => {
            if (!id) return null
            const cleanId = String(id).trim().toLowerCase()
            return nameMap[cleanId] || null
        }

        const { data: platforms } = await supabase
            .from('client_platforms')
            .select('*')
            .eq('client_id', clientId)

        let primaryContact: any = {}
        let activeTicketsCount = 0

        // Attempt 1: Get company_id via Main Contact
        let companyId: string | null = null

        if (client.main_contact_id) {
            const { data: contactData } = await supabase
                .from('users')
                .select('name, email, phone, company_id')
                .eq('id', client.main_contact_id)
                .single()

            if (contactData) {
                primaryContact = contactData
                if (contactData.company_id) {
                    companyId = contactData.company_id
                }
            }
        }

        // Fallback search for primary contact using client_id
        if (!primaryContact.name) {
            const { data: usersByClientId } = await supabase
                .from('users')
                .select('name, email, phone, company_id')
                .eq('client_id', clientId)
                .eq('user_type', 'cliente')
                .order('created_at', { ascending: false })
                .limit(1)

            if (usersByClientId && usersByClientId.length > 0) {
                primaryContact = usersByClientId[0]
                if (!companyId && usersByClientId[0].company_id) {
                    companyId = usersByClientId[0].company_id
                }
            }
        }

        // Attempt 2: If no companyId from contact, try to find company by name
        if (!companyId && client.name) {
            const { data: companyData } = await supabase
                .from('companies')
                .select('id')
                .ilike('name', client.name.trim())
                .maybeSingle()

            if (companyData) {
                companyId = companyData.id
            }
        }

        // --- Get Active Tickets Count ---
        let ticketsCount = 0;

        // We already have companyId derived above (Attempts 1 & 2).
        // Just ensure we use it to find open tickets.
        // "Active" defined as: closed_at IS NULL.

        if (companyId) {
            const { count } = await supabase
                .from('tickets')
                .select('*', { count: 'exact', head: true })
                .eq('company_id', companyId)
                .is('closed_at', null); // Robust check for active tickets

            ticketsCount = count || 0;
        }

        activeTicketsCount = ticketsCount;

        const clientDetail = {
            ...client,
            // Human readable names for UI display (optional but helpful)
            plan_type_name: getName(client.plan_type_id),
            objective_name: getName(client.objective_id),
            client_type_name: getName(client.client_type),
            sector_name: getName(client.sector),
            nature_name: getName(client.nature),
            potential_name: getName(client.potential),
            size_name: getName(client.size),
            source_name: getName(client.source),
            id_type_name: getName(client.id_type),
            primary_contact_type_name: getName(client.primary_contact_type),
            primary_contact_nivel_name: getName(client.primary_contact_nivel),
            secondary_contact_type_name: getName(client.secondary_contact_type),
            secondary_contact_nivel_name: getName(client.secondary_contact_nivel),

            account_director_name: getName(client.account_director),
            trafficker_name: getName(client.trafficker),
            designer_name: getName(client.designer),
            service_technology_name: getName(client.service_technology),
            audiovisual_name: getName(client.audiovisual),

            primary_contact_charge_name: getName(client.primary_contact_charge),
            secondary_contact_charge_name: getName(client.secondary_contact_charge),

            primary_contact_role_name: getName(client.primary_contact_role),
            secondary_contact_role_name: getName(client.secondary_contact_role),
            currency_name: getName(client.currency) || client.currency,
            currency: client.currency,

            main_contact_name: primaryContact.name || null,
            main_contact_email: primaryContact.email || null,
            main_contact_phone: primaryContact.phone || null,

            platforms: platforms || [],
            social_ads: Array.isArray(client.social_ads) ? client.social_ads : [],
            google_ads: Array.isArray(client.google_ads) ? client.google_ads : [],

            active_tickets_count: activeTicketsCount,
            // Analytics IDs
            ga4_property_id: client.ga4_property_id,
            gsc_domain: client.gsc_domain,
            google_ads_id: client.google_ads_id,
            meta_ad_account_id: client.meta_ad_account_id,
            brand_manual_url: client.brand_manual_url,
            meta_page_id: client.meta_page_id,
            instagram_account_id: client.instagram_account_id,

            // Meta OAuth connection status
            meta_page_access_token: client.meta_page_access_token ? '***connected***' : null, // Don't expose actual token
            meta_page_name: client.meta_page_name,
            meta_connected_at: client.meta_connected_at,
        }

        // --- GET REQUIRED TEAM ROLES ---
        const { getRequiredRolesForClient } = await import('@/lib/component-roles')
        const requiredRoles = await getRequiredRolesForClient(clientId)

        // Get users for these roles
        const roleIds = requiredRoles.map(r => r.id)
        let teamOptions: any[] = []

        if (roleIds.length > 0) {
            const { data: usersByRole } = await supabase
                .from('user_internal_profiles')
                .select(`
          user_id,
          internal_profile_id,
          users (id, name, email)
        `)
                .in('internal_profile_id', roleIds)
                .eq('active', true)

            requiredRoles.forEach(role => {
                const agents = (usersByRole || [])
                    .filter(u => u.internal_profile_id === role.id)
                    .map(u => u.users)
                    .filter(Boolean)

                teamOptions.push({
                    roleId: role.id,
                    roleName: role.name,
                    roleDescription: role.description,
                    agents: agents
                })
            })
        }

        return NextResponse.json({ client: clientDetail, teamRoles: teamOptions })
    } catch (err: any) {
        console.error('❌ Error al obtener cliente:', err.message || err)
        return NextResponse.json({ error: 'Error al obtener cliente.' }, { status: 500 })
    }
}

export async function PUT(
    request: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    try {
        let { id: clientId } = await context.params
        const body = await request.json()

        // ID Resolution (Same as GET)
        const { data: directClient } = await supabase.from('clients').select('id').eq('id', clientId).maybeSingle()
        if (!directClient) {
            const { data: byCompany } = await supabase.from('clients').select('id').eq('company_id', clientId).maybeSingle()
            if (byCompany) {
                clientId = byCompany.id
            } else {
                const { data: userData } = await supabase.from('users').select('client_id').eq('company_id', clientId).not('client_id', 'is', null).maybeSingle()
                if (userData?.client_id) clientId = userData.client_id
            }
        }

        const toBoolInt = (val: any) => (val === true || val === 'true' || val === 1 ? 1 : 0)
        const toInt = (val: any) =>
            val !== '' && val !== null && val !== undefined && !isNaN(Number(val))
                ? parseInt(val)
                : null

        const toUpper = (val: any) => (typeof val === 'string' ? val.toUpperCase() : val)
        const normalizedIncomingName = typeof body.name === 'string' ? toUpper(body.name)?.trim() : null

        const { data: currentClient, error: currentClientError } = await supabase
            .from('clients')
            .select('id, name, company_id, main_contact_id')
            .eq('id', clientId)
            .maybeSingle()

        if (currentClientError) throw currentClientError
        if (!currentClient) {
            return NextResponse.json({ error: 'Cliente no encontrado.' }, { status: 404 })
        }

        // Build update object dynamically - only include fields that are present in the body
        const updateData: any = {}

        // Helper to add field only if it exists in body
        const addIfPresent = (field: string, transform?: (val: any) => any) => {
            if (body[field] !== undefined) {
                updateData[field] = transform ? transform(body[field]) : body[field]
            }
        }

        // Only update fields that are actually present in the request
        addIfPresent('name', toUpper)
        addIfPresent('client_type')
        addIfPresent('tipo_persona')
        addIfPresent('sector')
        addIfPresent('nature')
        addIfPresent('country', toUpper)
        addIfPresent('city', toUpper)
        addIfPresent('address', toUpper)
        addIfPresent('potential')
        addIfPresent('size')
        addIfPresent('source')
        addIfPresent('contract_start_date')
        addIfPresent('contract_end_date')
        addIfPresent('contract_duration_days', toInt)
        addIfPresent('monthly_amount', (v) => v ? parseFloat(v) : null)
        addIfPresent('annual_amount', (v) => v ? parseFloat(v) : null)
        addIfPresent('brand_manual', toBoolInt)
        addIfPresent('id_type')
        addIfPresent('id_number')
        addIfPresent('company_phone')
        addIfPresent('billing_email')
        addIfPresent('primary_contact_charge')
        addIfPresent('primary_contact_role')
        addIfPresent('primary_contact_type')
        addIfPresent('primary_contact_nivel')
        addIfPresent('primary_contact_city')
        addIfPresent('secondary_contact_name')
        addIfPresent('secondary_contact_charge')
        addIfPresent('secondary_contact_role')
        addIfPresent('secondary_contact_phone')
        addIfPresent('secondary_contact_email')
        addIfPresent('secondary_contact_type')
        addIfPresent('secondary_contact_nivel')
        addIfPresent('secondary_contact_city')
        addIfPresent('plan_type_id')
        addIfPresent('objective_id')
        addIfPresent('account_director')
        addIfPresent('trafficker')
        addIfPresent('designer')
        addIfPresent('service_technology')
        addIfPresent('audiovisual')
        addIfPresent('idc', toInt)
        addIfPresent('committee_strategy', toBoolInt)
        addIfPresent('committee_brand', toBoolInt)
        addIfPresent('committee_traffic', toBoolInt)
        addIfPresent('committee_creation', toBoolInt)
        addIfPresent('committee_webmaster', toBoolInt)
        addIfPresent('committee_alignment', toBoolInt)
        addIfPresent('workshop_brand', toBoolInt)
        addIfPresent('pmd', toBoolInt)
        addIfPresent('brand_content', toInt)
        addIfPresent('growth_content', toInt)
        addIfPresent('automation_tool')
        addIfPresent('email_marketing', toInt)
        addIfPresent('whatsapp_marketing', toInt)
        addIfPresent('tele_marketing', toInt)
        addIfPresent('audiovisual_content', toInt)
        addIfPresent('social_media', toBoolInt)
        addIfPresent('landing_pages', toBoolInt)
        addIfPresent('social_ads')
        addIfPresent('google_ads')
        addIfPresent('ecommerce_platform')
        addIfPresent('seo_plan')
        addIfPresent('report_strategy', toBoolInt)
        addIfPresent('report_webmaster')
        addIfPresent('consultancy', toBoolInt)
        addIfPresent('crm_tool')
        addIfPresent('ga4_property_id')
        addIfPresent('gsc_domain')
        addIfPresent('google_ads_id')
        addIfPresent('meta_ad_account_id')
        addIfPresent('meta_page_id')
        addIfPresent('instagram_account_id')
        addIfPresent('google_business_account_id')
        addIfPresent('google_business_location_id')
        addIfPresent('total_budget', (v) => parseFloat(v))
        addIfPresent('remaining_budget', (v) => parseFloat(v))
        addIfPresent('website')
        addIfPresent('brand_manual_url')
        addIfPresent('team_assignments')
        addIfPresent('average_ticket', (v) => parseFloat(v))
        addIfPresent('purchase_recurrence', (v) => parseFloat(v))
        addIfPresent('customer_lifetime_years', (v) => parseFloat(v))
        addIfPresent('ltv', (v) => parseFloat(v))
        addIfPresent('billing_phone')
        addIfPresent('billing_phone_prefix')
        addIfPresent('reason_social')
        addIfPresent('monthly_ads_budget', (v) => parseFloat(v))
        addIfPresent('currency')
        addIfPresent('primary_contact_prefix')
        addIfPresent('secondary_contact_prefix')
        addIfPresent('is_active')
        addIfPresent('status')

        // Special handling for entry_date
        if (body.entry_date !== undefined) {
            updateData.entry_date = body.entry_date
        } else if (body.contract_start_date !== undefined && !body.entry_date) {
            updateData.entry_date = body.contract_start_date
        }

        // Only proceed with update if there are fields to update
        if (Object.keys(updateData).length === 0) {
            return NextResponse.json({ success: true, message: 'No fields to update' })
        }

        const { error: updateError } = await supabase
            .from('clients')
            .update(updateData)
            .eq('id', clientId)

        if (updateError) throw updateError

        if (normalizedIncomingName && normalizedIncomingName !== String(currentClient.name || '').trim()) {
            let resolvedCompanyId = currentClient.company_id || null

            if (!resolvedCompanyId && currentClient.main_contact_id) {
                const { data: mainContactUser, error: mainContactError } = await supabase
                    .from('users')
                    .select('company_id')
                    .eq('id', currentClient.main_contact_id)
                    .maybeSingle()

                if (mainContactError) throw mainContactError
                resolvedCompanyId = mainContactUser?.company_id || null
            }

            if (!resolvedCompanyId) {
                const { data: clientUser, error: clientUserError } = await supabase
                    .from('users')
                    .select('company_id')
                    .eq('client_id', clientId)
                    .not('company_id', 'is', null)
                    .limit(1)
                    .maybeSingle()

                if (clientUserError) throw clientUserError
                resolvedCompanyId = clientUser?.company_id || null
            }

            if (!resolvedCompanyId && currentClient.name) {
                const { data: companyByOldName, error: companyByOldNameError } = await supabase
                    .from('companies')
                    .select('id')
                    .ilike('name', String(currentClient.name).trim())
                    .maybeSingle()

                if (companyByOldNameError) throw companyByOldNameError
                resolvedCompanyId = companyByOldName?.id || null
            }

            if (resolvedCompanyId) {
                const { error: companyUpdateError } = await supabase
                    .from('companies')
                    .update({ name: normalizedIncomingName })
                    .eq('id', resolvedCompanyId)

                if (companyUpdateError) throw companyUpdateError

                if (!currentClient.company_id) {
                    const { error: syncClientCompanyError } = await supabase
                        .from('clients')
                        .update({ company_id: resolvedCompanyId })
                        .eq('id', clientId)

                    if (syncClientCompanyError) throw syncClientCompanyError
                }
            }
        }

        // Manage platforms
        if (body.platforms && Array.isArray(body.platforms)) {
            await supabase.from('client_platforms').delete().eq('client_id', clientId)

            const platformsToInsert = body.platforms
                .filter((p: any) => p.platform_name || p.username || p.email || p.user || p.name)
                .map((p: any) => ({
                    client_id: clientId,
                    platform_name: p.platform_name || p.name,
                    username: p.username || p.user,
                    password: p.password,
                    email: p.email
                }))

            if (platformsToInsert.length > 0) {
                await supabase.from('client_platforms').insert(platformsToInsert)
            }
        }

        // Update Primary Contact in Users table
        // Update or Create Primary Contact in Users table
        if (body.main_contact_name || body.main_contact_email || body.main_contact_phone) {
            const { data: clientRecord } = await supabase
                .from('clients')
                .select('main_contact_id, name')
                .eq('id', clientId)
                .single()

            if (clientRecord?.main_contact_id) {
                // Update existing contact
                await supabase
                    .from('users')
                    .update({
                        name: body.main_contact_name,
                        email: body.main_contact_email,
                        phone: body.main_contact_phone,
                        client_id: clientId // Ensure linked
                    })
                    .eq('id', clientRecord.main_contact_id)
            } else if (body.main_contact_name) {
                // Check if there is already a user linked to this client
                const { data: existingUser } = await supabase
                    .from('users')
                    .select('id')
                    .eq('client_id', clientId)
                    .maybeSingle()

                if (existingUser) {
                    // Link it and update
                    const [linkRes, userRes] = await Promise.all([
                        supabase.from('clients').update({ main_contact_id: existingUser.id }).eq('id', clientId),
                        supabase.from('users').update({
                            name: body.main_contact_name,
                            email: body.main_contact_email,
                            phone: body.main_contact_phone,
                        }).eq('id', existingUser.id)
                    ])
                    if (linkRes.error) throw linkRes.error
                    if (userRes.error) throw userRes.error
                } else {
                    // Create new contact user
                    let companyId: string | null = null
                    const clientName = (clientRecord?.name || body.name || '').trim()

                    // Try to find company by name
                    const { data: companyData } = await supabase
                        .from('companies')
                        .select('id')
                        .ilike('name', `%${clientName.split(' ')[0]}%`)
                        .limit(1)
                        .maybeSingle()

                    if (companyData) companyId = companyData.id

                    const userEmail = body.main_contact_email || `${clientId}@contact.com`

                    const { data: newUser, error: createError } = await supabase
                        .from('users')
                        .insert({
                            name: body.main_contact_name,
                            email: userEmail,
                            phone: body.main_contact_phone,
                            company_id: companyId || 'company_colority',
                            user_type: 'cliente',
                            client_id: clientId
                        })
                        .select()
                        .single()

                    if (createError) {
                        console.error('Error creating contact user:', createError)
                        throw new Error(`No se pudo crear el contacto: ${createError.message}`)
                    }

                    if (newUser) {
                        const { error: linkError } = await supabase
                            .from('clients')
                            .update({ main_contact_id: newUser.id })
                            .eq('id', clientId)
                        if (linkError) throw linkError
                    }
                }
            }
        }

        // Update Metadata (Dynamic Fields)
        if (body.metadata) {
            await supabase
                .from('clients')
                .update({ metadata: body.metadata })
                .eq('id', clientId)
        }

        // --- SYNC CONTRACTED SERVICES ---
        // IMPORTANTE: Solo ejecutar esto si se están enviando datos de servicios
        // Si solo se está actualizando is_active u otros campos, NO tocar los servicios
        if (body.contractedComponents !== undefined ||
            Object.keys(body).some(key => [
                'committee_strategy', 'committee_brand', 'committee_traffic',
                'committee_creation', 'committee_webmaster', 'committee_alignment',
                'workshop_brand', 'pmd', 'brand_content', 'growth_content',
                'audiovisual_content', 'social_media', 'landing_pages',
                'google_ads', 'social_ads', 'whatsapp_marketing', 'email_marketing'
            ].includes(key))) {
            try {
                // Ensure service_components table is seeded before syncing
                try {
                    const baseUrl = request.url.split('?')[0].split('/api')[0]
                    await fetch(`${baseUrl}/api/admin/service-components?seed=true`)
                } catch (e) {
                    console.warn('Could not pre-seed service_components:', e)
                }

                const { syncContractedServices } = await import('@/lib/server/client-services')
                await syncContractedServices(clientId, body.contractedComponents || {}, body)
            } catch (e) {
                console.error('Relation sync error:', e)
            }
        } else {
            console.log('[API] Skipping service sync - no service-related fields in update')
        }

        // --- ASSIGN GLOBAL ROLES TO USERS ---
        const assignments = body.team_assignments_array ||
            (body.team_assignments ? Object.entries(body.team_assignments).map(([roleId, userId]) => ({ roleId, userId })) : [])

        if (assignments && Array.isArray(assignments)) {
            for (const assignment of assignments) {
                if (assignment.userId && assignment.roleId) {
                    try {
                        await supabase.from('user_internal_profiles').upsert({
                            user_id: assignment.userId,
                            internal_profile_id: assignment.roleId,
                            active: true
                        }, { onConflict: 'user_id, internal_profile_id' })
                    } catch (err) {
                        console.error(`Error assigning role ${assignment.roleId} to user ${assignment.userId}:`, err)
                    }
                }
            }
        }

        // Trigger budget execution alerts after budget updates.
        if (updateData.total_budget !== undefined || updateData.remaining_budget !== undefined) {
            try {
                const { processBudgetExecutionAlerts } = await import('@/lib/server/budget-execution-alerts')
                void processBudgetExecutionAlerts({ clientIds: [clientId] }).catch((error) => {
                    console.warn('[clients PUT] async budget execution alert check failed:', error)
                })
            } catch (e) {
                console.warn('[clients PUT] budget execution alert check failed:', e)
            }
        }

        return NextResponse.json({ success: true })
    } catch (err: any) {
        console.error('Error al actualizar cliente:', err.message || err)
        return NextResponse.json({ error: 'Error al actualizar cliente.' }, { status: 500 })
    }
}

export async function DELETE(
    request: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    try {
        let { id: clientId } = await context.params

        // ID Resolution (Same as GET)
        const { data: directClient } = await supabase.from('clients').select('id').eq('id', clientId).maybeSingle()
        if (!directClient) {
            const { data: byCompany } = await supabase.from('clients').select('id').eq('company_id', clientId).maybeSingle()
            if (byCompany) {
                clientId = byCompany.id
            } else {
                const { data: userData } = await supabase.from('users').select('client_id').eq('company_id', clientId).not('client_id', 'is', null).maybeSingle()
                if (userData?.client_id) clientId = userData.client_id
            }
        }

        // Final validation of resolved ID
        if (!isValidUUID(clientId)) {
            return NextResponse.json({ error: 'ID de cliente no válido o no encontrado.' }, { status: 400 })
        }

        // 1. Get client data to find related company_id
        const { data: client, error: fetchErr } = await supabase
            .from('clients')
            .select('company_id, name, main_contact_id')
            .eq('id', clientId)
            .single()

        if (fetchErr || !client) {
            return NextResponse.json({ error: 'Cliente no encontrado.' }, { status: 404 })
        }

        let companyId = client.company_id

        // --- 1.5. Resolution fallback: if company_id is null, find by name ---
        if (!companyId && client.name) {
            console.log(`[Delete] Client ${clientId} has no company_id, searching by name: ${client.name}`)
            const { data: compData } = await supabase
                .from('companies')
                .select('id')
                .ilike('name', client.name.trim())
                .maybeSingle()

            if (compData) {
                companyId = compData.id
                console.log(`[Delete] Resolved companyId via name: ${companyId}`)
            }
        }

        console.log(`[Delete] Deleting client ${clientId} (${client.name}) and related records (Company: ${companyId || 'N/A'})`)

        // 2. Clean up Company-related records
        if (companyId) {
            // 2.1 Delete Tickets
            const { error: ticketErr } = await supabase
                .from('tickets')
                .delete()
                .eq('company_id', companyId)
            if (ticketErr) console.warn('[Delete] Error deleting tickets:', ticketErr)

            // 2.2 Delete Ticket Counters
            const { error: counterErr } = await supabase
                .from('ticket_counters')
                .delete()
                .eq('company_id', companyId)
            if (counterErr) console.warn('[Delete] Error deleting ticket_counters:', counterErr)

            // 2.3 Delete Integration Tokens
            const { error: tokenErr } = await supabase
                .from('integration_tokens')
                .delete()
                .eq('company_id', companyId)
            if (tokenErr) console.warn('[Delete] Error deleting integration_tokens:', tokenErr)

            // 2.4 Delete Briefs
            const { error: briefErr } = await supabase
                .from('company_briefs')
                .delete()
                .eq('company_id', companyId)
            if (briefErr) console.warn('[Delete] Error deleting company_briefs:', briefErr)

            // 2.5 Delete SharePoint Config
            const { error: spErr } = await supabase
                .from('company_sharepoint_config')
                .delete()
                .eq('company_id', companyId)
            if (spErr) console.warn('[Delete] Error deleting company_sharepoint_config:', spErr)

            // 2.6 Delete Activity Logs
            const { error: logErr } = await supabase
                .from('activity_logs')
                .delete()
                .eq('company_id', companyId)
            if (logErr) console.warn('[Delete] Error deleting activity_logs:', logErr)
        }

        // 3. Delete Client-specific Platforms
        await supabase.from('client_platforms').delete().eq('client_id', clientId)

        // 4. Delete Client-specific Contracted Services
        await supabase.from('client_contracted_services').delete().eq('client_id', clientId)

        // 5. Delete Users and their profiles
        // We find users linked either to the clientId or the companyId
        const { data: relatedUsers } = await supabase
            .from('users')
            .select('id')
            .or(`client_id.eq.${clientId}${companyId ? `,company_id.eq.${companyId}` : ''}`)

        if (relatedUsers && relatedUsers.length > 0) {
            const userIds = relatedUsers.map(u => u.id)

            // Delete profiles first (FK dependency)
            await supabase.from('user_internal_profiles').delete().in('user_id', userIds)

            // Delete from database
            const { error: userErr } = await supabase
                .from('users')
                .delete()
                .in('id', userIds)

            if (userErr) console.warn('[Delete] Error deleting users:', userErr)
        }

        // 6. Delete the Client record
        const { error: clientDeleteErr } = await supabase
            .from('clients')
            .delete()
            .eq('id', clientId)

        if (clientDeleteErr) throw clientDeleteErr

        // 7. Delete the Company record
        if (companyId) {
            console.log(`[Delete] Final step: Deleting company record ${companyId}`)
            const { error: companyErr } = await supabase
                .from('companies')
                .delete()
                .eq('id', companyId)

            if (companyErr) {
                console.warn('[Delete] Error deleting company (might have other dependencies):', companyErr)
            }
        }

        return NextResponse.json({ success: true, message: 'Cliente y datos relacionados eliminados con éxito.' })
    } catch (err: any) {
        console.error('❌ Error en DELETE client:', err.message || err)
        return NextResponse.json({ error: 'Error al eliminar cliente: ' + err.message }, { status: 500 })
    }
}
