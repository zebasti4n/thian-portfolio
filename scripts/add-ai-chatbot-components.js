const { Client } = require('pg')
require('dotenv').config({ path: '.env.local' })

async function addAiChatbot() {
    const client = new Client({
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false }
    })
    try {
        await client.connect()
        console.log('Connected to DB')

        const components = [
            { name: "ASISTENTE AI - PLAN BASIC", subcategory: "CHATBOT INTELIGENTE" },
            { name: "ASISTENTE AI - PLAN STANDARD", subcategory: "CHATBOT INTELIGENTE" },
            { name: "ASISTENTE AI - PLAN ADVANCED", subcategory: "CHATBOT INTELIGENTE" }
        ]

        for (const comp of components) {
            // Check if exists
            const { rows } = await client.query('SELECT id FROM service_components WHERE name = $1', [comp.name])
            if (rows.length === 0) {
                console.log(`Inserting ${comp.name}...`)
                await client.query(`
                    INSERT INTO service_components 
                    (function_area, category, subcategory, name, active, is_single_select, priority)
                    VALUES ($1, $2, $3, $4, $5, $6, $7)
                `, ['ANALÍTICA', 'AI AUTOMATION', comp.subcategory, comp.name, true, false, 0])
            } else {
                console.log(`${comp.name} already exists.`)
            }
        }

        console.log('Done.')

    } catch (e) {
        console.error(e)
    } finally {
        await client.end()
    }
}
addAiChatbot()
