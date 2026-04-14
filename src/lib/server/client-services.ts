
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

/**
 * Sincroniza la tabla client_contracted_services basándose en los componentes seleccionados
 * y opcionalmente en los campos booleanos/plan de la tabla clients.
 */
export async function syncContractedServices(clientId: string, contractedComponents: Record<string, boolean> = {}, clientData: any = {}) {
    try {
        console.log(`[Sync] Sincronizando servicios para cliente ${clientId}...`)

        // 1. Obtener todos los nombres de componentes que deberían estar activos
        const selectedNames = new Set<string>()

        // Agregar los que vienen directamente del mapa (Wizard)
        Object.keys(contractedComponents).forEach(name => {
            if (contractedComponents[name]) selectedNames.add(name)
        })

        // 2. Mapeo inverso: Si vienen campos planos (Detail Page), inferir los nombres de los componentes
        // Esto asegura que si editan en la página de detalle (que usa campos planos), también se sincronice.
        if (clientData) {
            const addIfUntouched = (name: string, value: any) => {
                // Si ya está en el mapa explícito (Wizard), respetamos lo que diga (true o false)
                if (contractedComponents[name] !== undefined) return
                // Si no está en el mapa, usamos el campo plano como fallback
                if (value) selectedNames.add(name)
            }

            addIfUntouched('COMITÉ ESTRATEGIA', clientData.committee_strategy)
            addIfUntouched('COMITÉ MARCA', clientData.committee_brand || clientData.committee_marca)
            addIfUntouched('COMITÉ TRÁFICO', clientData.committee_traffic)
            addIfUntouched('COMITÉ CONTENIDO', clientData.committee_creation)
            addIfUntouched('COMITÉ WEB MASTER', clientData.committee_webmaster)
            addIfUntouched('COMITÉ ALINEACIÓN', clientData.committee_alignment)
            addIfUntouched('COMITÉ TALLER DE MARCA', clientData.workshop_brand)
            addIfUntouched('PLAN DE MARKETING DIGITAL (PMD)', clientData.pmd)
            addIfUntouched('LANDING PAGES', clientData.landing_pages)
            addIfUntouched('COMITÉ INICIAL', clientData.consultancy)
            addIfUntouched('GESTIÓN TELEMERCADEO', clientData.tele_marketing)
            addIfUntouched('REPORTE MÓDULO DE ANALÍTICA', clientData.report_strategy)

            // Planes de Contenido
            addIfUntouched('CONTENIDO BRAND MARKETING - PLAN BASIC (4C)', clientData.brand_content === 4)
            addIfUntouched('CONTENIDO BRAND MARKETING - PLAN STANDARD (8C)', clientData.brand_content === 8)
            addIfUntouched('CONTENIDO BRAND MARKETING PLAN ADVANCED (16C)', clientData.brand_content === 16)

            addIfUntouched('CONTENIDO GROWTH MARKETING - PLAN BASIC (4C)', clientData.growth_content === 4)
            addIfUntouched('CONTENIDO GROWTH MARKETING - PLAN STANDARD (8C)', clientData.growth_content === 8)
            addIfUntouched('CONTENIDO GROWTH MARKETING PLAN ADVANCED (16C)', clientData.growth_content === 16)

            addIfUntouched('CONTENIDO AUDIOVISUAL - PLAN BASIC (4C)', clientData.audiovisual_content === 4)
            addIfUntouched('CONTENIDO AUDIOVISUAL - PLAN STANDARD (8C)', clientData.audiovisual_content === 8)
            addIfUntouched('CONTENIDO AUDIOVISUAL - PLAN ADVANCED (16C)', clientData.audiovisual_content === 16)

            // RRSS y Bots
            if (clientData.social_media) {
                const hasRRSS = Array.from(selectedNames).some(n => n.includes('GESTIÓN RRSS'))
                if (!hasRRSS) addIfUntouched('GESTIÓN RRSS - PLAN STANDARD (3R)', true)
            }

            addIfUntouched('META ADS', clientData.facebook_ads || clientData.instagram_ads)
            addIfUntouched('GOOGLE SEARCH', clientData.google_ads_search)
            addIfUntouched('COMMERCE - CLASE STANDARD', clientData.ecommerce_platform)

            // Marketing multi-canal
            if (clientData.whatsapp_marketing > 0) {
                addIfUntouched('GESTIÓN WHATSAPP MARKETING - PLAN BASIC (1E)', clientData.whatsapp_marketing === 1)
                addIfUntouched('GESTIÓN WHATSAPP MARKETING - PLAN STANDARD (2E)', clientData.whatsapp_marketing === 2)
                addIfUntouched('GESTIÓN WHATSAPP MARKETING - PLAN ADVANCED (4E)', clientData.whatsapp_marketing === 4)
            }
            if (clientData.email_marketing > 0) {
                addIfUntouched('GESTIÓN EMAIL MARKETING - PLAN BASIC (1E)', clientData.email_marketing === 1)
                addIfUntouched('GESTIÓN EMAIL MARKETING - PLAN STANDARD (2E)', clientData.email_marketing === 2)
                addIfUntouched('GESTIÓN EMAIL MARKETING - PLAN ADVANCED (4E)', clientData.email_marketing === 4)
            }

            // Ads (Arrays)
            if (Array.isArray(clientData.google_ads)) {
                const gMap: any = {
                    'Discover': 'GOOGLE DISCOVER', 'Display': 'GOOGLE DISPLAY', 'Maps': 'GOOGLE MAPS',
                    'Max. Rend.': 'GOOGLE PERFORMANCE MAX', 'Búsqueda': 'GOOGLE SEARCH',
                    'Shopping': 'GOOGLE SHOPPING', 'YouTube': 'GOOGLE YOUTUBE',
                    'GOOGLE SEARCH': 'GOOGLE SEARCH'
                }
                clientData.google_ads.forEach((val: string) => { if (gMap[val]) addIfUntouched(gMap[val], true) })
            }
            if (Array.isArray(clientData.social_ads)) {
                const sMap: any = {
                    'Meta': 'META ADS', 'TikTok': 'TIKTOK ADS', 'LinkedIn': 'LINKED ADS', 'X': 'X ADS',
                    'META ADS': 'META ADS', 'TIKTOK ADS': 'TIKTOK ADS'
                }
                clientData.social_ads.forEach((val: string) => { if (sMap[val]) addIfUntouched(sMap[val], true) })
            }
        }

        const namesList = Array.from(selectedNames)
        console.log(`[Sync] Componentes identificados (${namesList.length}):`, namesList)

        if (namesList.length === 0) {
            console.log(`[Sync] No hay componentes seleccionados. Limpiando tabla para ${clientId}...`)
            await supabase.from('client_contracted_services').delete().eq('client_id', clientId)
            return
        }

        // 3. Obtener los IDs de los componentes desde la base de datos para asegurar integridad
        const { data: dbComps, error: fetchError } = await supabase
            .from('service_components')
            .select('id, name')
            .in('name', namesList)

        if (fetchError) throw fetchError

        if (!dbComps || dbComps.length === 0) {
            console.warn('[Sync] Ninguno de los nombres coincide con la tabla service_components.')
            return
        }

        // 4. Limpiar e Insertar
        // Usamos una trasacción manual (delete + insert)
        await supabase.from('client_contracted_services').delete().eq('client_id', clientId)

        const relationData = dbComps.map(c => ({
            client_id: clientId,
            component_id: c.id,
            details: { name: c.name, synced_at: new Date().toISOString() }
        }))

        const { error: insertError } = await supabase
            .from('client_contracted_services')
            .insert(relationData)

        if (insertError) throw insertError

        console.log(`[Sync] Éxito: ${relationData.length} servicios sincronizados para el cliente ${clientId}.`)
        return { success: true, count: relationData.length }

    } catch (e: any) {
        console.error('[Sync] Error en syncContractedServices:', e.message || e)
        return { success: false, error: e.message }
    }
}
