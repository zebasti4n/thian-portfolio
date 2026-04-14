
const { createClient } = require('@supabase/supabase-js')
require('dotenv').config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseServiceKey) {
    console.error('Missing Supabase credentials in .env.local')
    process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseServiceKey)

async function main() {
    console.log('Verificando existencia de compañía interna "Scale Hacker Lab"...')

    // 1. Check valid user for assignments
    // We need at least one user to assign as main contact if we create the company
    const { data: users } = await supabase.from('users').select('id, email').limit(1)

    // 2. Check if company exists
    const { data: existing, error: findError } = await supabase
        .from('companies')
        .select('id, name')
        .ilike('name', '%Scale Hacker%')
        .maybeSingle()

    if (findError) {
        console.error('Error buscando compañía:', findError)
        return
    }

    if (existing) {
        console.log(`✅ La compañía interna ya existe: ${existing.name} (${existing.id})`)
    } else {
        console.log('⚠️ No se encontró. Creando "Scale Hacker Lab"...')

        // Create company
        const { data: newComp, error: createError } = await supabase
            .from('companies')
            .insert({
                name: 'Scale Hacker Lab',
                website: 'https://scalehackerlab.com',
                source: 'internal'
            })
            .select()
            .single()

        if (createError) {
            console.error('Error creando compañía:', createError)
            return
        }

        console.log(`🚀 Compañía interna creada exitosamente: ${newComp.name} (${newComp.id})`)

        // Verify client entry exists (some logic requires a client entry for every company)
        const { data: existingClient } = await supabase.from('clients').select('id').eq('company_id', newComp.id).maybeSingle()

        if (!existingClient) {
            console.log('Creando entrada en clientes para consistencia...')
            await supabase.from('clients').insert({
                company_id: newComp.id,
                name: 'Scale Hacker Lab (Interno)',
                client_type: 'Interno',
                contract_start_date: new Date(),
                is_active: true
            })
        }
    }
}

main()
