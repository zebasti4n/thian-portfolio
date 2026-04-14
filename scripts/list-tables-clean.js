const { Client } = require('pg')
require('dotenv').config({ path: '.env.local' })

async function listTables() {
    const client = new Client({
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false }
    })
    try {
        await client.connect()
        const res = await client.query(`
            SELECT table_name 
            FROM information_schema.tables 
            WHERE table_schema = 'public'
            ORDER BY table_name
        `)
        console.log('TABLE_ARRAY_START')
        console.log(JSON.stringify(res.rows.map(r => r.table_name)))
        console.log('TABLE_ARRAY_END')
    } catch (e) {
        console.error(e)
    } finally {
        await client.end()
    }
}
listTables()
