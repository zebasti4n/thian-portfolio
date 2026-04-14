
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export const dynamic = 'force-dynamic'

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

const SERVICE_COMPONENTS_DEFAULT = [
    {
        function: "AGENDA",
        categories: [
            {
                name: "CONSULTORÍA",
                subcategories: [
                    {
                        name: "PREPRODUCCIÓN",
                        singleSelect: false,
                        components: [{ name: "COMITÉ INICIAL" }, { name: "COMITÉ TALLER DE MARCA" }, { name: "COMITÉ ALINEACIÓN" }]
                    },
                    {
                        name: "PRODUCCIÓN",
                        singleSelect: false,
                        components: [{ name: "COMITÉ TRÁFICO" }, { name: "COMITÉ MARCA" }, { name: "COMITÉ WEB MASTER" }, { name: "COMITÉ CONTENIDO" }, { name: "COMITÉ ESTRATEGIA" }]
                    }
                ]
            }
        ]
    },
    {
        function: "CONTENIDO",
        categories: [
            {
                name: "CONTENIDO",
                subcategories: [
                    {
                        name: "CONTENIDO DIGITAL",
                        singleSelect: false, // Per user request: "los que dicen planes son seleccion multiple"
                        components: [
                            { name: "CONTENIDO BRAND MARKETING - PLAN BASIC (4C)" },
                            { name: "CONTENIDO BRAND MARKETING - PLAN STANDARD (8C)" },
                            { name: "CONTENIDO BRAND MARKETING PLAN ADVANCED (16C)" },
                            { name: "CONTENIDO GROWTH MARKETING - PLAN BASIC (4C)" },
                            { name: "CONTENIDO GROWTH MARKETING - PLAN STANDARD (8C)" },
                            { name: "CONTENIDO GROWTH MARKETING PLAN ADVANCED (16C)" }
                        ]
                    },
                    {
                        name: "CONTENIDO AUDIOVISUAL",
                        singleSelect: false,
                        components: [
                            { name: "CONTENIDO AUDIOVISUAL - PLAN BASIC (4C)" },
                            { name: "CONTENIDO AUDIOVISUAL - PLAN STANDARD (8C)" },
                            { name: "CONTENIDO AUDIOVISUAL - PLAN ADVANCED (16C)" }
                        ]
                    }
                ]
            }
        ]
    },
    {
        function: "ANALÍTICA",
        categories: [
            {
                name: "REDES SOCIALES",
                subcategories: [
                    {
                        name: "ADMINISTRACIÓN RRSS",
                        singleSelect: false,
                        components: [{ name: "GESTIÓN RRSS - PLAN BASIC (2R)" }, { name: "GESTIÓN RRSS - PLAN STANDARD (3R)" }, { name: "GESTIÓN RRSS - PLAN ADVANCED (4R)" }]
                    },
                    {
                        name: "AUTOMATIZACIÓN RRSS",
                        singleSelect: false,
                        components: [{ name: "GESTIÓN BOT - PLAN BASIC" }, { name: "GESTIÓN BOT - PLAN STANDARD" }, { name: "GESTIÓN BOT - PLAN ADVANCED" }]
                    }
                ]
            },
            {
                name: "SEO",
                subcategories: [
                    {
                        name: "SEO",
                        singleSelect: false,
                        components: [{ name: "SEO - PLAN BASIC" }, { name: "SEO - PLAN STANDARD" }, { name: "SEO - PLAN ADVANCED" }]
                    }
                ]
            },
            {
                name: "ADS",
                subcategories: [
                    {
                        name: "ADS",
                        singleSelect: false,
                        components: [
                            { name: "GOOGLE ADS" },
                            { name: "LINKED ADS" },
                            { name: "META ADS" },
                            { name: "TIKTOK ADS" },
                            { name: "X ADS" }
                        ]
                    }
                ]
            },
            {
                name: "MARKETING AUTOMATION",
                subcategories: [
                    {
                        name: "MARKETING AUTOMATION",
                        singleSelect: false,
                        components: [{ name: "IMPLEMENTACIÓN PLATAFORMA MARKETING AUTOMATION" }, { name: "ADMINISTRACIÓN PLATAFORMA MARKETING AUTOMATION" }]
                    }
                ]
            },
            {
                name: "MULTI CHANNEL",
                subcategories: [
                    {
                        name: "WHATSAPP MARKETING",
                        singleSelect: false,
                        components: [{ name: "GESTIÓN WHATSAPP MARKETING - PLAN BASIC (1E)" }, { name: "GESTIÓN WHATSAPP MARKETING - PLAN STANDARD (2E)" }, { name: "GESTIÓN WHATSAPP MARKETING - PLAN ADVANCED (4E)" }]
                    },
                    {
                        name: "EMAIL MARKETING",
                        singleSelect: false,
                        components: [{ name: "GESTIÓN EMAIL MARKETING - PLAN BASIC (1E)" }, { name: "GESTIÓN EMAIL MARKETING - PLAN STANDARD (2E)" }, { name: "GESTIÓN EMAIL MARKETING - PLAN ADVANCED (4E)" }]
                    }
                ]
            },
            {
                name: "AI AUTOMATION",
                subcategories: [
                    {
                        name: "SALES INSIGHT",
                        singleSelect: false,
                        components: [{ name: "GESTIÓN IA SALES INSIGHT - PLAN BASIC" }, { name: "GESTIÓN IA SALES INSIGHT - PLAN STANDARD" }, { name: "GESTIÓN IA SALES INSIGHT - PLAN ADVANCED" }]
                    },
                    {
                        name: "PROCESS",
                        singleSelect: false,
                        components: [{ name: "GESTIÓN IA PROCESO - PLAN BASIC" }, { name: "GESTIÓN IA PROCESO - PLAN STANDARD" }, { name: "GESTIÓN IA PROCESO - PLAN ADVANCED" }]
                    },
                    {
                        name: "CHATBOT INTELIGENTE",
                        singleSelect: false,
                        components: [{ name: "ASISTENTE AI - PLAN BASIC" }, { name: "ASISTENTE AI - PLAN STANDARD" }, { name: "ASISTENTE AI - PLAN ADVANCED" }]
                    }
                ]
            },
            {
                name: "REPORTES",
                subcategories: [
                    {
                        name: "REPORTES",
                        singleSelect: false,
                        components: [{ name: "REPORTE MÓDULO DE ANALÍTICA" }]
                    }
                ]
            }
        ]
    },
    {
        function: "DOCUMENTOS",
        categories: [
            {
                name: "DOCUMENTACIÓN",
                subcategories: [
                    {
                        name: "LICENCIAMIENTO",
                        singleSelect: false,
                        components: [
                            { name: "LICENCIA CLIENTIFY ALL IN ONE" }, { name: "LICENCIA RD STATION MARKETING BASIC" },
                            { name: "LICENCIA RD STATION MARKETING LIGHT" }, { name: "LICENCIA RD STATION MARKETING PRO" }, { name: "LICENCIA EGOI PRO" }
                        ]
                    },
                    {
                        name: "ENTREGABLES",
                        singleSelect: false,
                        components: [
                            { name: "BRIEF DE MARKETING DIGITAL" }, { name: "BRIEF DE TECNOLOGÍA" },
                            { name: "PLAN DE MARKETING DIGITAL (PMD)" }, { name: "MARCO TEMÁTICO" }, { name: "CRONOGRAMA INICIAL" }
                        ]
                    }
                ]
            }
        ]
    },
    {
        function: "TECNOLOGÍA",
        categories: [
            {
                name: "SERVICIOS WEB",
                subcategories: [
                    {
                        name: "WEB MASTER",
                        singleSelect: false,
                        components: [{ name: "WEB MASTER - PLAN BASIC" }, { name: "WEB MASTER - PLAN STANDARD" }, { name: "WEB MASTER - PLAN ADVANCED" }]
                    },
                    {
                        name: "SOPORTE TÉCNICO",
                        singleSelect: false,
                        components: [{ name: "SOPORTE TÉCNICO - PLAN BASIC" }, { name: "SOPORTE TÉCNICO - PLAN STANDARD" }, { name: "SOPORTE TÉCNICO - PLAN ADVANCED" }]
                    },
                    {
                        name: "HOSTING",
                        singleSelect: false,
                        components: [{ name: "PLAN HOSTING CLOUD ADVANCED" }, { name: "PLAN HOSTING CLOUD BASIC" }, { name: "PLAN HOSTING CPANEL ADVANCED" }, { name: "PLAN HOSTING CPANEL BASIC" }]
                    }
                ]
            },
            {
                name: "PRODUCTOS WEB",
                subcategories: [
                    {
                        name: "SITIO WEB",
                        singleSelect: false,
                        components: [{ name: "SITIO WEB - CLASE ADVANCED" }, { name: "SITIO WEB - CLASE PREMIUM" }, { name: "SITIO WEB - CLASE STANDARD" }, { name: "SITIO WEB - CLASE BASIC" }]
                    },
                    {
                        name: "COMMERCE",
                        singleSelect: false,
                        components: [{ name: "COMMERCE - CLASE ADVANCED" }, { name: "COMMERCE - CLASE PREMIUM" }, { name: "COMMERCE - CLASE STANDARD" }]
                    }
                ]
            }
        ]
    }
]

export async function GET(request: NextRequest) {
    try {
        console.log('GET /api/admin/service-components hit')
        const { searchParams } = new URL(request.url)
        const seed = searchParams.get('seed')
        const componentId = searchParams.get('component_id') || searchParams.get('id')

        if (componentId) {
            const { data: component, error: componentError } = await supabase
                .from('service_components')
                .select('*, kpi_indicators:service_component_kpis(*)')
                .eq('id', componentId)
                .single()

            if (componentError) {
                return NextResponse.json({ success: false, error: componentError.message }, { status: 404 })
            }

            return NextResponse.json({ success: true, component })
        }

        const { data: existing, error } = await supabase
            .from('service_components')
            .select('*, kpi_indicators:service_component_kpis(*)')
            .order('name', { ascending: true })

        if (error) {
            return NextResponse.json({ success: true, components: SERVICE_COMPONENTS_DEFAULT, source: 'static_error' })
        }

        // Seeding only if table is completely empty
        if ((!existing || existing.length === 0) && seed === 'true') {
            let allToInsert: any[] = []
            SERVICE_COMPONENTS_DEFAULT.forEach(func => {
                func.categories.forEach(cat => {
                    cat.subcategories.forEach(sub => {
                        sub.components.forEach(comp => {
                            allToInsert.push({
                                function_area: func.function,
                                category: cat.name,
                                subcategory: sub.name,
                                name: comp.name,
                                active: true,
                                is_single_select: sub.singleSelect || false,
                                default_selected: false
                            })
                        })
                    })
                })
            })

            const { error: insertError } = await supabase.from('service_components').insert(allToInsert)

            if (insertError) {
                console.error('Seed Error:', insertError)
                const simplified = allToInsert.map(i => ({
                    function_area: i.function_area, category: i.category, subcategory: i.subcategory, name: i.name, active: true
                }))
                await supabase.from('service_components').insert(simplified)
            }

            const { data: fresh } = await supabase.from('service_components').select('*, kpi_indicators:service_component_kpis(*)').order('name', { ascending: true })
            if (fresh && fresh.length > 0) return processComponents(fresh)
        }

        if (existing && existing.length > 0) {
            return processComponents(existing)
        }

        return NextResponse.json({ success: true, components: SERVICE_COMPONENTS_DEFAULT, source: 'static_empty' })

    } catch (err: any) {
        return NextResponse.json({ success: false, error: err.message }, { status: 500 })
    }
}

function processComponents(rows: any[]) {
    const getVal = (row: any, ...keys: string[]) => {
        for (const k of keys) {
            if (row[k] !== undefined && row[k] !== null) return row[k]
        }
        return null
    }

    const orderOfFunctions = ["AGENDA", "CONTENIDO", "ANALÍTICA", "DOCUMENTOS", "TECNOLOGÍA"]
    const hierarchy: any[] = []

    // Sort by orderOfFunctions, then alphabetically
    const funcNames = [...new Set(rows.map(r => getVal(r, 'function_area', 'function_name', 'function')).filter(Boolean))]

    // Sort functions by their priority column (if any) or existing order
    const funcWithPrio = funcNames.map(fName => {
        const fRows = rows.filter(r => getVal(r, 'function_area', 'function_name', 'function') === fName)
        const priority = fRows[0]?.function_priority || 0
        return { name: fName, priority }
    })

    funcWithPrio.sort((a, b) => {
        // First by priority
        if (a.priority !== b.priority) return a.priority - b.priority

        // Then by hardcoded order
        const indexA = orderOfFunctions.indexOf(a.name)
        const indexB = orderOfFunctions.indexOf(b.name)
        if (indexA !== -1 && indexB !== -1) return indexA - indexB
        if (indexA !== -1) return -1
        if (indexB !== -1) return 1

        // Finally alphabetically
        return a.name.localeCompare(b.name)
    })

    funcWithPrio.forEach(fObj => {
        const fName = fObj.name
        const fRows = rows.filter(r => getVal(r, 'function_area', 'function_name', 'function') === fName)
        // Sort categories
        const catNames = [...new Set(fRows.map(r => getVal(r, 'category', 'category_name')).filter(Boolean))]

        const categoriesWithPrio = catNames.map(cName => {
            const cRows = fRows.filter(r => getVal(r, 'category', 'category_name') === cName)
            const priority = getVal(cRows[0], 'category_priority') || 0
            return { name: cName, priority, rows: cRows }
        })

        categoriesWithPrio.sort((a, b) => {
            if (a.priority !== b.priority) return a.priority - b.priority
            return a.name.localeCompare(b.name)
        })

        const categories = categoriesWithPrio.map(catObj => {
            const { name: cName, rows: cRows } = catObj
            const subNames = [...new Set(cRows.map(r => getVal(r, 'subcategory', 'subcategory_name')).filter(Boolean))]

            const subsWithPrio = subNames.map(sName => {
                const sRows = cRows.filter(r => getVal(r, 'subcategory', 'subcategory_name') === sName)
                const priority = getVal(sRows[0], 'subcategory_priority') || 0
                return { name: sName, priority, rows: sRows }
            })

            subsWithPrio.sort((a, b) => {
                if (a.priority !== b.priority) return a.priority - b.priority
                return a.name.localeCompare(b.name)
            })

            const subcategories = subsWithPrio.map(subObj => {
                const { name: sName, rows: sRows, priority: sPrio } = subObj
                const isSingle = getVal(sRows[0], 'is_single_select', 'singleSelect')

                return {
                    name: sName,
                    priority: sPrio, // Include priority in response
                    singleSelect: isSingle === true || isSingle === 'true' || isSingle === 1,
                    components: sRows
                        .sort((a, b) => {
                            const prioA = a.priority || 0
                            const prioB = b.priority || 0
                            if (prioA !== prioB) return prioA - prioB
                            return getVal(a, 'name', 'component_name').localeCompare(getVal(b, 'name', 'component_name'))
                        })
                        .map(r => ({
                            id: r.id,
                            name: getVal(r, 'name', 'component_name'),
                            priority: r.priority || 0,
                            active: getVal(r, 'active', 'is_active') === true || getVal(r, 'active') === 1,
                            description: r.description || '',
                            parent_manager: r.parent_manager || '',
                            support_use_cases: r.support_use_cases || '',
                            kpi_indicators: r.kpi_indicators || []
                        }))
                }
            })
            return { name: cName, priority: catObj.priority, subcategories } // Include priority in response
        })
        hierarchy.push({ function: fName, priority: fObj.priority, categories })
    })

    return NextResponse.json({ success: true, components: hierarchy, source: 'db', count: rows.length })
}

export async function POST(request: NextRequest) {
    try {
        const body = await request.json()
        const { function_name, category_name, subcategory_name, component_name, is_single_select, priority } = body
        // When creating a new component, we should ideally inherit category/subcategory priorities if they exist, 
        // but typically those are set on existing rows. For now, we just insert the component priority.
        const { data, error } = await supabase.from('service_components').insert({
            function_area: function_name, category: category_name, subcategory: subcategory_name, name: component_name,
            is_single_select: !!is_single_select, active: true, priority: priority || 0,
            description: body.description || '', parent_manager: body.parent_manager || '',
            support_use_cases: body.support_use_cases || ''
        }).select().single()

        if (error) throw error

        if (body.kpi_indicators && body.kpi_indicators.length > 0) {
            const kpisToInsert = body.kpi_indicators.map((kpi: any) => ({
                component_id: data.id,
                metric: kpi.metric,
                kpi_class: kpi.kpi_class,
                data_type: kpi.data_type,
                impact: kpi.impact,
                source: kpi.source
            }))
            const { error: kpiError } = await supabase.from('service_component_kpis').insert(kpisToInsert)
            if (kpiError) console.error('Error inserting KPIs:', kpiError)
        }

        return NextResponse.json({ success: true, data })
    } catch (err: any) {
        return NextResponse.json({ success: false, error: err.message }, { status: 500 })
    }
}

export async function PUT(request: NextRequest) {
    try {
        const body = await request.json()
        const { target, id, old_name, new_name, function_name, category_name, subcategory_name, is_single_select, priority, kpi_indicators } = body

        // Case: Rename/Update Subcategory Meta
        if (target === 'subcategory') {
            const subcategoryToMatch = subcategory_name || old_name
            const { data: affectedComponents, error: componentsError } = await supabase
                .from('service_components')
                .select('id, name')
                .match({ function_area: function_name, category: category_name, subcategory: subcategoryToMatch })
            if (componentsError) throw componentsError

            const updates: any = {}
            if (is_single_select !== undefined) updates.is_single_select = !!is_single_select
            if (new_name) updates.subcategory = new_name
            if (priority !== undefined) updates.subcategory_priority = priority

            const { error } = await supabase.from('service_components')
                .update(updates)
                .match({ function_area: function_name, category: category_name, subcategory: subcategoryToMatch })

            if (error) throw error

            let kpiSyncSummary: any = null
            if (kpi_indicators !== undefined) {
                const affected = (affectedComponents || []).map((c: any) => ({ id: c.id, name: c.name || c.id })).filter((c: any) => !!c.id)
                const componentIds = affected.map((c: any) => c.id)

                const rawIncoming = Array.isArray(kpi_indicators) ? kpi_indicators : []
                const normalizedIncoming = rawIncoming.map((kpi: any) => ({
                    metric: String(kpi?.metric || '').trim(),
                    kpi_class: String(kpi?.kpi_class || '').trim(),
                    data_type: String(kpi?.data_type || '').trim(),
                    impact: String(kpi?.impact || '').trim(),
                    source: String(kpi?.source || '').trim()
                }))

                const validIncoming = normalizedIncoming.filter((kpi: any) => kpi.metric)
                const invalidSkipped = normalizedIncoming.length - validIncoming.length

                const uniqueMap = new Map<string, any>()
                let duplicatesInPayload = 0
                const kpiKey = (kpi: any) => `${kpi.metric}|${kpi.kpi_class}|${kpi.data_type}|${kpi.source}|${kpi.impact}`

                for (const kpi of validIncoming) {
                    const key = kpiKey(kpi)
                    if (uniqueMap.has(key)) {
                        duplicatesInPayload += 1
                        continue
                    }
                    uniqueMap.set(key, kpi)
                }

                const uniqueIncoming = Array.from(uniqueMap.values())
                let created = 0
                let skippedDuplicates = 0
                let deleted = 0
                const componentsWithoutNew: string[] = []

                if (componentIds.length > 0) {
                    const { data: existingKpis, error: existingError } = await supabase
                        .from('service_component_kpis')
                        .select('id, component_id, metric, kpi_class, data_type, impact, source')
                        .in('component_id', componentIds)
                    if (existingError) throw existingError

                    const existingByComponent = new Map<string, Set<string>>()
                    const rowsByComponent = new Map<string, any[]>()
                    for (const row of (existingKpis || [])) {
                        const cid = String((row as any).component_id)
                        if (!existingByComponent.has(cid)) existingByComponent.set(cid, new Set<string>())
                        if (!rowsByComponent.has(cid)) rowsByComponent.set(cid, [])
                        existingByComponent.get(cid)!.add(kpiKey({
                            metric: (row as any).metric,
                            kpi_class: (row as any).kpi_class,
                            data_type: (row as any).data_type,
                            impact: (row as any).impact,
                            source: (row as any).source
                        }))
                        rowsByComponent.get(cid)!.push(row)
                    }

                    // Shared (massive) KPIs are those that exist in ALL components of the subcategory.
                    // We sync only this shared layer to avoid touching component-specific individual KPIs.
                    let sharedExistingKeys: Set<string> = new Set()
                    if (componentIds.length > 0) {
                        const base = new Set(existingByComponent.get(componentIds[0]) || [])
                        for (let i = 1; i < componentIds.length; i++) {
                            const compKeys = existingByComponent.get(componentIds[i]) || new Set<string>()
                            base.forEach((k) => {
                                if (!compKeys.has(k)) base.delete(k)
                            })
                        }
                        sharedExistingKeys = base
                    }

                    const desiredKeys = new Set(uniqueIncoming.map((kpi: any) => kpiKey(kpi)))
                    const keysToRemove = new Set<string>()
                    sharedExistingKeys.forEach((k) => {
                        if (!desiredKeys.has(k)) keysToRemove.add(k)
                    })

                    // Delete shared KPIs removed from bulk editor across all components.
                    if (keysToRemove.size > 0) {
                        const deleteIds: string[] = []
                        for (const compId of componentIds) {
                            const rows = rowsByComponent.get(compId) || []
                            for (const row of rows) {
                                const key = kpiKey({
                                    metric: (row as any).metric,
                                    kpi_class: (row as any).kpi_class,
                                    data_type: (row as any).data_type,
                                    impact: (row as any).impact,
                                    source: (row as any).source
                                })
                                if (keysToRemove.has(key)) deleteIds.push((row as any).id)
                            }
                        }
                        if (deleteIds.length > 0) {
                            const { error: deleteError } = await supabase
                                .from('service_component_kpis')
                                .delete()
                                .in('id', deleteIds)
                            if (deleteError) throw deleteError
                            deleted = deleteIds.length
                        }
                    }

                    // Build post-delete known set to insert only missing desired shared KPIs.
                    const toInsert: any[] = []
                    for (const comp of affected) {
                        const preKnown = existingByComponent.get(comp.id) || new Set<string>()
                        const known = new Set(Array.from(preKnown).filter((key) => !keysToRemove.has(key)))
                        let createdForComponent = 0
                        for (const kpi of uniqueIncoming) {
                            const key = kpiKey(kpi)
                            if (known.has(key)) {
                                skippedDuplicates += 1
                                continue
                            }
                            toInsert.push({ component_id: comp.id, ...kpi })
                            known.add(key)
                            createdForComponent += 1
                        }
                        existingByComponent.set(comp.id, known)
                        if (createdForComponent === 0) componentsWithoutNew.push(comp.name)
                    }

                    if (toInsert.length > 0) {
                        const { error: insertKpisError } = await supabase
                            .from('service_component_kpis')
                            .insert(toInsert)
                        if (insertKpisError) throw insertKpisError
                        created = toInsert.length
                    }
                }

                kpiSyncSummary = {
                    components: componentIds.length,
                    incoming_total: rawIncoming.length,
                    incoming_valid: validIncoming.length,
                    incoming_unique: uniqueIncoming.length,
                    created,
                    deleted,
                    skipped_duplicates: skippedDuplicates,
                    skipped_payload_duplicates: duplicatesInPayload,
                    skipped_invalid: invalidSkipped,
                    components_without_new: componentsWithoutNew
                }
            }

            return NextResponse.json({ success: true, kpi_sync: kpiSyncSummary })
        }

        // Case: Rename Category
        if (target === 'category') {
            const updates: any = {}
            if (new_name) updates.category = new_name
            if (priority !== undefined) updates.category_priority = priority

            const { error } = await supabase.from('service_components')
                .update(updates)
                .match({ function_area: function_name, category: old_name })

            if (error) throw error
            return NextResponse.json({ success: true })
        }

        // Case: Rename Function
        if (target === 'function') {
            const updates: any = {}
            if (new_name) updates.function_area = new_name
            if (priority !== undefined) updates.function_priority = priority

            const { error } = await supabase.from('service_components')
                .update(updates)
                .match({ function_area: old_name })

            if (error) throw error
            return NextResponse.json({ success: true })
        }

        // Case: Update Individual Component
        if (id) {
            const updates: any = {}
            if (body.component_name !== undefined) updates.name = body.component_name
            if (body.active !== undefined) updates.active = body.active
            if (body.priority !== undefined) updates.priority = body.priority
            if (body.subcategory !== undefined) updates.subcategory = body.subcategory
            if (body.category !== undefined) updates.category = body.category
            if (body.function_area !== undefined) updates.function_area = body.function_area
            if (body.function_priority !== undefined) updates.function_priority = body.function_priority
            if (body.category_priority !== undefined) updates.category_priority = body.category_priority
            if (body.subcategory_priority !== undefined) updates.subcategory_priority = body.subcategory_priority
            if (body.description !== undefined) updates.description = body.description
            if (body.parent_manager !== undefined) updates.parent_manager = body.parent_manager
            if (body.support_use_cases !== undefined) updates.support_use_cases = body.support_use_cases

            const { error } = await supabase.from('service_components').update(updates).eq('id', id)
            if (error) throw error

            // Handle KPIs synchronization if provided
            if (body.kpi_indicators !== undefined) {
                // Delete old KPIs
                await supabase.from('service_component_kpis').delete().eq('component_id', id)

                // Insert new ones if there are any
                if (body.kpi_indicators.length > 0) {
                    const kpisToInsert = body.kpi_indicators.map((kpi: any) => ({
                        component_id: id,
                        metric: kpi.metric,
                        kpi_class: kpi.kpi_class,
                        data_type: kpi.data_type,
                        impact: kpi.impact,
                        source: kpi.source
                    }))
                    const { error: kpiError } = await supabase.from('service_component_kpis').insert(kpisToInsert)
                    if (kpiError) throw kpiError
                }
            }

            return NextResponse.json({ success: true })
        }
        return NextResponse.json({ success: false, error: 'Target or ID required' }, { status: 400 })
    } catch (err: any) {
        return NextResponse.json({ success: false, error: err.message }, { status: 500 })
    }
}

export async function DELETE(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url)
        const id = searchParams.get('id')
        const category = searchParams.get('category')
        const functionArea = searchParams.get('function')
        const subcategory = searchParams.get('subcategory')

        if (id) {
            const { error } = await supabase.from('service_components').delete().eq('id', id)
            if (error) {
                if (error.code === '23503') {
                    return NextResponse.json({ success: false, error: 'No se puede eliminar: Este componente está siendo utilizado por clientes o contratos activos. Te recomendamos desactivarlo en su lugar.' }, { status: 400 })
                }
                throw error
            }
            return NextResponse.json({ success: true })
        }

        if (functionArea && category) {
            let query = supabase.from('service_components').delete().eq('function_area', functionArea)

            if (category !== 'ALL') {
                query = query.eq('category', category)
            }
            if (subcategory && category !== 'ALL') {
                query = query.eq('subcategory', subcategory)
            }

            const { error } = await query

            if (error) {
                if (error.code === '23503') {
                    return NextResponse.json({ success: false, error: 'No se pueden eliminar algunos componentes: Están siendo utilizados por contratos activos. Intenta desactivarlos individualmente.' }, { status: 400 })
                }
                throw error
            }
            return NextResponse.json({ success: true })
        }

        return NextResponse.json({ success: false, error: 'ID o (Categoría + Función) requeridos' }, { status: 400 })
    } catch (err: any) {
        return NextResponse.json({ success: false, error: err.message }, { status: 500 })
    }
}
