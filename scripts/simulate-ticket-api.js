const { Client } = require('pg')
require('dotenv').config({ path: '.env.local' })

async function simulateAPI() {
    const client = new Client({
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false }
    })
    try {
        await client.connect()

        // Simular lo que hace la API cuando un cliente selecciona una categoría

        // 1. Obtener un cliente de prueba
        const { rows: clients } = await client.query(`
            SELECT c.id, c.name, co.id as company_id, co.name as company_name
            FROM clients c
            JOIN companies co ON c.company_id = co.id
            WHERE c.is_active = true
            LIMIT 1
        `)

        if (clients.length === 0) {
            console.log('No active clients found')
            return
        }

        const testClient = clients[0]
        console.log(`\n=== Testing with Client: ${testClient.name} ===`)
        console.log(`Company: ${testClient.company_name}`)
        console.log(`Client ID: ${testClient.id}`)

        // 2. Obtener categorías disponibles (simulando el primer dropdown)
        const { rows: categories } = await client.query(`
            SELECT DISTINCT ON (LOWER(r.category))
                r.id AS reason_id, r.category
            FROM ticket_reasons r
            WHERE r.active = true
            AND EXISTS (
                SELECT 1 FROM client_contracted_services ccs
                JOIN service_components sc ON LOWER(sc.category) = LOWER(r.category)
                WHERE ccs.client_id = $1 AND ccs.component_id = sc.id
            )
            ORDER BY LOWER(r.category)
        `, [testClient.id])

        console.log(`\n=== Available Categories (${categories.length}) ===`)
        categories.forEach(cat => console.log(`- ${cat.category}`))

        // 3. Para cada categoría, simular la obtención de subcategorías
        for (const cat of categories.slice(0, 2)) { // Solo las primeras 2 para no saturar
            console.log(`\n\n=== Testing Category: ${cat.category} ===`)

            // Subcategorías de ticket_reasons
            const { rows: reasonSubs } = await client.query(`
                SELECT DISTINCT ON (LOWER(r.subcategory))
                    r.id AS reason_id, r.category, r.subcategory
                FROM ticket_reasons r
                WHERE r.active = true AND LOWER(r.category) = LOWER($1)
                AND EXISTS (
                    SELECT 1 FROM client_contracted_services ccs
                    JOIN service_components sc ON LOWER(sc.category) = LOWER(r.category)
                    WHERE ccs.client_id = $2 AND ccs.component_id = sc.id
                )
                ORDER BY LOWER(r.subcategory)
            `, [cat.category, testClient.id])

            console.log(`\nFrom ticket_reasons (${reasonSubs.length}):`)
            reasonSubs.forEach(sub => console.log(`  - ${sub.subcategory}`))

            // Casos de uso de componentes contratados
            const { rows: componentUseCases } = await client.query(`
                SELECT sc.support_use_cases, sc.name as component_name, sc.subcategory
                FROM client_contracted_services ccs
                JOIN service_components sc ON ccs.component_id = sc.id
                WHERE ccs.client_id = $1 
                AND LOWER(sc.category) = LOWER($2)
                AND sc.support_use_cases IS NOT NULL 
                AND sc.support_use_cases != ''
            `, [testClient.id, cat.category])

            console.log(`\nFrom component use cases (${componentUseCases.length} components):`)
            componentUseCases.forEach(comp => {
                console.log(`  Component: ${comp.component_name} (${comp.subcategory})`)
                try {
                    const cases = JSON.parse(comp.support_use_cases)
                    if (Array.isArray(cases)) {
                        cases.forEach(uc => {
                            const label = typeof uc === 'string' ? uc : uc.label
                            console.log(`    ✓ ${label}`)
                        })
                    }
                } catch (e) {
                    console.log(`    Raw: ${comp.support_use_cases}`)
                }
            })

            // Simular el merge que hace la API
            const allSubs = [...reasonSubs]
            componentUseCases.forEach(comp => {
                try {
                    const cases = JSON.parse(comp.support_use_cases)
                    if (Array.isArray(cases)) {
                        cases.forEach(uc => {
                            const label = typeof uc === 'string' ? uc : uc.label
                            if (label && !allSubs.some(r => r.subcategory.toLowerCase().trim() === label.toLowerCase().trim())) {
                                allSubs.push({
                                    reason_id: `comp_uc_${comp.component_name}_${label}`,
                                    category: cat.category,
                                    subcategory: label,
                                    is_custom: true
                                })
                            }
                        })
                    }
                } catch (e) { }
            })

            console.log(`\nMerged subcategories (${allSubs.length}):`)
            allSubs.forEach(sub => {
                const marker = sub.is_custom ? '🆕' : '  '
                console.log(`${marker} ${sub.subcategory}`)
            })
        }

    } catch (e) {
        console.error('Error:', e)
    } finally {
        await client.end()
    }
}

simulateAPI()
