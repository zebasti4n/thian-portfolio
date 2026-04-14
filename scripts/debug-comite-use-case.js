const { Client } = require('pg')
require('dotenv').config({ path: '.env.local' })

async function checkSpecificCase() {
    const client = new Client({
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false }
    })
    try {
        await client.connect()

        const componentName = 'COMITÉ ALINEACIÓN'
        const subcategoryName = 'pruebaaaa' // o 'PRUEBAAAA'

        console.log(`Searching for component: "${componentName}"`)

        const { rows: comps } = await client.query(`
            SELECT id, name, support_use_cases 
            FROM service_components 
            WHERE LOWER(name) = LOWER($1)
        `, [componentName])

        if (comps.length === 0) {
            console.log('Component NOT FOUND via SQL LOWER comparison')
            // Try partial match
            const { rows: partial } = await client.query(`
                SELECT id, name FROM service_components WHERE name ILIKE '%COMIT%'
            `)
            console.log('Partial matches:', partial.map(p => p.name))
        } else {
            console.log(`Found component: ${comps[0].name}`)
            console.log('Use Cases Raw:', comps[0].support_use_cases)

            try {
                const cases = JSON.parse(comps[0].support_use_cases)
                console.log('Parsed JSON:', JSON.stringify(cases, null, 2))

                const match = cases.find(uc => {
                    const label = typeof uc === 'string' ? uc : uc.label
                    console.log(`Comparing "${label.toLowerCase().trim()}" with "${subcategoryName.toLowerCase().trim()}"`)
                    return label.toLowerCase().trim() === subcategoryName.toLowerCase().trim()
                })

                if (match) {
                    console.log('✅ Match FOUND!')
                    console.log('Priorities:', match.priorities)
                } else {
                    console.log('❌ Match NOT found in JS')
                }

            } catch (e) {
                console.error('JSON Parse Error:', e)
            }
        }

    } catch (e) {
        console.error(e)
    } finally {
        await client.end()
    }
}
checkSpecificCase()
