import { NextRequest, NextResponse } from 'next/server'
export const dynamic = 'force-dynamic'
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
    const { id } = await context.params

    if (!id) {
      return NextResponse.json(
        { error: 'Client ID is required' },
        { status: 400 }
      )
    }

    let clientId = id
    let lookupMethod = 'direct'

    // Attempt 1: Check if it's already a valid client ID
    const { data: directClient } = await supabase.from('clients').select('id').eq('id', id).maybeSingle()

    if (!directClient) {
      console.log(`[ContractedServices] ID "${id}" is NOT a direct client ID, attempting resolution...`)

      // Strategy A: Find client by company_id field in clients table directly
      const { data: clientByCompanyId } = await supabase
        .from('clients')
        .select('id')
        .eq('company_id', id)
        .maybeSingle()

      if (clientByCompanyId) {
        clientId = clientByCompanyId.id
        lookupMethod = 'client_company_id'
        console.log(`[ContractedServices] Resolved via clients.company_id: ${clientId}`)
      } else {
        // Strategy B: Check if there's a user associated with this ID (as company_id) and get their client_id
        const { data: userData } = await supabase
          .from('users')
          .select('client_id')
          .eq('company_id', id)
          .not('client_id', 'is', null)
          .maybeSingle()

        if (userData?.client_id) {
          clientId = userData.client_id
          lookupMethod = 'user_client_id'
          console.log(`[ContractedServices] Resolved via user.client_id: ${clientId}`)
        }
      }
    }

    // Final validation of resolved ID
    if (!isValidUUID(clientId)) {
      console.log(`[ContractedServices] Could not resolve client for identifier: "${id}"`)
      return NextResponse.json({
        services: [],
        error: 'Client not found or invalid ID'
      }, { status: 404 })
    }

    console.log(`[ContractedServices] Using clientId: ${clientId} (method: ${lookupMethod})`)

    // Fetch contracted services from client_contracted_services table
    const { data: services, error } = await supabase
      .from('client_contracted_services')
      .select('component_id')
      .eq('client_id', clientId)

    if (error) {
      console.error('Error fetching contracted services:', error)
      return NextResponse.json(
        { error: 'Failed to fetch contracted services' },
        { status: 500 }
      )
    }

    let componentNames: string[] = []

    // Get component names from contracted_services table
    const componentIds = (services || []).map((s: any) => s.component_id)

    if (componentIds.length > 0) {
      const { data: components, error: compError } = await supabase
        .from('service_components')
        .select('name')
        .in('id', componentIds)

      if (!compError && components) {
        componentNames = components.map((c: any) => c.name)
      }
    }

    console.log(`[ContractedServices] Found ${componentNames.length} services from table for client ${clientId}`)

    // FALLBACK: If no services in table, check boolean fields in clients table
    if (componentNames.length === 0) {
      console.log(`[ContractedServices] No services in table, checking client boolean fields...`)

      const { data: clientData } = await supabase
        .from('clients')
        .select('report_strategy, social_media, pmd, landing_pages, google_ads_search, facebook_ads, instagram_ads')
        .eq('id', clientId)
        .maybeSingle()

      if (clientData) {
        console.log(`[ContractedServices] Client fields:`, clientData)

        // Map boolean fields to service names
        if (clientData.report_strategy) {
          componentNames.push('REPORTE MÓDULO DE ANALÍTICA')
        }
        if (clientData.social_media) {
          componentNames.push('GESTIÓN RRSS - PLAN STANDARD (3R)')
        }
        if (clientData.pmd) {
          componentNames.push('PLAN DE MARKETING DIGITAL (PMD)')
        }
        if (clientData.landing_pages) {
          componentNames.push('LANDING PAGES')
        }
        if (clientData.google_ads_search) {
          componentNames.push('GOOGLE SEARCH')
        }
        if (clientData.facebook_ads || clientData.instagram_ads) {
          componentNames.push('META ADS')
        }

        console.log(`[ContractedServices] Services from boolean fields: ${componentNames.join(', ')}`)
      }
    }

    console.log(`[ContractedServices] Returning ${componentNames.length} services: ${componentNames.join(', ')}`)

    return NextResponse.json({
      success: true,
      services: componentNames,
      clientId: clientId,
      lookupMethod: lookupMethod
    }, { status: 200 })

  } catch (err: any) {
    console.error('Error:', err)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
