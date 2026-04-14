const { Client } = require('pg')
require('dotenv').config({ path: '.env.local' })

async function debugData() {
    const client = new Client({
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false }
    })
    try {
        await client.connect()
        const res = await client.query('SELECT * FROM service_components WHERE support_use_cases IS NOT NULL LIMIT 5')
        console.log('Rows found:', res.rows.length)
        res.rows.forEach((r, i) => {
            console.log(`--- Row ${i} ---`)
            for (const key in r) {
                console.log(`${key}: ${r[key]}`)
            }
        })
    } catch (e) {
        console.error(e)
    } finally {
        await client.end()
    }
}
debugData()
