
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { getUserFromRequest } from '@/lib/supabase/server'
import { pool } from '@/lib/server/db'

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

function generateTempPassword(length = 10) {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%&*'
    return Array.from({ length }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
}

function generateUUID() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
        const r = Math.random() * 16 | 0
        const v = c === 'x' ? r : (r & 0x3 | 0x8)
        return v.toString(16)
    })
}

function isUUID(value: string) {
    return /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$/.test(value)
}

const toInt = (val: any) =>
    val !== '' && val !== null && val !== undefined && !isNaN(Number(val))
        ? parseInt(val)
        : null

export async function GET() {
    const user = await getUserFromRequest()
    if (!user) return NextResponse.json({ error: 'Sesión expirada o inválida' }, { status: 401 })

    const meta = (user?.user_metadata || {}) as any
    const roleRaw = String(meta.role || meta.user_type || meta.userType || meta.rol || user?.role || '').toLowerCase().trim()
    const adminRoles = ['admin', 'administrador', 'super_admin', 'agency_admin', 'company_admin', 'agente']
    const isAdmin = adminRoles.includes(roleRaw)

    // Check if user has PLANNER or TRAFFICKER internal role
    let isPlannerOrTrafficker = false
    let currentUserId: string | null = null
    try {
        const { data: userRow } = await supabase.from('users').select('id').or(`id.eq.${user.id},email.eq.${user.email}`).maybeSingle()
        currentUserId = userRow?.id || null
        if (currentUserId) {
            const { data: internalRoleRows } = await supabase
                .from('user_internal_profiles')
                .select('internal_profiles(name)')
                .eq('user_id', currentUserId)
                .eq('active', true)
            const roles = (internalRoleRows || []).map((r: any) => (r.internal_profiles?.name || '').toUpperCase())
            isPlannerOrTrafficker = roles.includes('PLANNER') || roles.includes('TRAFFICKER')
        }
    } catch (e) {
        console.warn('[clients/GET] Could not check internal roles:', e)
    }

    if (!isAdmin && !isPlannerOrTrafficker) {
        return NextResponse.json({ error: `No autorizado. Rol detectado: ${roleRaw}` }, { status: 401 })
    }

    try {
        let query = supabase
            .from('clients')
            .select(`
                id, name, plan_type_id, client_type, sector, potential, size,
                country, city, entry_date, total_budget, monthly_amount, annual_amount,
                main_contact_id, account_director, trafficker, designer, is_active,
                contract_start_date, contract_end_date,
                remaining_budget, team_assignments, company_id
            `)
            .order('name', { ascending: true })

        // PLANNER/TRAFFICKER: only see clients where they appear in team_assignments
        if (isPlannerOrTrafficker && currentUserId && !isAdmin) {
            // team_assignments is { roleId: userId }, filter where any value equals currentUserId
            query = query.filter('team_assignments', 'cs', `{}`) // fetch all, filter in JS since JSONB value search is complex
        }

        const { data: clients, error } = await query
        if (error) throw error

        // Filter for PLANNER/TRAFFICKER: only clients where they are assigned
        let filteredClients = clients
        if (isPlannerOrTrafficker && currentUserId && !isAdmin) {
            filteredClients = clients.filter((c: any) => {
                const ta = c.team_assignments || {}
                return Object.values(ta).includes(currentUserId)
            })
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
                if (item.id) {
                    const idStr = String(item.id).trim().toLowerCase()
                    nameMap[idStr] = item.name || item.id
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

        // Fetch contacts for the list
        const contactIds = filteredClients.map((c: any) => c.main_contact_id).filter(Boolean)
        let contactMap: Record<string, { name: string; email: string }> = {}
        if (contactIds.length > 0) {
            const { data: usersDataList } = await supabase
                .from('users')
                .select('id, name, email')
                .in('id', contactIds)
            if (usersDataList) {
                contactMap = Object.fromEntries(usersDataList.map((u) => [u.id, { name: u.name, email: u.email }]))
            }
        }

        // Fetch ALL users per client using client_id and company_id as fallback
        const companyIds = filteredClients.map((c: any) => c.company_id).filter(Boolean)
        const clientIds = filteredClients.map((c: any) => c.id).filter(Boolean)
        let clientUsersMap: Record<string, { id: string; name: string; email: string; last_login: string | null }[]> = {}
        if (companyIds.length > 0 || clientIds.length > 0) {
            const userFilters = [
                ...clientIds.map((id: string) => `client_id.eq.${id}`),
                ...companyIds.map((id: string) => `company_id.eq.${id}`)
            ]
            const { data: allClientUsers } = await supabase
                .from('users')
                .select('id, name, email, company_id, client_id')
                .or(userFilters.join(','))
                .eq('is_active', true)
            if (allClientUsers) {
                const authLoginMap = new Map<string, string | null>()
                const userIds = allClientUsers.map((u) => u.id).filter(Boolean)

                if (userIds.length > 0) {
                    const { rows: authRows } = await pool.query(
                        `
                        SELECT id::text, last_sign_in_at
                        FROM auth.users
                        WHERE id = ANY($1::uuid[])
                        `,
                        [userIds]
                    )

                    for (const authUser of authRows) {
                        authLoginMap.set(authUser.id, authUser.last_sign_in_at || null)
                    }
                }

                // Build lookup maps to resolve each user back to the client row
                const companyToClientMap: Record<string, string> = {}
                const clientIdMap = new Set(clientIds)
                for (const c of filteredClients) {
                    if (c.company_id) companyToClientMap[c.company_id] = c.id
                }
                for (const u of allClientUsers) {
                    const cId = (u.client_id && clientIdMap.has(u.client_id))
                        ? u.client_id
                        : (u.company_id ? companyToClientMap[u.company_id] : null)
                    if (!cId) continue
                    if (!clientUsersMap[cId]) clientUsersMap[cId] = []
                    const alreadyExists = clientUsersMap[cId].some((item) => item.id === u.id)
                    if (alreadyExists) continue
                    clientUsersMap[cId].push({
                        id: u.id,
                        name: u.name,
                        email: u.email,
                        last_login: authLoginMap.get(u.id) || null
                    })
                }
            }
        }

        const formatted = filteredClients.map((c: any) => {
            const clientUsers = clientUsersMap[c.id] || []
            const latestLogin = clientUsers
                .map((u) => u.last_login)
                .filter(Boolean)
                .sort()
                .reverse()[0] || null

            return {
            id: c.id,
            name: c.name,
            nombre: c.name,
            reason_social: c.reason_social || '—',  // may be undefined if migration 21 not applied
            tipo_cliente: getName(c.client_type) || getName(c.plan_type_id) || c.client_type || '—',
            sector: getName(c.sector) || c.sector || '—',
            potencial: getName(c.potential) || c.potential || '—',
            tamano: getName(c.size) || c.size || '—',
            ubicacion: (c.country && c.city) ? `${c.city}, ${c.country}` : (c.country || c.city || '—'),
            presupuesto: c.total_budget || 0,
            saldo: c.remaining_budget || 0,
            monto_mensual: c.monthly_amount || 0,
            monto_anual: c.annual_amount || 0,
            monto_mensual_ads: c.monthly_ads_budget || 0,
            fecha_ingreso: c.entry_date || '—',
            account_director: getName(c.account_director) || '—',
            contacto_principal_nombre: contactMap[c.main_contact_id]?.name || '—',
            contacto_principal_email: contactMap[c.main_contact_id]?.email || '—',
            user_emails: clientUsers,
            access_status: clientUsers.length === 0 ? 'no_users' : latestLogin ? 'entered' : 'not_entered',
            has_entered: !!latestLogin,
            last_login: latestLogin,
            is_active: c.is_active !== false, // Default to true if null/undefined
            contract_start_date: c.contract_start_date,
            contract_end_date: c.contract_end_date,
            }
        })

        return NextResponse.json({ clients: formatted })
    } catch (err: any) {
        console.error('Error al listar clientes:', err.message || err)
        return NextResponse.json({ error: 'Error al listar clientes.' }, { status: 500 })
    }
}

export async function POST(request: NextRequest) {
    const user = await getUserFromRequest()
    if (!user) return NextResponse.json({ error: 'Sesión expirada' }, { status: 401 })

    const meta = (user?.user_metadata || {}) as any
    const roleRaw = String(meta.role || meta.user_type || meta.userType || meta.rol || user?.role || '').toLowerCase().trim()

    const adminRoles = ['admin', 'administrador', 'super_admin', 'agency_admin', 'company_admin', 'agente']
    const isAdmin = adminRoles.includes(roleRaw)

    if (!isAdmin) {
        return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    try {
        const body = await request.json()

        const toUpper = (val: any) => (typeof val === 'string' ? val.toUpperCase() : val)

        const {
            name,
            website,
            clientType,
            tipo_persona,
            sector,
            nature,
            country,
            city,
            address,
            potential,
            size,
            source,
            startDate,
            endDate,
            durationDays,
            monthlyAmount,
            annualAmount,
            totalBudget,
            brandManual,
            idType,
            idNumber,
            companyPhone,
            billingEmail,
            primaryContact,
            secondaryContact,
            platforms,
            contractedComponents = {},
            ga4_property_id,
            gsc_domain,
            google_ads_id,
            meta_ad_account_id,
            averageTicket,
            purchaseRecurrence,
            customerLifetimeYears,
            ltv,
            billingPhone,
            reasonSocial,
            monthlyAdsBudget,
            team_assignments,
            team_assignments_array,
            currency,
            billingPhonePrefix,
            automationTool,
            crmTool,
            ecommercePlatform,
            serviceTechnology,
            audiovisual,
        } = body

        const U_NAME = name
        const U_SECTOR = sector
        const U_NATURE = nature
        const U_COUNTRY = country
        const U_CITY = city
        const U_ADDRESS = address
        const U_POTENTIAL = potential
        const U_SIZE = size
        const U_SOURCE = source
        const U_ID_TYPE = idType
        const U_ID_NUMBER = idNumber
        const U_PHONE = companyPhone
        const U_BILLING_EMAIL = billingEmail

        const FINAL_CLIENT_TYPE = tipo_persona || clientType

        if (!U_NAME || !FINAL_CLIENT_TYPE) {
            return NextResponse.json({ error: 'Campos obligatorios faltantes.' }, { status: 400 })
        }

        // Traditional mapping for flat client table (for legacy support or main dashboard view)
        const componentsMap: any = {
            committee_strategy: !!contractedComponents['COMITÉ ESTRATEGIA'],
            committee_brand: !!contractedComponents['COMITÉ MARCA'],
            committee_traffic: !!contractedComponents['COMITÉ TRÁFICO'],
            committee_creation: !!contractedComponents['COMITÉ CONTENIDO'],
            committee_webmaster: !!contractedComponents['COMITÉ WEB MASTER'],
            committee_alignment: !!contractedComponents['COMITÉ ALINEACIÓN'],
            workshop_brand: !!contractedComponents['COMITÉ TALLER DE MARCA'],
            pmd: !!contractedComponents['PLAN DE MARKETING DIGITAL (PMD)'],
            landing_pages: !!contractedComponents['LANDING PAGES'],
            social_media: !!(contractedComponents['GESTIÓN RRSS - PLAN BASIC (2R)'] || contractedComponents['GESTIÓN RRSS - PLAN STANDARD (3R)'] || contractedComponents['GESTIÓN RRSS - PLAN ADVANCED (4R)']),
        }

        const tempPassword = generateTempPassword()
        // Create Company or handle existing
        const { data: existingComp } = await supabase
            .from('companies')
            .select('id')
            .eq('name', U_NAME.trim())
            .single()

        let companyId = existingComp?.id

        if (!companyId) {
            companyId = generateUUID()
            const { error: companyError } = await supabase.from('companies').insert({
                id: companyId,
                name: U_NAME.trim(),
                website: website || null,
                ga4_property_id,
                gsc_domain,
                google_ads_id,
                meta_ad_account_id,
                source: U_SOURCE
            })

            if (companyError) {
                if (companyError.code === '23505') {
                    const { data: retryComp } = await supabase
                        .from('companies')
                        .select('id')
                        .eq('name', U_NAME.trim())
                        .single()
                    companyId = retryComp?.id
                } else {
                    throw companyError
                }
            }
        }

        if (!companyId) throw new Error('Could not resolve or create company_id')

        // Create Client
        const { data: client, error: clientError } = await supabase.from('clients').insert({
            name: U_NAME,
            client_type: FINAL_CLIENT_TYPE,
            tipo_persona: tipo_persona || null,
            plan_type_id: isUUID(FINAL_CLIENT_TYPE) ? FINAL_CLIENT_TYPE : null,
            sector: U_SECTOR,
            nature: U_NATURE,
            country: U_COUNTRY,
            city: U_CITY,
            address: U_ADDRESS,
            potential: U_POTENTIAL,
            size: U_SIZE,
            source: U_SOURCE,
            contract_start_date: startDate || null,
            contract_end_date: endDate || null,
            contract_duration_days: toInt(durationDays),
            monthly_amount: monthlyAmount ? parseFloat(monthlyAmount) : null,
            annual_amount: annualAmount ? parseFloat(annualAmount) : null,
            total_budget: totalBudget ? parseFloat(totalBudget) : 0,
            remaining_budget: totalBudget ? parseFloat(totalBudget) : 0,
            brand_manual: brandManual === 'si',
            id_type: U_ID_TYPE,
            id_number: U_ID_NUMBER,
            company_phone: U_PHONE,
            billing_email: U_BILLING_EMAIL,
            primary_contact_charge: primaryContact.charge || primaryContact.role,
            primary_contact_role: primaryContact.role,
            primary_contact_type: primaryContact.type,
            primary_contact_nivel: primaryContact.nivel,
            primary_contact_city: primaryContact.city,
            secondary_contact_charge: secondaryContact.charge || secondaryContact.role,
            secondary_contact_role: secondaryContact.role,
            secondary_contact_type: secondaryContact.type,
            secondary_contact_nivel: secondaryContact.nivel,
            secondary_contact_city: secondaryContact.city,
            entry_date: startDate || new Date().toISOString().split('T')[0],
            company_id: companyId,
            website: website || null,
            ...componentsMap,
            ga4_property_id, gsc_domain, google_ads_id, meta_ad_account_id,
            average_ticket: averageTicket ? parseFloat(averageTicket) : 0,
            purchase_recurrence: purchaseRecurrence ? parseFloat(purchaseRecurrence) : 0,
            customer_lifetime_years: customerLifetimeYears ? parseFloat(customerLifetimeYears) : 0,
            ltv: ltv ? parseFloat(ltv) : 0,
            billing_phone: billingPhone,
            billing_phone_prefix: billingPhonePrefix,
            reason_social: reasonSocial,
            monthly_ads_budget: monthlyAdsBudget ? parseFloat(monthlyAdsBudget) : 0,
            team_assignments: team_assignments && typeof team_assignments === 'object' ? team_assignments : {},
            currency: currency || 'COP',
            primary_contact_prefix: primaryContact.prefix,
            secondary_contact_prefix: secondaryContact.prefix,
            automation_tool: (automationTool && automationTool !== '') ? automationTool : null,
            crm_tool: (crmTool && crmTool !== '') ? crmTool : null,
            ecommerce_platform: (ecommercePlatform && ecommercePlatform !== '') ? ecommercePlatform : null,
            service_technology: (serviceTechnology && serviceTechnology !== '') ? serviceTechnology : null,
            audiovisual: (audiovisual && audiovisual !== '') ? audiovisual : null,
        }).select('id').single()

        if (clientError) throw clientError
        const clientId = client.id

        // Platforms
        if (platforms && Array.isArray(platforms)) {
            const ps = platforms.filter(p => p.user || p.password || p.email).map(p => ({
                client_id: clientId,
                platform_name: toUpper(p.name),
                username: toUpper(p.user),
                password: p.password,
                email: toUpper(p.email)
            }))
            if (ps.length > 0) await supabase.from('client_platforms').insert(ps)
        }

        // Contacts & Auth - IMPROVED with validation
        // Include billing email as an additional contact for user creation
        const billingContact = billingEmail ? {
            email: billingEmail,
            name: name,
            isPrimary: false
        } : null

        const contacts = [
            billingContact,
            { ...primaryContact, isPrimary: true },
            { ...secondaryContact, isPrimary: false }
        ].filter(c => c?.email && c?.name).map(c => ({
            ...c,
            name: toUpper(c.name),
            email: toUpper(c.email),
            role: toUpper(c.role || ''),
            city: toUpper(c.city || ''),
            type: toUpper(c.type || '')
        }))

        // Track creation success
        let primaryContactCreated = false
        let createdContactIds: string[] = []

        for (const contact of contacts) {
            try {
                // Validate email format before attempting to create
                if (!contact.email || !contact.email.includes('@')) {
                    console.warn(`⚠️ Email inválido para contacto: ${contact.email}`)
                    continue
                }

                const emailLower = contact.email.toLowerCase().trim()

                const { data: authUser, error: authError } = await supabase.auth.admin.createUser({
                    email: emailLower,
                    password: tempPassword,
                    email_confirm: true,
                    user_metadata: {
                        name: contact.name,
                        role: 'cliente',
                        client_id: clientId,
                        company_id: companyId
                    },
                })

                if (authError) {
                    console.warn(`⚠️ Error creando usuario en Auth para ${contact.email}:`, authError.message)
                    continue
                }

                if (!authUser?.user?.id) {
                    console.warn(`⚠️ No se obtuvo ID para usuario: ${contact.email}`)
                    continue
                }

                const userId = authUser.user.id

                const { data: userRecord, error: dbError } = await supabase.from('users').insert({
                    id: userId,
                    name: contact.name,
                    email: emailLower,
                    phone: contact.phone || null,
                    user_type: 'cliente',
                    client_id: clientId,
                    company_id: companyId,
                    is_active: true,
                }).select('id').single()

                if (dbError) {
                    console.warn(`⚠️ Error insertando en DB para ${contact.email}:`, dbError.message)
                    continue
                }

                if (!userRecord?.id) {
                    console.warn(`⚠️ No se creó registro en DB para ${contact.email}`)
                    continue
                }

                createdContactIds.push(userRecord.id)

                // Mark primary contact if applicable
                if (contact.isPrimary) {
                    await supabase
                        .from('clients')
                        .update({ main_contact_id: userRecord.id })
                        .eq('id', clientId)
                    primaryContactCreated = true
                }

                // Notify n8n
                try {
                    await fetch('https://n8n.mt-agencia.com/webhook/usuario-creado', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            name: contact.name,
                            email: contact.email,
                            temporaryPassword: tempPassword,
                            client: name,
                            role: 'cliente'
                        }),
                    }).catch(() => null)
                    console.log(`✅ Usuario creado: ${contact.email}`)
                } catch (err) {
                    console.warn(`⚠️ Error notificando n8n para ${contact.email}:`, err)
                }

            } catch (contactError: any) {
                console.error(`❌ Error procesando contacto:`, contactError)
                continue
            }
        }

        // Warning if primary contact wasn't created
        if (!primaryContactCreated && contacts.length > 0) {
            console.warn(`⚠️ Advertencia: No se creó contacto primario. Contactos creados: ${createdContactIds.length}`)
        }

        if (createdContactIds.length === 0 && contacts.length > 0) {
            console.error(`❌ CRÍTICO: No se creó ningún contacto para el cliente`)
        }

        // --- ASSIGN GLOBAL ROLES TO USERS ---
        const assignments = team_assignments_array ||
            (team_assignments ? Object.entries(team_assignments).map(([roleId, userId]) => ({ roleId, userId })) : [])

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

        // --- SYNC CONTRACTED SERVICES ---
        try {
            // Ensure service_components table is seeded before syncing
            try {
                await fetch(`${new URL(request.url).origin}/api/admin/service-components?seed=true`)
            } catch (e) {
                console.warn('Could not pre-seed service_components:', e)
            }

            const { syncContractedServices } = await import('@/lib/server/client-services')
            await syncContractedServices(clientId, contractedComponents, body)
        } catch (e) {
            console.error('Relation sync error:', e)
        }

        return NextResponse.json({
            success: true,
            message: 'Cliente creado exitosamente',
            client: {
                id: clientId,
                name: U_NAME,
                contactsCreated: createdContactIds.length,
                primaryContactCreated
            },
        }, { status: 201 })
    } catch (err: any) {
        console.error('💥 POST error:', err?.message || err)
        return NextResponse.json(
            { error: err?.message || 'Error al crear cliente' },
            { status: 500 }
        )
    }
}
