const { Client } = require('pg')
require('dotenv').config({ path: '.env.local' })

const connectionString = process.env.DATABASE_URL

async function inspectData() {
    const client = new Client({
        connectionString,
        ssl: { rejectUnauthorized: false }
    })

    try {
        await client.connect()
        console.log('✅ Conexión exitosa!')

        const res = await client.query('SELECT * FROM public.service_components LIMIT 50')
        console.log('📊 Datos de service_components (primeros 50):')
        console.table(res.rows.map(r => ({
            id: r.id,
            name: r.name,
            category: r.category,
            subcategory: r.subcategory,
            support_use_cases: r.support_use_cases
        })))

        // Check if there are ANY rows with support_use_cases not null
        const res2 = await client.query('SELECT COUNT(*) FROM public.service_components WHERE support_use_cases IS NOT NULL AND support_use_cases != \'\'')
        console.log(`\n🔍 Filas con support_use_cases: ${res2.rows[0].count}`)

    } catch (err) {
        console.error('❌ Error:', err)
    } finally {
        await client.end()
    }
}

inspectData()
