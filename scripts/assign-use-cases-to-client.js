const { Client } = require('pg')
require('dotenv').config({ path: '.env.local' })

async function assignUseCasesToClient() {
    const client = new Client({
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false }
    })
    try {
        await client.connect()

        // 1. Get first active client
        const { rows: clients } = await client.query(`
            SELECT id, name FROM clients WHERE is_active = true LIMIT 1
        `)

        if (clients.length === 0) {
            console.log('No active clients')
            return
        }

        const clientId = clients[0].id
        console.log(`Client: ${clients[0].name} (${clientId})`)

        // 2. Get components with use cases
        const { rows: comps } = await client.query(`
            SELECT id, name, category, subcategory, support_use_cases
            FROM service_components
            WHERE support_use_cases IS NOT NULL
            AND support_use_cases != ''
            AND active = true
            LIMIT 5
        `)

        console.log(`\nFound ${comps.length} components with use cases`)

        // 3. Check which are already contracted
        for (const comp of comps) {
            const { rows: existing } = await client.query(`
                SELECT id FROM client_contracted_services
                WHERE client_id = $1 AND component_id = $2
            `, [clientId, comp.id])

            if (existing.length > 0) {
                console.log(`✓ Already contracted: ${comp.name}`)
            } else {
                // Add it
                await client.query(`
                    INSERT INTO client_contracted_services (client_id, component_id)
                    VALUES ($1, $2)
                    ON CONFLICT DO NOTHING
                `, [clientId, comp.id])
                console.log(`✅ Added: ${comp.name} (${comp.category})`)

                // Show use cases
                try {
                    const cases = JSON.parse(comp.support_use_cases)
                    console.log(`   Use cases:`)
                    cases.forEach(uc => {
                        const label = typeof uc === 'string' ? uc : uc.label
                        console.log(`   - ${label}`)
                    })
                } catch (e) {
                    console.log(`   Raw: ${comp.support_use_cases}`)
                }
            }
        }

        console.log('\n✅ Done! Client now has components with use cases.')

    } catch (e) {
        console.error(e)
    } finally {
        await client.end()
    }
}

assignUseCasesToClient()
